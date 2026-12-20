'use client';

import { useState } from 'react';
import { useStoredState } from '@/components/tools/shared-audio/useStoredState';
import { CATEGORIAS, type Categoria } from './categorias';

// Todo vive en localStorage de este dispositivo: sin cuentas ni base de datos.
// Cambiar la llave borra lo guardado, así que déjala fija.
const LLAVE = 'posada-primas-2026:v1';

type Persona = { id: string; nombre: string };

type Estado = {
  personas: Persona[];
  // votos[categoriaId][personaId] = número de votos.
  // Si la persona aparece aquí (aunque sea con 0), está nominada en esa categoría.
  votos: Record<string, Record<string, number>>;
};

const VACIO: Estado = { personas: [], votos: {} };

const DISPLAY = { fontFamily: 'var(--font-posada-display), sans-serif' };

function nuevoId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function limpiar(nombre: string) {
  return nombre.trim().replace(/\s+/g, ' ');
}

function buscarPersona(personas: Persona[], nombre: string) {
  const n = nombre.toLocaleLowerCase('es');
  return personas.find((p) => p.nombre.toLocaleLowerCase('es') === n);
}

/** Quién va ganando: null si nadie tiene votos; varias si hay empate. */
function lideres(votosCategoria: Record<string, number> | undefined) {
  const entradas = Object.entries(votosCategoria ?? {});
  const max = Math.max(0, ...entradas.map(([, v]) => v));
  if (max === 0) return { max: 0, ids: [] as string[] };
  return { max, ids: entradas.filter(([, v]) => v === max).map(([id]) => id) };
}

export default function ContadorVotos() {
  const [estado, setEstado, listo] = useStoredState<Estado>(LLAVE, VACIO);
  const [nombreNuevo, setNombreNuevo] = useState('');

  const nombreDe = (id: string) => estado.personas.find((p) => p.id === id)?.nombre ?? '—';

  function agregarPersona(nombreCrudo: string): string | null {
    const nombre = limpiar(nombreCrudo);
    if (!nombre) return null;
    const existente = buscarPersona(estado.personas, nombre);
    if (existente) return existente.id;
    const persona = { id: nuevoId(), nombre };
    setEstado((e) => ({ ...e, personas: [...e.personas, persona] }));
    return persona.id;
  }

  function borrarPersona(persona: Persona) {
    const votosTotales = Object.values(estado.votos).reduce((s, c) => s + (c[persona.id] ?? 0), 0);
    const aviso =
      votosTotales > 0
        ? `¿Borrar a ${persona.nombre}? Tiene ${votosTotales} voto${votosTotales === 1 ? '' : 's'} en total y se van a perder.`
        : `¿Borrar a ${persona.nombre}?`;
    if (!window.confirm(aviso)) return;
    setEstado((e) => ({
      personas: e.personas.filter((p) => p.id !== persona.id),
      votos: Object.fromEntries(
        Object.entries(e.votos).map(([cat, v]) => {
          const resto = { ...v };
          delete resto[persona.id];
          return [cat, resto];
        }),
      ),
    }));
  }

  function nominar(categoriaId: string, personaId: string) {
    setEstado((e) => {
      const cat = e.votos[categoriaId] ?? {};
      if (personaId in cat) return e;
      return { ...e, votos: { ...e.votos, [categoriaId]: { ...cat, [personaId]: 0 } } };
    });
  }

  function quitarNominacion(categoria: Categoria, personaId: string) {
    const votos = estado.votos[categoria.id]?.[personaId] ?? 0;
    if (votos > 0 && !window.confirm(`¿Quitar a ${nombreDe(personaId)} de "${categoria.nombre}"? Se pierden sus ${votos} votos.`)) {
      return;
    }
    setEstado((e) => {
      const cat = { ...(e.votos[categoria.id] ?? {}) };
      delete cat[personaId];
      return { ...e, votos: { ...e.votos, [categoria.id]: cat } };
    });
  }

  function sumar(categoriaId: string, personaId: string, delta: number) {
    setEstado((e) => {
      const cat = e.votos[categoriaId] ?? {};
      if (!(personaId in cat)) return e;
      const valor = Math.max(0, (cat[personaId] ?? 0) + delta);
      return { ...e, votos: { ...e.votos, [categoriaId]: { ...cat, [personaId]: valor } } };
    });
  }

  function reiniciarVotos() {
    if (!window.confirm('¿Poner todos los votos en 0? Las personas y sus categorías se quedan.')) return;
    setEstado((e) => ({
      ...e,
      votos: Object.fromEntries(
        Object.entries(e.votos).map(([cat, v]) => [cat, Object.fromEntries(Object.keys(v).map((id) => [id, 0]))]),
      ),
    }));
  }

  function borrarTodo() {
    if (!window.confirm('¿Borrar TODO? Se van las personas, las nominaciones y los votos.')) return;
    setEstado(VACIO);
  }

  if (!listo) {
    return <p className="py-16 text-center font-mono text-sm uppercase tracking-widest opacity-60">Cargando…</p>;
  }

  return (
    <div className="space-y-10">
      {/* Personas */}
      <section className="rounded-lg border-[3px] border-[#1B1B1B] bg-[#FFF9EF] p-4 shadow-[4px_4px_0_#1B1B1B]">
        <h2 className="text-2xl font-bold" style={DISPLAY}>
          Participantes
        </h2>
        <p className="mt-1 text-base leading-snug opacity-80">
          Agrega aquí a cada persona una vez. Luego la nominas en todas las categorías que quieras.
        </p>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            agregarPersona(nombreNuevo);
            setNombreNuevo('');
          }}
        >
          <label htmlFor="nombre-nuevo" className="sr-only">
            Nombre
          </label>
          <input
            id="nombre-nuevo"
            value={nombreNuevo}
            onChange={(ev) => setNombreNuevo(ev.target.value)}
            placeholder="Nombre"
            autoComplete="off"
            enterKeyHint="done"
            className="min-w-0 flex-1 rounded-md border-[3px] border-[#1B1B1B] bg-white px-3 py-2 text-lg outline-none focus:shadow-[3px_3px_0_#1B1B1B]"
          />
          <button
            type="submit"
            className="shrink-0 rounded-md border-[3px] border-[#1B1B1B] bg-[#3F8F45] px-4 py-2 font-bold text-white shadow-[3px_3px_0_#1B1B1B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            style={DISPLAY}
          >
            Agregar
          </button>
        </form>
        {estado.personas.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {estado.personas.map((p) => (
              <li
                key={p.id}
                className="flex items-center gap-1 rounded-full border-2 border-[#1B1B1B] bg-[#F0C49B] py-1 pl-3 pr-1 text-base"
              >
                {p.nombre}
                <button
                  type="button"
                  onClick={() => borrarPersona(p)}
                  aria-label={`Borrar a ${p.nombre}`}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-sm hover:bg-[#1B1B1B]/10"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Categorías */}
      <div className="space-y-6">
        {CATEGORIAS.map((c, i) => (
          <TarjetaCategoria
            key={c.id}
            categoria={c}
            indice={i}
            personas={estado.personas}
            votos={estado.votos[c.id] ?? {}}
            nombreDe={nombreDe}
            onNominar={(id) => nominar(c.id, id)}
            onNominarNueva={(nombre) => {
              const id = agregarPersona(nombre);
              if (id) nominar(c.id, id);
            }}
            onQuitar={(id) => quitarNominacion(c, id)}
            onSumar={(id, d) => sumar(c.id, id, d)}
          />
        ))}
      </div>

      {/* Resumen */}
      <section className="rounded-lg border-[3px] border-[#1B1B1B] bg-[#3F8F45] p-4 text-white shadow-[4px_4px_0_#1B1B1B]">
        <h2 className="text-2xl font-bold" style={DISPLAY}>
          🏆 Ganadoras hasta ahora
        </h2>
        <ul className="mt-3 divide-y divide-white/25">
          {CATEGORIAS.map((c) => {
            const { max, ids } = lideres(estado.votos[c.id]);
            return (
              <li key={c.id} className="flex items-baseline justify-between gap-3 py-2">
                <span className="text-base leading-snug">
                  {c.icono} {c.nombre}
                </span>
                <span className="shrink-0 text-right font-bold" style={DISPLAY}>
                  {ids.length === 0
                    ? '—'
                    : `${ids.map(nombreDe).join(' / ')}${ids.length > 1 ? ' (empate)' : ''} · ${max}`}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        <button
          type="button"
          onClick={reiniciarVotos}
          className="rounded-md border-[3px] border-[#1B1B1B] bg-[#E5A23C] px-4 py-2 font-bold shadow-[3px_3px_0_#1B1B1B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          style={DISPLAY}
        >
          Votos a cero
        </button>
        <button
          type="button"
          onClick={borrarTodo}
          className="rounded-md border-[3px] border-[#1B1B1B] bg-white px-4 py-2 font-bold text-[#B3261E] shadow-[3px_3px_0_#1B1B1B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          style={DISPLAY}
        >
          Borrar todo
        </button>
      </div>
      <p className="text-center text-sm opacity-60">
        Los votos se guardan solo en este teléfono. Si recargas la página no se pierden.
      </p>
    </div>
  );
}

const FONDOS = ['#D98580', '#F0C49B', '#B8B6EA', '#E5A23C'];

function TarjetaCategoria({
  categoria,
  indice,
  personas,
  votos,
  nombreDe,
  onNominar,
  onNominarNueva,
  onQuitar,
  onSumar,
}: {
  categoria: Categoria;
  indice: number;
  personas: Persona[];
  votos: Record<string, number>;
  nombreDe: (id: string) => string;
  onNominar: (personaId: string) => void;
  onNominarNueva: (nombre: string) => void;
  onQuitar: (personaId: string) => void;
  onSumar: (personaId: string, delta: number) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState('');
  const nominadas = Object.keys(votos).filter((id) => personas.some((p) => p.id === id));
  const disponibles = personas.filter((p) => !(p.id in votos));
  const { ids: ganadoras } = lideres(votos);
  const total = nominadas.reduce((s, id) => s + (votos[id] ?? 0), 0);
  const inclinacion = indice % 2 === 0 ? '-rotate-1' : 'rotate-1';

  return (
    <section className="rounded-lg border-[3px] border-[#1B1B1B] bg-[#FFF9EF] shadow-[4px_4px_0_#1B1B1B]">
      <header className="flex items-start gap-3 border-b-[3px] border-[#1B1B1B] p-3" style={{ background: FONDOS[indice % FONDOS.length] }}>
        <span aria-hidden className={`text-4xl leading-none ${inclinacion}`}>
          {categoria.icono}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-xl font-bold leading-tight" style={DISPLAY}>
            {categoria.nombre}
          </h3>
          <p className="mt-0.5 text-sm leading-snug">{categoria.descripcion}</p>
        </div>
        <span className="shrink-0 rounded border-2 border-[#1B1B1B] bg-white px-2 py-0.5 font-mono text-xs font-bold">
          {total} voto{total === 1 ? '' : 's'}
        </span>
      </header>

      <div className="p-3">
        {nominadas.length === 0 ? (
          <p className="py-2 text-base italic opacity-70">Nadie nominada todavía.</p>
        ) : (
          <ul className="space-y-2">
            {nominadas.map((id) => {
              const gana = ganadoras.includes(id);
              return (
                <li
                  key={id}
                  className={`flex items-center gap-2 rounded-md border-2 border-[#1B1B1B] p-2 ${gana ? 'bg-[#FBE7B5]' : 'bg-white'}`}
                >
                  <button
                    type="button"
                    onClick={() => onQuitar(id)}
                    aria-label={`Quitar a ${nombreDe(id)} de esta categoría`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm opacity-50 hover:bg-[#1B1B1B]/10 hover:opacity-100"
                  >
                    ✕
                  </button>
                  <span className="min-w-0 flex-1 truncate text-lg">
                    {gana && (
                      <span aria-label={ganadoras.length > 1 ? 'Empate' : 'Va ganando'} className="mr-1">
                        👑
                      </span>
                    )}
                    {nombreDe(id)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSumar(id, -1)}
                    disabled={(votos[id] ?? 0) === 0}
                    aria-label={`Quitar un voto a ${nombreDe(id)}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border-2 border-[#1B1B1B] bg-white text-2xl font-bold disabled:opacity-30"
                  >
                    −
                  </button>
                  <span
                    className="w-10 shrink-0 text-center text-2xl font-bold tabular-nums"
                    style={DISPLAY}
                    aria-live="polite"
                  >
                    {votos[id] ?? 0}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSumar(id, 1)}
                    aria-label={`Sumar un voto a ${nombreDe(id)}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border-2 border-[#1B1B1B] bg-[#3F8F45] text-2xl font-bold text-white shadow-[2px_2px_0_#1B1B1B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                  >
                    +
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {abierto ? (
          <div className="mt-3 rounded-md border-2 border-dashed border-[#1B1B1B] p-3">
            {disponibles.length > 0 && (
              <>
                <p className="font-mono text-xs uppercase tracking-widest opacity-70">Toca para nominar</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {disponibles.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onNominar(p.id)}
                      className="rounded-full border-2 border-[#1B1B1B] bg-[#F0C49B] px-3 py-1 text-base active:bg-[#E5A23C]"
                    >
                      + {p.nombre}
                    </button>
                  ))}
                </div>
              </>
            )}
            <form
              className={`flex gap-2 ${disponibles.length > 0 ? 'mt-3' : ''}`}
              onSubmit={(ev) => {
                ev.preventDefault();
                onNominarNueva(nombre);
                setNombre('');
              }}
            >
              <label htmlFor={`nueva-${categoria.id}`} className="sr-only">
                Nombre nuevo
              </label>
              <input
                id={`nueva-${categoria.id}`}
                value={nombre}
                onChange={(ev) => setNombre(ev.target.value)}
                placeholder="O escribe un nombre nuevo"
                autoComplete="off"
                enterKeyHint="done"
                className="min-w-0 flex-1 rounded-md border-2 border-[#1B1B1B] bg-white px-3 py-2 text-base outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-md border-2 border-[#1B1B1B] bg-[#3F8F45] px-3 py-2 font-bold text-white"
                style={DISPLAY}
              >
                Nominar
              </button>
            </form>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              className="mt-3 w-full text-center font-mono text-xs uppercase tracking-widest underline underline-offset-4"
            >
              Listo
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAbierto(true)}
            className="mt-3 w-full rounded-md border-2 border-dashed border-[#1B1B1B] py-2 text-base font-bold"
            style={DISPLAY}
          >
            + Nominar a alguien
          </button>
        )}
      </div>
    </section>
  );
}
