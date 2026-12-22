import { randomInt, randomUUID } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { allow, fail, isKey, json, newToken, sha256, unavailable } from '@/lib/the-game-leaderboard';
import { act, join, RuleError, viewFor, type Action, type RoomState } from '@/lib/blend-in/engine';
import { isCode, readRoom, StoreUnavailable, updateRoom } from '@/lib/blend-in/store';

type Ctx = { params: Promise<{ code: string }> };

/** The player whose token came with the request, or null. */
function whoIs(req: NextRequest, state: RoomState): string | null {
  const token = req.headers.get('x-player-token');
  if (!isKey(token)) return null;
  const hash = sha256(token);
  return state.players.find((p) => p.tokenHash === hash)?.id ?? null;
}

function parseAction(b: Record<string, unknown> | null): Action | null {
  switch (b?.type) {
    case 'start':
    case 'close_vote':
      return { type: b.type };
    case 'clue':
      return typeof b.text === 'string' ? { type: 'clue', text: b.text } : null;
    case 'skip':
    case 'vote':
    case 'remove':
      return typeof b.player === 'string' ? { type: b.type, player: b.player } : null;
    case 'guess':
      return typeof b.word === 'number' ? { type: 'guess', word: b.word } : null;
    default:
      return null;
  }
}

function failure(e: unknown) {
  if (e instanceof RuleError) return fail(e.code, 409);
  if (e instanceof StoreUnavailable) return unavailable();
  throw e;
}

// GET /api/blend-in/<code> → the room as the caller may see it. Players poll this.
export async function GET(req: NextRequest, { params }: Ctx) {
  const { code } = await params;
  if (!isCode(code)) return fail('no_room', 404);
  try {
    const room = await readRoom(code);
    if (!room) return fail('no_room', 404);
    return json(viewFor(room.state, code, room.version, whoIs(req, room.state)));
  } catch (e) {
    return failure(e);
  }
}

// POST /api/blend-in/<code> { type: 'join', name } → { id, token, view }
//                           { type: <action>, … }  → { view }
export async function POST(req: NextRequest, { params }: Ctx) {
  const { code } = await params;
  if (!isCode(code)) return fail('no_room', 404);
  // Generous: a whole party often shares one Wi-Fi address.
  if (!allow(req, 'blend-in-act', 300, 60_000)) return fail('slow_down', 429);
  const body = await req.json().catch(() => null);

  try {
    if (body?.type === 'join') {
      if (typeof body.name !== 'string') return fail('bad_name', 400);
      const id = randomUUID();
      const token = newToken();
      const room = await updateRoom(code, (s) => join(s, { id, name: body.name, tokenHash: sha256(token) }));
      if (!room) return fail('no_room', 404);
      return json({ id, token, view: viewFor(room.state, code, room.version, id) }, 201);
    }

    const action = parseAction(body);
    if (!action) return fail('bad_request', 400);
    let me: string | null = null;
    const room = await updateRoom(code, (s) => {
      me = whoIs(req, s);
      if (!me) throw new RuleError('not_in_room');
      return act(s, me, action, (n) => randomInt(n));
    });
    if (!room) return fail('no_room', 404);
    return json({ view: viewFor(room.state, code, room.version, me) });
  } catch (e) {
    return failure(e);
  }
}
