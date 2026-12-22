import { randomUUID } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { allow, fail, json, newToken, sha256, unavailable } from '@/lib/the-game-leaderboard';
import { createRoom, RuleError } from '@/lib/blend-in/engine';
import { insertRoom, StoreUnavailable } from '@/lib/blend-in/store';

// POST /api/blend-in { name, lang } → opens a room: { code, id, token }. The token is the host's
// proof of who they are; only its hash is stored.
export async function POST(req: NextRequest) {
  if (!allow(req, 'blend-in-create', 20, 10 * 60_000)) return fail('slow_down', 429);
  const body = await req.json().catch(() => null);
  if (typeof body?.name !== 'string') return fail('bad_name', 400);

  const id = randomUUID();
  const token = newToken();
  try {
    const state = createRoom(body.lang === 'es' ? 'es' : 'en', { id, name: body.name, tokenHash: sha256(token) });
    return json({ code: await insertRoom(state), id, token }, 201);
  } catch (e) {
    if (e instanceof RuleError) return fail(e.code, 400);
    if (e instanceof StoreUnavailable) return unavailable();
    throw e;
  }
}
