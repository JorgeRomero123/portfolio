import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Room from '@/components/blend-in/Room';
import Stage from '@/components/blend-in/Stage';

const TITLE = 'Join the game | Blend In';
const DESCRIPTION = 'You’re invited to a bluffing word game. Open the link, type your name and play.';
// Named here because a page's own openGraph block drops the image it would inherit from ../.
const IMAGE = { url: '/blend-in/opengraph-image.png', width: 1200, height: 630 };

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { type: 'website', title: TITLE, description: DESCRIPTION, images: [IMAGE] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: [IMAGE] },
  robots: { index: false, follow: false },
};

export default async function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const upper = code.toUpperCase();
  if (code !== upper) redirect(`/blend-in/${encodeURIComponent(upper)}`);
  return <Stage><Room key={code} code={code} /></Stage>;
}
