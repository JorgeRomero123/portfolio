import type { Metadata } from 'next';
import { Familjen_Grotesk, Newsreader } from 'next/font/google';
import PanelAdmin from '@/components/posada-primas/PanelAdmin';

const display = Familjen_Grotesk({ subsets: ['latin'], variable: '--font-posada-display' });
const body = Newsreader({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-posada-body' });

// Panel de la votación. Sin login: abre con la clave secreta que da la primera vez.
export const metadata: Metadata = {
  title: 'Posada Primas 2026 · Panel',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: 'no-referrer',
};

export default function PosadaPrimasPanelPage() {
  return (
    // Capa a pantalla completa, igual que la boleta: tapa la navegación del portafolio.
    <div
      className={`${display.variable} ${body.variable} fixed inset-0 z-[100] overflow-y-auto bg-[#F4EDE1] text-[#1B1B1B]`}
      style={{
        fontFamily: 'var(--font-posada-body), serif',
        backgroundImage: 'radial-gradient(rgba(27,27,27,0.09) 1px, transparent 1.2px)',
        backgroundSize: '14px 14px',
      }}
    >
      <div className="mx-auto max-w-xl px-4 pb-16 pt-8">
        <h1
          className="text-4xl font-bold leading-[0.95] text-[#B3261E]"
          style={{ fontFamily: 'var(--font-posada-display), sans-serif' }}
        >
          Posada Primas 2026 · Panel
        </h1>
        <p className="mt-2 text-lg italic leading-snug">
          Aquí ves quién va ganando. Los nombres que sugieras salen en la boleta para tocarlos rápido; la gente también puede escribir otros.
        </p>
        <div className="mt-6">
          <PanelAdmin />
        </div>
      </div>
    </div>
  );
}
