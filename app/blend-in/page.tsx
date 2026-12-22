import type { Metadata } from 'next';
import Home from '@/components/blend-in/Home';
import Stage from '@/components/blend-in/Stage';

const DESCRIPTION =
  'A bluffing word game for 3 to 10 friends. Host a room, send the link, and find out who doesn’t know the secret word.';

// The share image comes from ./opengraph-image.png.
export const metadata: Metadata = {
  title: 'Blend In | Jorge Romero Romanis',
  description: DESCRIPTION,
  alternates: { canonical: '/blend-in' },
  openGraph: { type: 'website', url: '/blend-in', title: 'Blend In', description: DESCRIPTION },
  twitter: { card: 'summary_large_image', title: 'Blend In', description: DESCRIPTION },
};

export default function BlendInPage() {
  return <Stage><Home /></Stage>;
}
