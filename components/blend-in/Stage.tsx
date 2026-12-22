import { Familjen_Grotesk, Newsreader } from 'next/font/google';

const display = Familjen_Grotesk({ subsets: ['latin'], variable: '--font-blend-display' });
const body = Newsreader({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-blend-body' });

/** Full-screen paper sheet: covers the site's navigation, so an invited player only sees the game. */
export default function Stage({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${display.variable} ${body.variable} fixed inset-0 z-[100] overflow-y-auto overscroll-contain bg-[#F4EDE1] text-[#1B1B1B]`}
      style={{
        fontFamily: 'var(--font-blend-body), serif',
        backgroundImage: 'radial-gradient(rgba(27,27,27,0.09) 1px, transparent 1.2px)',
        backgroundSize: '14px 14px',
      }}
    >
      <div className="mx-auto max-w-lg px-4 pb-16 pt-5">{children}</div>
    </div>
  );
}
