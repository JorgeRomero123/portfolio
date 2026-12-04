import { promises as fs } from 'fs';
import path from 'path';
import { Familjen_Grotesk, Newsreader } from 'next/font/google';
import BuildingExperience, { type FramedPhoto, type Panorama } from '@/components/building/BuildingExperience';
import game from '@/content/the-game.json';
import { getGalleryData } from '@/lib/content';
import type { Photo360Data } from '@/lib/types';

/**
 * The homepage: a building you ride down in an elevator, floor by floor. Title and
 * description come from the root layout.
 */

const familjen = Familjen_Grotesk({ subsets: ['latin'] });
const newsreader = Newsreader({ subsets: ['latin'], axes: ['opsz'] });

/** Six landscape photos for the gallery wall: one from each place first, then the rest in order. */
async function getFramedPhotos(): Promise<FramedPhoto[]> {
  try {
    const landscape = (await getGalleryData()).photos.filter((p) => !p.isPortrait);
    const picks = [...new Map(landscape.map((p) => [p.category, p] as const)).values()];
    for (const p of landscape) {
      if (picks.length >= 6) break;
      if (!picks.includes(p)) picks.push(p);
    }
    return picks.slice(0, 6).map((p) => ({
      url: p.url,
      place: p.category,
      // drone frames are named after the camera's files
      drone: p.title.startsWith('DJI_'),
    }));
  } catch {
    return [];
  }
}

async function getPanoramas(): Promise<Panorama[]> {
  try {
    const file = path.join(process.cwd(), 'content', 'photos360.json');
    const data: Photo360Data = JSON.parse(await fs.readFile(file, 'utf8'));
    return data.photos.slice(0, 3).map(({ id, url, title }) => ({ id, url, title }));
  } catch {
    return [];
  }
}

/** Just the colours of The Game's stops, for the board on the link; the rest stays on /the-game. */
const GAME_COLORS = game.sections.map((s) => s.color);

export default async function Home() {
  const [photos, panoramas] = await Promise.all([getFramedPhotos(), getPanoramas()]);
  return (
    <BuildingExperience
      photos={photos}
      panoramas={panoramas}
      gameColors={GAME_COLORS}
      fonts={{
        display: familjen.style.fontFamily,
        body: newsreader.style.fontFamily,
        // JetBrains Mono is loaded once in app/layout.tsx and exposed as this variable.
        mono: 'var(--font-jetbrains-mono), ui-monospace, monospace',
      }}
    />
  );
}
