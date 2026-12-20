import type { Metadata } from 'next';
import { Familjen_Grotesk, Newsreader } from 'next/font/google';
import Boleta from '@/components/posada-primas/Boleta';

const display = Familjen_Grotesk({ subsets: ['latin'], variable: '--font-posada-display' });
const body = Newsreader({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-posada-body' });

// Página privada: no está en la navegación ni en robots.txt (ahí cualquiera vería la ruta).
// El noindex basta para que los buscadores no la listen.
export const metadata: Metadata = {
  title: 'Posada Primas 2026 · ¡Vota por tus favoritas!',
  description: 'Boleta de la Posada Primas 2026.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false, noimageindex: true },
  },
};

export default function PosadaPrimasPage() {
  return (
    // Capa a pantalla completa: tapa la navegación del portafolio para que la página sea solo de la posada.
    <div
      className={`${display.variable} ${body.variable} fixed inset-0 z-[100] overflow-y-auto bg-[#F4EDE1] text-[#1B1B1B]`}
      style={{
        fontFamily: 'var(--font-posada-body), serif',
        backgroundImage: 'radial-gradient(rgba(27,27,27,0.09) 1px, transparent 1.2px)',
        backgroundSize: '14px 14px',
      }}
    >
      {/* Tira de foquitos navideños */}
      <div className="flex justify-around overflow-hidden border-b-[3px] border-[#1B1B1B] bg-[#3F8F45] py-2" aria-hidden>
        {Array.from({ length: 14 }, (_, i) => (
          <span
            key={i}
            className="block h-3 w-3 rounded-full border-2 border-[#1B1B1B]"
            style={{ background: ['#D98580', '#E5A23C', '#F4EDE1', '#6C7DE0'][i % 4] }}
          />
        ))}
      </div>

      <div id="posada-arriba" className="mx-auto max-w-xl px-4 pb-16 pt-8">
        <header className="text-center">
          <span className="inline-block -rotate-2 rounded-md border-[3px] border-[#1B1B1B] bg-[#E5A23C] px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest shadow-[3px_3px_0_#1B1B1B]">
            ¡Vota por tus favoritas!
          </span>
          <h1
            className="mt-4 text-5xl font-bold leading-[0.95] text-[#B3261E] sm:text-6xl"
            style={{ fontFamily: 'var(--font-posada-display), sans-serif' }}
          >
            Posada Primas{' '}
            <span className="relative inline-block text-[#1B1B1B]">
              <span className="relative z-10">2026</span>
              <span aria-hidden className="absolute inset-x-[-6px] bottom-1 z-0 h-4 -rotate-2 bg-[#F0C49B]" />
            </span>
          </h1>
          <p className="mt-4 text-lg italic leading-snug">
            Elige a tu favorita en cada categoría. Los resultados se dan a conocer en la posada.
          </p>
        </header>

        <div className="mt-8">
          <Boleta />
        </div>
      </div>
    </div>
  );
}
