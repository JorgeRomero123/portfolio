'use client';

import { useEffect, useState } from 'react';
import { CATEGORIAS } from './categorias';
import { DISPLAY, FONDOS } from './estilo';

// La boleta que llena cada invitada desde su teléfono. El teléfono guarda un id propio en
// localStorage: con él, si vuelve a votar, se reemplaza su boleta en vez de contar doble.
const LLAVE_VOTANTE = 'posada-primas-2026:votante';
const LLAVE_NOMBRE = 'posada-primas-2026:nombre';

type Estado = 'cargando' | 'sin-servicio' | 'votando' | 'enviando' | 'gracias';

function idDelTelefono(): string {
  try {
    const guardado = localStorage.getItem(LLAVE_VOTANTE);
    if (guardado) return guardado;
  } catch {}
  const nuevo =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
          (Number(c) ^ (Math.floor(Math.random() * 256) & (15 >> (Number(c) / 4)))).toString(16),
        );
  try {
    localStorage.setItem(LLAVE_VOTANTE, nuevo);
  } catch {}
  return nuevo;
}

export default function Boleta() {
  const [estado, setEstado] = useState<Estado>('cargando');
  const [nombres, setNombres] = useState<string[]>([]);
  const [nombre, setNombre] = useState('');
  const [votos, setVotos] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [votante, setVotante] = useState<string | null>(null);

  useEffect(() => {
    const id = idDelTelefono();
    let nombreGuardado = '';
    try {
      nombreGuardado = localStorage.getItem(LLAVE_NOMBRE) ?? '';
    } catch {}
    fetch(`/api/posada-primas?votante=${encodeURIComponent(id)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: { nombres: string[]; miBoleta: { nombre: string; votos: Record<string, string> } | null }) => {
        setVotante(id);
        setNombres(d.nombres);
        setNombre(d.miBoleta?.nombre ?? nombreGuardado);
        setVotos(d.miBoleta?.votos ?? {});
        setEstado(d.miBoleta ? 'gracias' : 'votando');
      })
      .catch(() => setEstado('sin-servicio'));
  }, []);

  const categorias = CATEGORIAS;
  const elegidas = categorias.filter((c) => votos[c.id]?.trim()).length;
  // Sugerencias para una categoría: los nombres que ya existen más los que esta persona escribió
  // en las otras categorías (la propia no, para no sugerir lo que va tecleando).
  const sugerenciasPara = (categoriaId: string) => {
    const lista = [...nombres];
    for (const [cat, v] of Object.entries(votos)) {
      const n = v.trim();
      if (cat !== categoriaId && n && !lista.some((s) => igual(s, n))) lista.push(n);
    }
    return lista;
  };

  async function enviar() {
    setError(null);
    if (!nombre.trim()) {
      setError('Escribe tu nombre arriba.');
      document.getElementById('tu-nombre')?.focus();
      return;
    }
    if (elegidas === 0) {
      setError('Escribe o elige un nombre en al menos una categoría.');
      return;
    }
    setEstado('enviando');
    try {
      const r = await fetch('/api/posada-primas', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ votante, nombre, votos }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error && d.error !== 'unavailable' ? d.error : 'No se pudo guardar. Intenta otra vez.');
      try {
        localStorage.setItem(LLAVE_NOMBRE, nombre.trim());
      } catch {}
      setVotos(d.votos ?? votos);
      setEstado('gracias');
      document.getElementById('posada-arriba')?.scrollIntoView({ behavior: 'smooth' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar. Intenta otra vez.');
      setEstado('votando');
    }
  }

  if (estado === 'cargando') {
    return <p className="py-16 text-center font-mono text-sm uppercase tracking-widest opacity-60">Cargando boleta…</p>;
  }

  if (estado === 'sin-servicio') {
    return (
      <Aviso titulo="La votación no está disponible ahorita">
        Intenta de nuevo en un ratito. Si sigue igual, avísale a Jorge.
      </Aviso>
    );
  }

  if (estado === 'gracias') {
    return (
      <div className="space-y-6">
        <Aviso titulo={`¡Gracias, ${nombre}! 🎉`}>
          Tus votos quedaron guardados. Los resultados se dan a conocer en la posada.
        </Aviso>
        <section className="rounded-lg border-[3px] border-[#1B1B1B] bg-[#FFF9EF] p-4 shadow-[4px_4px_0_#1B1B1B]">
          <h2 className="text-xl font-bold" style={DISPLAY}>
            Tus votos
          </h2>
          <ul className="mt-2 divide-y divide-[#1B1B1B]/15">
            {categorias.map((c) => (
              <li key={c.id} className="flex items-baseline justify-between gap-3 py-2">
                <span className="text-base">
                  {c.icono} {c.nombre}
                </span>
                <span className="shrink-0 font-bold" style={DISPLAY}>
                  {votos[c.id] ?? '—'}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <button
          type="button"
          onClick={() => setEstado('votando')}
          className="w-full rounded-md border-[3px] border-[#1B1B1B] bg-white px-4 py-3 text-lg font-bold shadow-[3px_3px_0_#1B1B1B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          style={DISPLAY}
        >
          Cambiar mis votos
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-24">
      <section className="rounded-lg border-[3px] border-[#1B1B1B] bg-[#FFF9EF] p-4 shadow-[4px_4px_0_#1B1B1B]">
        <label htmlFor="tu-nombre" className="text-xl font-bold" style={DISPLAY}>
          ¿Quién vota?
        </label>
        <input
          id="tu-nombre"
          value={nombre}
          onChange={(ev) => setNombre(ev.target.value)}
          placeholder="Tu nombre"
          autoComplete="given-name"
          maxLength={60}
          className="mt-2 w-full rounded-md border-[3px] border-[#1B1B1B] bg-white px-3 py-2 text-lg outline-none focus:shadow-[3px_3px_0_#1B1B1B]"
        />
        <p className="mt-2 text-sm opacity-70">
          En cada categoría toca un nombre o escribe el de quien quieras. Puedes dejar alguna en blanco.
        </p>
      </section>

      {categorias.map((c, i) => (
        <fieldset key={c.id} className="rounded-lg border-[3px] border-[#1B1B1B] bg-[#FFF9EF] shadow-[4px_4px_0_#1B1B1B]">
          <legend className="sr-only">{c.nombre}</legend>
          <div
            className="flex items-start gap-3 rounded-t-[5px] border-b-[3px] border-[#1B1B1B] p-3"
            style={{ background: FONDOS[i % FONDOS.length] }}
          >
            <span aria-hidden className={`text-4xl leading-none ${i % 2 === 0 ? '-rotate-1' : 'rotate-1'}`}>
              {c.icono}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-xl font-bold leading-tight" style={DISPLAY}>
                {c.nombre}
              </h3>
              <p className="mt-0.5 text-sm leading-snug">{c.descripcion}</p>
            </div>
          </div>
          <EleccionNombre
            id={c.id}
            valor={votos[c.id] ?? ''}
            sugerencias={sugerenciasPara(c.id)}
            onCambiar={(n) =>
              setVotos((v) => {
                const nuevo = { ...v };
                if (n) nuevo[c.id] = n;
                else delete nuevo[c.id];
                return nuevo;
              })
            }
          />
        </fieldset>
      ))}

      {/* Barra fija para enviar */}
      <div className="fixed inset-x-0 bottom-0 z-[110] border-t-[3px] border-[#1B1B1B] bg-[#F4EDE1] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto max-w-xl">
          {error && (
            <p role="alert" className="mb-2 text-center text-base font-bold text-[#B3261E]">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={enviar}
            disabled={estado === 'enviando'}
            className="w-full rounded-md border-[3px] border-[#1B1B1B] bg-[#B3261E] px-4 py-3 text-xl font-bold text-white shadow-[3px_3px_0_#1B1B1B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
            style={DISPLAY}
          >
            {estado === 'enviando' ? 'Enviando…' : `Enviar mis votos (${elegidas}/${categorias.length})`}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Mismo nombre aunque cambien mayúsculas, acentos o espacios. */
function igual(a: string, b: string) {
  const k = (n: string) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim().replace(/\s+/g, ' ');
  return k(a) === k(b);
}

function EleccionNombre({
  id,
  valor,
  sugerencias,
  onCambiar,
}: {
  id: string;
  valor: string;
  sugerencias: string[];
  onCambiar: (nombre: string) => void;
}) {
  const elegida = valor.trim();
  // Lo que se tecleó a mano se ve en el campo; si se tocó un nombre de la lista, el campo queda vacío.
  const [escrito, setEscrito] = useState(() => (elegida && !sugerencias.some((s) => s === valor) ? valor : ''));

  return (
    <div className="space-y-3 p-3">
      {sugerencias.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {sugerencias.map((p) => {
            const activa = !!elegida && igual(p, elegida);
            return (
              <button
                key={p}
                type="button"
                aria-pressed={activa}
                onClick={() => {
                  setEscrito('');
                  onCambiar(activa ? '' : p);
                }}
                className={`rounded-full border-[3px] border-[#1B1B1B] px-4 py-2 text-lg transition-transform ${
                  activa ? 'bg-[#3F8F45] font-bold text-white shadow-[3px_3px_0_#1B1B1B]' : 'bg-white active:scale-95'
                }`}
              >
                {activa && '✓ '}
                {p}
              </button>
            );
          })}
        </div>
      )}
      <label htmlFor={`otro-${id}`} className="sr-only">
        Escribe un nombre
      </label>
      <input
        id={`otro-${id}`}
        value={escrito}
        onChange={(ev) => {
          setEscrito(ev.target.value);
          onCambiar(ev.target.value);
        }}
        placeholder={sugerencias.length > 0 ? 'O escribe otro nombre' : 'Escribe un nombre'}
        maxLength={60}
        autoComplete="off"
        enterKeyHint="done"
        className="w-full rounded-md border-2 border-[#1B1B1B] bg-white px-3 py-2 text-lg outline-none focus:shadow-[3px_3px_0_#1B1B1B]"
      />
    </div>
  );
}

function Aviso({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border-[3px] border-[#1B1B1B] bg-[#FFF9EF] p-5 text-center shadow-[4px_4px_0_#1B1B1B]">
      <h2 className="text-2xl font-bold" style={DISPLAY}>
        {titulo}
      </h2>
      <p className="mt-2 text-lg leading-snug">{children}</p>
    </section>
  );
}
