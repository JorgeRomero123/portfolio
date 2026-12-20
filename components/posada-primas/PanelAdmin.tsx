'use client';

import { useCallback, useEffect, useState } from 'react';
import { CATEGORIAS, type Categoria } from './categorias';
import { DISPLAY, FONDOS } from './estilo';

// Panel de Jorge: arma la boleta (quién va nominada en cada categoría) y ve los resultados.
// No hay login: el panel abre con una clave secreta que el servidor da la primera vez que
// alguien lo abre. Se guarda en este teléfono y viaja en el link (?clave=...).
const LLAVE_CLAVE = 'posada-primas-2026:clave-panel';

function claveInicial(): string | null {
  const deLink = new URLSearchParams(window.location.search).get('clave');
  if (deLink) return deLink;
  try {
    return localStorage.getItem(LLAVE_CLAVE);
  } catch {
    return null;
  }
}

// Una sola petición para reclamar el panel aunque el efecto corra dos veces.
let reclamo: Promise<Response> | null = null;

function recordarClave(clave: string) {
  try {
    localStorage.setItem(LLAVE_CLAVE, clave);
  } catch {}
  const url = new URL(window.location.href);
  url.searchParams.set('clave', clave);
  window.history.replaceState(null, '', url);
}

type Datos = {
  nominadas: Record<string, string[]>;
  resultados: Record<string, Record<string, number>>;
  votantes: { nombre: string; actualizado: string }[];
};

const BOTON =
  'rounded-md border-[3px] border-[#1B1B1B] px-4 py-2 font-bold shadow-[3px_3px_0_#1B1B1B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50';

export default function PanelAdmin() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [verResultados, setVerResultados] = useState(true);
  const [copiado, setCopiado] = useState<string | null>(null);
  const [clave, setClave] = useState<string | null>(null);
  const [recienCreada, setRecienCreada] = useState(false);
  const [sinClave, setSinClave] = useState(false);

  const pedir = useCallback(
    (metodo: 'GET' | 'POST' | 'DELETE', body?: unknown) =>
      fetch('/api/posada-primas/admin', {
        method: metodo,
        cache: 'no-store',
        headers: { 'x-posada-clave': clave ?? '', ...(body ? { 'content-type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      }),
    [clave],
  );

  // Busca la clave en el link o en este teléfono; si no hay ninguna, intenta reclamar el panel.
  useEffect(() => {
    const encontrada = claveInicial();
    if (encontrada) {
      recordarClave(encontrada);
      setClave(encontrada);
      return;
    }
    reclamo ??= fetch('/api/posada-primas/panel', { method: 'POST' });
    reclamo
      .then(async (r) => {
        if (r.status === 409) return setSinClave(true);
        if (!r.ok) {
          reclamo = null;
          throw new Error();
        }
        const { clave: nueva } = (await r.clone().json()) as { clave: string };
        recordarClave(nueva);
        setRecienCreada(true);
        setClave(nueva);
      })
      .catch(() => setError('No pude abrir el panel. Intenta otra vez en un momento.'));
  }, []);

  const cargar = useCallback(async () => {
    if (!clave) return;
    try {
      const r = await pedir('GET');
      if (r.status === 401) {
        setSinClave(true);
        return;
      }
      if (!r.ok) throw new Error('No pude leer la votación. Intenta otra vez en un momento.');
      setDatos(await r.json());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Algo falló.');
    }
  }, [clave, pedir]);

  useEffect(() => {
    if (!clave) return;
    // Primera carga y luego cada 15 s, para ver los votos entrar.
    const primera = setTimeout(cargar, 0);
    const cada = setInterval(cargar, 15_000);
    return () => {
      clearTimeout(primera);
      clearInterval(cada);
    };
  }, [cargar, clave]);

  async function cambiar(accion: 'nominar' | 'quitar', categoria: string, persona: string) {
    setOcupado(true);
    try {
      const r = await pedir('POST', { accion, categoria, persona });
      if (!r.ok) throw new Error('No se guardó el cambio. Intenta otra vez.');
      await cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Algo falló.');
    } finally {
      setOcupado(false);
    }
  }

  async function borrarVotos() {
    if (!window.confirm('¿Borrar TODOS los votos? Las nominadas se quedan. Útil para limpiar tus pruebas.')) return;
    setOcupado(true);
    const r = await pedir('DELETE');
    if (!r.ok) setError('No se pudieron borrar los votos.');
    await cargar();
    setOcupado(false);
  }

  async function copiar(cual: 'boleta' | 'panel') {
    const link =
      cual === 'boleta'
        ? `${window.location.origin}/posada-primas-2026`
        : `${window.location.origin}/posada-primas-2026/panel?clave=${encodeURIComponent(clave ?? '')}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(cual);
      setTimeout(() => setCopiado(null), 2000);
    } catch {
      window.prompt('Copia este link:', link);
    }
  }

  if (sinClave) {
    return (
      <section className="rounded-lg border-[3px] border-[#1B1B1B] bg-[#FFF9EF] p-5 text-center shadow-[4px_4px_0_#1B1B1B]">
        <h2 className="text-2xl font-bold" style={DISPLAY}>
          Este panel es privado
        </h2>
        <p className="mt-2 text-lg leading-snug">
          Ábrelo con el link secreto que te dio la primera vez, o desde el teléfono donde lo abriste.
        </p>
      </section>
    );
  }

  if (!datos) {
    return (
      <p className="py-16 text-center font-mono text-sm uppercase tracking-widest opacity-60">
        {error ?? 'Cargando…'}
      </p>
    );
  }

  // Todas las personas que ya nominaste en alguna categoría, para nominarlas en otra con un toque.
  const todas = [...new Set(Object.values(datos.nominadas).flat())].sort((a, b) => a.localeCompare(b, 'es'));

  return (
    <div className="space-y-6">
      {error && (
        <p role="alert" className="rounded-md border-[3px] border-[#1B1B1B] bg-[#FBE3E1] p-3 text-center font-bold">
          {error}
        </p>
      )}

      {recienCreada && (
        <section className="rounded-lg border-[3px] border-[#1B1B1B] bg-[#FBE7B5] p-4 shadow-[4px_4px_0_#1B1B1B]">
          <h2 className="text-xl font-bold" style={DISPLAY}>
            🔑 Este panel ya es tuyo
          </h2>
          <p className="mt-1 text-base leading-snug">
            Este teléfono ya lo recuerda. Para abrirlo en otro lado, guarda el link del panel: es tu llave, no se lo
            mandes a las demás.
          </p>
          <button type="button" onClick={() => copiar('panel')} className={`${BOTON} mt-3 bg-white`} style={DISPLAY}>
            {copiado === 'panel' ? '¡Copiado!' : 'Copiar link del panel'}
          </button>
        </section>
      )}

      <section className="rounded-lg border-[3px] border-[#1B1B1B] bg-[#FFF9EF] p-4 shadow-[4px_4px_0_#1B1B1B]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-3xl font-bold" style={DISPLAY}>
              {datos.votantes.length} boleta{datos.votantes.length === 1 ? '' : 's'}
            </p>
            <p className="text-sm opacity-70">Se actualiza solo cada 15 segundos.</p>
          </div>
          <button type="button" onClick={() => copiar('boleta')} className={`${BOTON} bg-[#3F8F45] text-white`} style={DISPLAY}>
            {copiado === 'boleta' ? '¡Copiado!' : 'Copiar link para votar'}
          </button>
        </div>
        {datos.votantes.length > 0 && (
          <p className="mt-3 text-base leading-snug">
            <span className="font-bold">Ya votaron:</span> {datos.votantes.map((v) => v.nombre).join(', ')}
          </p>
        )}
        <label className="mt-3 flex items-center gap-2 text-base">
          <input
            type="checkbox"
            checked={verResultados}
            onChange={(e) => setVerResultados(e.target.checked)}
            className="h-5 w-5 accent-[#3F8F45]"
          />
          Mostrar conteo (apágalo si alguien está viendo tu pantalla)
        </label>
      </section>

      {CATEGORIAS.map((c, i) => (
        <TarjetaAdmin
          key={c.id}
          categoria={c}
          indice={i}
          nominadas={datos.nominadas[c.id] ?? []}
          conteo={datos.resultados[c.id] ?? {}}
          todas={todas}
          verResultados={verResultados}
          ocupado={ocupado}
          onCambiar={(accion, persona) => cambiar(accion, c.id, persona)}
        />
      ))}

      <div className="flex flex-col items-center gap-3">
        {!recienCreada && (
          <button type="button" onClick={() => copiar('panel')} className={`${BOTON} bg-white`} style={DISPLAY}>
            {copiado === 'panel' ? '¡Copiado!' : 'Copiar link secreto del panel'}
          </button>
        )}
        <button type="button" onClick={borrarVotos} disabled={ocupado} className={`${BOTON} bg-white text-[#B3261E]`} style={DISPLAY}>
          Borrar todos los votos
        </button>
      </div>
    </div>
  );
}

function TarjetaAdmin({
  categoria,
  indice,
  nominadas,
  conteo,
  todas,
  verResultados,
  ocupado,
  onCambiar,
}: {
  categoria: Categoria;
  indice: number;
  nominadas: string[];
  conteo: Record<string, number>;
  todas: string[];
  verResultados: boolean;
  ocupado: boolean;
  onCambiar: (accion: 'nominar' | 'quitar', persona: string) => void;
}) {
  const [nombre, setNombre] = useState('');
  // En el conteo vienen las nominadas y también los nombres que la gente escribió.
  const nombres = Object.keys(conteo).length > 0 ? Object.keys(conteo) : nominadas;
  const max = Math.max(0, ...nombres.map((p) => conteo[p] ?? 0));
  const total = nombres.reduce((s, p) => s + (conteo[p] ?? 0), 0);
  const disponibles = todas.filter((p) => !nominadas.includes(p));
  const ordenadas = verResultados
    ? [...nombres].sort((a, b) => (conteo[b] ?? 0) - (conteo[a] ?? 0))
    : nombres.filter((p) => nominadas.includes(p));

  return (
    <section className="rounded-lg border-[3px] border-[#1B1B1B] bg-[#FFF9EF] shadow-[4px_4px_0_#1B1B1B]">
      <header
        className="flex items-start gap-3 rounded-t-[5px] border-b-[3px] border-[#1B1B1B] p-3"
        style={{ background: FONDOS[indice % FONDOS.length] }}
      >
        <span aria-hidden className="text-3xl leading-none">
          {categoria.icono}
        </span>
        <h2 className="min-w-0 flex-1 text-xl font-bold leading-tight" style={DISPLAY}>
          {categoria.nombre}
        </h2>
        {verResultados && (
          <span className="shrink-0 rounded border-2 border-[#1B1B1B] bg-white px-2 py-0.5 font-mono text-xs font-bold">
            {total} voto{total === 1 ? '' : 's'}
          </span>
        )}
      </header>

      <div className="space-y-3 p-3">
        {ordenadas.length === 0 ? (
          <p className="text-base italic opacity-70">Sin nombres todavía. La gente puede escribir el que quiera.</p>
        ) : (
          <ul className="space-y-2">
            {ordenadas.map((p) => {
              const votos = conteo[p] ?? 0;
              const gana = verResultados && max > 0 && votos === max;
              return (
                <li
                  key={p}
                  className={`flex items-center gap-2 rounded-md border-2 border-[#1B1B1B] p-2 ${gana ? 'bg-[#FBE7B5]' : 'bg-white'}`}
                >
                  <span className="min-w-0 flex-1 truncate text-lg">
                    {gana && <span className="mr-1">👑</span>}
                    {p}
                  </span>
                  {verResultados && (
                    <span className="w-10 text-center text-2xl font-bold tabular-nums" style={DISPLAY}>
                      {votos}
                    </span>
                  )}
                  {nominadas.includes(p) && (
                  <button
                    type="button"
                    disabled={ocupado}
                    title="Quitar de las sugerencias"
                    onClick={() => onCambiar('quitar', p)}
                    aria-label={`Quitar a ${p} de las sugerencias de ${categoria.nombre}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm opacity-60 hover:bg-[#1B1B1B]/10 hover:opacity-100 disabled:opacity-30"
                  >
                    ✕
                  </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {disponibles.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {disponibles.map((p) => (
              <button
                key={p}
                type="button"
                disabled={ocupado}
                onClick={() => onCambiar('nominar', p)}
                className="rounded-full border-2 border-[#1B1B1B] bg-[#F0C49B] px-3 py-1 text-base disabled:opacity-50"
              >
                + {p}
              </button>
            ))}
          </div>
        )}

        <form
          className="flex gap-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            const n = nombre.trim();
            if (!n) return;
            onCambiar('nominar', n);
            setNombre('');
          }}
        >
          <label htmlFor={`nominar-${categoria.id}`} className="sr-only">
            Sugerir a alguien en {categoria.nombre}
          </label>
          <input
            id={`nominar-${categoria.id}`}
            value={nombre}
            onChange={(ev) => setNombre(ev.target.value)}
            placeholder="Sugerir un nombre"
            maxLength={60}
            autoComplete="off"
            className="min-w-0 flex-1 rounded-md border-2 border-[#1B1B1B] bg-white px-3 py-2 text-base outline-none"
          />
          <button
            type="submit"
            disabled={ocupado}
            className="shrink-0 rounded-md border-2 border-[#1B1B1B] bg-[#3F8F45] px-3 py-2 font-bold text-white disabled:opacity-50"
            style={DISPLAY}
          >
            Sugerir
          </button>
        </form>
      </div>
    </section>
  );
}
