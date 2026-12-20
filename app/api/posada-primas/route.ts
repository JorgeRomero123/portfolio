import type { NextRequest } from 'next/server';
import { allow, fail, isUuid, json, unavailable } from '@/lib/the-game-leaderboard';
import { IDS_CATEGORIAS, guardarBoleta, leerBoleta, leerNominadas, limpiarNombre } from '@/lib/posada-primas';

// Boleta pública de la Posada Primas 2026. Nadie ve resultados por aquí: solo las nominadas
// y, si el teléfono ya votó, su propia boleta para poder cambiarla.

/** GET ?votante=uuid → { nominadas, miBoleta: { nombre, votos } | null } */
export async function GET(req: NextRequest) {
  const nominadas = await leerNominadas();
  if (!nominadas) return unavailable();
  const votante = req.nextUrl.searchParams.get('votante');
  const boleta = isUuid(votante) ? await leerBoleta(votante.toLowerCase()) : null;
  return json({ nominadas, miBoleta: boleta ? { nombre: boleta.nombre, votos: boleta.votos } : null });
}

/** POST { votante, nombre, votos: { categoria: persona } } → guarda o reemplaza la boleta. */
export async function POST(req: NextRequest) {
  if (!allow(req, 'posada-primas', 20, 60_000)) return fail('Más despacio 🙂', 429);

  const body = (await req.json().catch(() => null)) as { votante?: unknown; nombre?: unknown; votos?: unknown } | null;
  if (!body || !isUuid(body.votante)) return fail('Boleta inválida', 400);
  const nombre = limpiarNombre(body.nombre);
  if (!nombre) return fail('Escribe tu nombre', 400);
  if (!body.votos || typeof body.votos !== 'object' || Array.isArray(body.votos)) return fail('Boleta inválida', 400);

  const nominadas = await leerNominadas();
  if (!nominadas) return unavailable();

  // Solo cuentan categorías que existen y personas nominadas en ellas.
  const votos: Record<string, string> = {};
  for (const [categoria, persona] of Object.entries(body.votos as Record<string, unknown>)) {
    if (!IDS_CATEGORIAS.has(categoria) || typeof persona !== 'string') continue;
    if (nominadas[categoria]?.includes(persona)) votos[categoria] = persona;
  }
  if (Object.keys(votos).length === 0) return fail('Elige al menos una categoría', 400);

  const ok = await guardarBoleta(body.votante.toLowerCase(), { nombre, votos, actualizado: new Date().toISOString() });
  if (!ok) return unavailable();
  return json({ ok: true, votos });
}
