// Servidor de la votación de la Posada Primas 2026.
//
// Sin tablas ni SQL: todo vive como archivos JSON en un bucket PRIVADO de Supabase Storage
// que se crea solo la primera vez (la service role key puede hacerlo).
//   nominadas.json        → { "id-de-categoria": ["Nombre", ...] }   (solo lo escribe Jorge)
//   votos/<votante>.json  → { nombre, votos: { categoria: persona }, actualizado }
// Una boleta por archivo, así dos personas votando al mismo tiempo no se pisan.
import type { SupabaseClient } from '@supabase/supabase-js';
import { getDb, newToken, sha256 } from '@/lib/the-game-leaderboard';
import { CATEGORIAS } from '@/components/posada-primas/categorias';

const BUCKET = 'posada-primas-2026';
const NOMINADAS = 'nominadas.json';
const CARPETA_VOTOS = 'votos';

export const IDS_CATEGORIAS = new Set(CATEGORIAS.map((c) => c.id));

export type Nominadas = Record<string, string[]>;
export type Boleta = { nombre: string; votos: Record<string, string>; actualizado: string };

/** Para comparar nombres: sin mayúsculas, acentos ni espacios de más ("Ána  López" = "ana lopez"). */
export function claveNombre(n: string): string {
  return n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim().replace(/\s+/g, ' ');
}

/** Nombres: sin espacios de más y de 1 a 60 caracteres. null si no sirve. */
export function limpiarNombre(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const n = v.trim().replace(/\s+/g, ' ');
  return n.length >= 1 && n.length <= 60 ? n : null;
}

let bucketListo = false;

/** El cliente de Supabase con el bucket privado ya creado, o null si no hay Supabase. */
async function almacen(): Promise<SupabaseClient | null> {
  const db = await getDb();
  if (!db) return null;
  if (!bucketListo) {
    const { data } = await db.storage.getBucket(BUCKET);
    if (!data) {
      const { error } = await db.storage.createBucket(BUCKET, { public: false });
      // Si otra instancia lo creó justo ahora, también está bien.
      if (error && !/exist/i.test(error.message)) return null;
    }
    bucketListo = true;
  }
  return db;
}

async function leerJson<T>(db: SupabaseClient, ruta: string): Promise<T | null> {
  const { data, error } = await db.storage.from(BUCKET).download(ruta);
  if (error || !data) return null;
  try {
    return JSON.parse(await data.text()) as T;
  } catch {
    return null;
  }
}

async function escribirJson(db: SupabaseClient, ruta: string, valor: unknown): Promise<boolean> {
  const { error } = await db.storage
    .from(BUCKET)
    .upload(ruta, JSON.stringify(valor), { upsert: true, contentType: 'application/json', cacheControl: '0' });
  return !error;
}

/** Nominadas por categoría, en el orden en que Jorge las agregó. null si no hay almacén. */
export async function leerNominadas(): Promise<Nominadas | null> {
  const db = await almacen();
  if (!db) return null;
  const guardadas = (await leerJson<Nominadas>(db, NOMINADAS)) ?? {};
  const out: Nominadas = {};
  for (const [categoria, personas] of Object.entries(guardadas)) {
    if (IDS_CATEGORIAS.has(categoria) && Array.isArray(personas)) out[categoria] = personas.filter((p) => typeof p === 'string');
  }
  return out;
}

/** Agrega o quita a una persona de una categoría. Devuelve las nominadas nuevas, o null si falló. */
export async function cambiarNominada(categoria: string, persona: string, accion: 'nominar' | 'quitar') {
  const db = await almacen();
  const actuales = await leerNominadas();
  if (!db || !actuales) return null;
  const lista = actuales[categoria] ?? [];
  if (accion === 'nominar') {
    if (!lista.some((p) => p.toLocaleLowerCase('es') === persona.toLocaleLowerCase('es'))) lista.push(persona);
  } else {
    const i = lista.indexOf(persona);
    if (i >= 0) lista.splice(i, 1);
  }
  actuales[categoria] = lista;
  return (await escribirJson(db, NOMINADAS, actuales)) ? actuales : null;
}

export async function leerBoleta(votante: string): Promise<Boleta | null> {
  const db = await almacen();
  if (!db) return null;
  return leerJson<Boleta>(db, `${CARPETA_VOTOS}/${votante}.json`);
}

export async function guardarBoleta(votante: string, boleta: Boleta): Promise<boolean> {
  const db = await almacen();
  if (!db) return false;
  return escribirJson(db, `${CARPETA_VOTOS}/${votante}.json`, boleta);
}

/** Todas las boletas. null si no hay almacén. */
export async function leerBoletas(): Promise<Boleta[] | null> {
  const db = await almacen();
  if (!db) return null;
  const archivos: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.storage.from(BUCKET).list(CARPETA_VOTOS, { limit: 1000, offset });
    if (error) return null;
    archivos.push(...data.filter((f) => f.name.endsWith('.json')).map((f) => f.name));
    if (data.length < 1000) break;
  }
  const boletas = await Promise.all(archivos.map((n) => leerJson<Boleta>(db, `${CARPETA_VOTOS}/${n}`)));
  return boletas.filter((b): b is Boleta => !!b && typeof b.nombre === 'string' && !!b.votos);
}

/** Borra todas las boletas; las nominadas se quedan. */
export async function borrarBoletas(): Promise<boolean> {
  const db = await almacen();
  if (!db) return false;
  for (;;) {
    const { data, error } = await db.storage.from(BUCKET).list(CARPETA_VOTOS, { limit: 1000 });
    if (error) return false;
    if (data.length === 0) return true;
    const { error: e } = await db.storage.from(BUCKET).remove(data.map((f) => `${CARPETA_VOTOS}/${f.name}`));
    if (e) return false;
  }
}

// ── Llave del panel ─────────────────────────────────────────────────────────────────────────
// Sin login: la primera vez que alguien abre el panel, el servidor inventa una clave, guarda
// solo su hash y se la da a ese teléfono. Después, el panel solo abre con esa clave.
const LLAVE_PANEL = 'panel.json';

/** true si `clave` es la del panel. */
export async function claveValida(clave: string | null): Promise<boolean> {
  if (!clave || clave.length < 16 || clave.length > 128) return false;
  const db = await almacen();
  if (!db) return false;
  const guardada = await leerJson<{ hash: string }>(db, LLAVE_PANEL);
  return !!guardada && guardada.hash === sha256(clave);
}

/**
 * Le da la clave del panel a quien llegue primero. 'tomado' si ya tiene dueño, null si falló.
 * upsert: false hace que, si dos teléfonos lo intentan a la vez, solo uno gane.
 */
export async function reclamarPanel(): Promise<{ clave: string } | 'tomado' | null> {
  const db = await almacen();
  if (!db) return null;
  const clave = newToken();
  const { error } = await db.storage
    .from(BUCKET)
    .upload(LLAVE_PANEL, JSON.stringify({ hash: sha256(clave), creada: new Date().toISOString() }), {
      upsert: false,
      contentType: 'application/json',
    });
  if (!error) return { clave };
  // Ya existe el archivo: alguien ya reclamó el panel.
  if (/exist|duplicate/i.test(error.message) || (await leerJson(db, LLAVE_PANEL))) return 'tomado';
  return null;
}

// ── Conteo con nombres libres ───────────────────────────────────────────────────────────────
// Cada quien puede escribir el nombre que quiera, así que se agrupan por claveNombre y se muestra
// la forma de la nominada si existe, o la primera que alguien escribió.

/** resultados[categoria][nombre] = votos. Las nominadas salen aunque tengan 0. */
export function contar(nominadas: Nominadas, boletas: Boleta[]): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const categoria of IDS_CATEGORIAS) {
    const grupos = new Map<string, { nombre: string; n: number }>();
    for (const p of nominadas[categoria] ?? []) grupos.set(claveNombre(p), { nombre: p, n: 0 });
    for (const b of boletas) {
      const voto = b.votos[categoria];
      if (typeof voto !== 'string' || !voto.trim()) continue;
      const k = claveNombre(voto);
      const g = grupos.get(k) ?? { nombre: voto.trim(), n: 0 };
      g.n += 1;
      grupos.set(k, g);
    }
    out[categoria] = Object.fromEntries([...grupos.values()].map((g) => [g.nombre, g.n]));
  }
  return out;
}

/** Todos los nombres que ya existen (nominadas y escritos por alguien), sin repetir, en orden alfabético. */
export function nombresConocidos(nominadas: Nominadas, boletas: Boleta[]): string[] {
  const vistos = new Map<string, string>();
  for (const p of Object.values(nominadas).flat()) vistos.set(claveNombre(p), p);
  for (const b of boletas) {
    for (const v of Object.values(b.votos)) {
      if (typeof v === 'string' && v.trim() && !vistos.has(claveNombre(v))) vistos.set(claveNombre(v), v.trim());
    }
  }
  return [...vistos.values()].sort((a, b) => a.localeCompare(b, 'es'));
}
