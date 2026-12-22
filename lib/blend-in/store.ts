// Server-only: where Blend In rooms live. One row per room, the whole state as JSON plus a version
// number; a write only lands if the version hasn't moved, so two simultaneous votes both count.
import { randomInt } from 'node:crypto';
import { getDb } from '@/lib/the-game-leaderboard';
import type { RoomState } from './engine';

const TABLE = 'blend_in_rooms';
const ROOM_HOURS = 24;
/** No vowels, so codes never spell anything; no look-alikes. */
const ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
export const isCode = (s: string) => /^[BCDFGHJKLMNPQRSTVWXZ]{5}$/.test(s);
const newCode = () => Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

export type Room = { state: RoomState; version: number };
/** The database isn't configured, or supabase/blend-in.sql hasn't been run. */
export class StoreUnavailable extends Error {}

// BLEND_IN_MEMORY=1 keeps rooms in this process, to play locally without the database.
const memory =
  process.env.NODE_ENV !== 'production' && process.env.BLEND_IN_MEMORY === '1'
    ? ((globalThis as { blendInRooms?: Map<string, Room> }).blendInRooms ??= new Map<string, Room>())
    : null;

async function table() {
  const db = await getDb();
  if (!db) throw new StoreUnavailable();
  return db.from(TABLE);
}

function check(error: { code?: string; message: string } | null) {
  if (!error) return;
  console.error('[blend-in]', error.code, error.message);
  throw new StoreUnavailable();
}

export async function insertRoom(state: RoomState): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    if (memory) {
      if (memory.has(code)) continue;
      memory.set(code, { state, version: 1 });
      return code;
    }
    if (i === 0) {
      const cutoff = new Date(Date.now() - ROOM_HOURS * 3_600_000).toISOString();
      await (await table()).delete().lt('updated_at', cutoff);
    }
    const { error } = await (await table()).insert({ code, state, version: 1 });
    if (error?.code === '23505') continue; // that code is in use
    check(error);
    return code;
  }
  throw new StoreUnavailable();
}

export async function readRoom(code: string): Promise<Room | null> {
  if (memory) return memory.get(code) ?? null;
  const { data, error } = await (await table()).select('state, version').eq('code', code).maybeSingle();
  check(error);
  return data as Room | null;
}

/** Reads, applies `change` and writes, again from the top if someone else wrote in between. */
export async function updateRoom(code: string, change: (state: RoomState) => RoomState): Promise<Room | null> {
  for (let i = 0; i < 10; i++) {
    const room = await readRoom(code);
    if (!room) return null;
    const next: Room = { state: change(room.state), version: room.version + 1 };
    const empty = next.state.players.length === 0;
    if (memory) {
      if (empty) memory.delete(code);
      else memory.set(code, next);
      return next;
    }
    const t = await table();
    const write = empty ? t.delete() : t.update({ ...next, updated_at: new Date().toISOString() });
    const { data, error } = await write.eq('code', code).eq('version', room.version).select('code');
    check(error);
    if (data?.length) return next;
    await new Promise((r) => setTimeout(r, 20 + randomInt(80)));
  }
  throw new StoreUnavailable();
}
