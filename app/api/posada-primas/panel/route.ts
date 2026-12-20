import type { NextRequest } from 'next/server';
import { allow, fail, json, unavailable } from '@/lib/the-game-leaderboard';
import { reclamarPanel } from '@/lib/posada-primas';

/** POST → { clave } la primera vez que alguien abre el panel; 409 si ya tiene dueño. */
export async function POST(req: NextRequest) {
  if (!allow(req, 'posada-primas-panel', 5, 60_000)) return fail('Más despacio 🙂', 429);
  const r = await reclamarPanel();
  if (r === 'tomado') return fail('El panel ya tiene dueño', 409);
  if (!r) return unavailable();
  return json({ clave: r.clave });
}
