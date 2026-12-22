'use client';

import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';

export const DISPLAY = { fontFamily: 'var(--font-blend-display), sans-serif' };
/** Player colours, in join order. All take ink text. */
const COLORS = ['#F0C49B', '#B8B6EA', '#E5A23C', '#D98580', '#8FC593', '#9AA6EE', '#FFFAF2', '#E8D26A', '#CFCBC3', '#E3A98A'];
export const colorOf = (i: number) => COLORS[Math.max(0, i) % COLORS.length];

const TONES = { main: 'bg-[#E5A23C]', plain: 'bg-[#FFFAF2]', loud: 'bg-[#8FC593]' };

export function Button({
  tone = 'plain',
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof TONES }) {
  return (
    <button
      type="button"
      style={DISPLAY}
      className={`min-h-12 rounded-lg border-[3px] border-[#1B1B1B] px-5 py-2 text-lg font-bold shadow-[4px_4px_0_#1B1B1B] transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#1B1B1B] active:translate-x-1 active:translate-y-1 active:shadow-none disabled:pointer-events-none disabled:opacity-50 ${TONES[tone]} ${className}`}
      {...rest}
    />
  );
}

/** Small text button that asks for a second tap before doing anything. */
export function ConfirmLink({ label, sure, onConfirm, children }: { label?: string; sure: string; onConfirm: () => void; children: ReactNode }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(id);
  }, [armed]);
  return (
    <button
      type="button"
      aria-label={armed ? undefined : label}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      className={`min-h-11 rounded px-2 text-base underline underline-offset-4 ${armed ? 'bg-[#D98580] font-semibold' : ''}`}
    >
      {armed ? sure : children}
    </button>
  );
}

export function Field({ label, className = '', ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block text-left">
      <span className="mb-1 block text-base font-semibold">{label}</span>
      <input
        autoComplete="off"
        className={`min-h-12 w-full rounded-lg border-[3px] border-[#1B1B1B] bg-[#FFFAF2] px-3 text-xl outline-none focus-visible:ring-4 focus-visible:ring-[#6C7DE0] ${className}`}
        {...rest}
      />
    </label>
  );
}

export function Panel({ children, className = 'bg-[#FFFAF2]' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border-[3px] border-[#1B1B1B] p-4 shadow-[5px_5px_0_#1B1B1B] ${className}`}>{children}</section>;
}

export function Heading({ children }: { children: ReactNode }) {
  return <h2 style={DISPLAY} className="text-2xl font-bold leading-tight">{children}</h2>;
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="min-h-0 text-lg font-semibold empty:hidden">
      {children && <span className="rounded border-2 border-[#1B1B1B] bg-[#D98580] px-2 py-0.5">{children}</span>}
    </p>
  );
}
