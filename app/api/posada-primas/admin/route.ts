import type { NextRequest } from 'next/server';
import { fail, json, unavailable } from '@/lib/the-game-leaderboard';
import {
  IDS_CATEGORIAS,
  borrarBoletas,
  cambiarNominada,
  claveValida,
  leerBoletas,
  leerNominadas,
  limpiarNombre,
} from '@/lib/posada-primas';

// Lo que solo ve Jorge: nominadas, resultados y quién ya votó. Cada petición trae la clave del
// panel en el encabezado x-posada-clave (ver reclamarPanel en lib/posada-primas.ts).

const autorizado = (req: NextRequest) => claveValida(req.headers.get('x-posada-clave'));

/** GET → { nominadas, resultados: { categoria: { persona: n } }, votantes: [{ nombre, actualizado }] } */
export async function GET(req: NextRequest) {
  if (!(await autorizado(req))) return fail('Unauthorized', 401);
  const [nominadas, boletas] = await Promise.all([leerNominadas(), leerBoletas()]);
  if (!nominadas || !boletas) return unavailable();

  const resultados: Record<string, Record<string, number>> = {};
  for (const [categoria, personas] of Object.entries(nominadas)) {
    resultados[categoria] = Object.fromEntries(personas.map((p) => [p, 0]));
  }
  for (const boleta of boletas) {
    for (const [categoria, persona] of Object.entries(boleta.votos)) {
      // Si quitaste a alguien de una categoría, sus votos ahí dejan de contar.
      if (resultados[categoria] && persona in resultados[categoria]) resultados[categoria][persona] += 1;
    }
  }

  const votantes = boletas
    .map(({ nombre, actualizado }) => ({ nombre, actualizado }))
    .sort((a, b) => b.actualizado.localeCompare(a.actualizado));
  return json({ nominadas, resultados, votantes });
}

/** POST { accion: 'nominar' | 'quitar', categoria, persona } → { nominadas } */
export async function POST(req: NextRequest) {
  if (!(await autorizado(req))) return fail('Unauthorized', 401);
  const body = (await req.json().catch(() => null)) as { accion?: unknown; categoria?: unknown; persona?: unknown } | null;
  const persona = limpiarNombre(body?.persona);
  const categoria = body?.categoria;
  const accion = body?.accion;
  if (!persona || typeof categoria !== 'string' || !IDS_CATEGORIAS.has(categoria)) return fail('Datos inválidos', 400);
  if (accion !== 'nominar' && accion !== 'quitar') return fail('Datos inválidos', 400);

  const nominadas = await cambiarNominada(categoria, persona, accion);
  if (!nominadas) return unavailable();
  return json({ nominadas });
}

/** DELETE → borra todas las boletas (para empezar de cero después de probar). Las nominadas se quedan. */
export async function DELETE(req: NextRequest) {
  if (!(await autorizado(req))) return fail('Unauthorized', 401);
  if (!(await borrarBoletas())) return unavailable();
  return json({ ok: true });
}
