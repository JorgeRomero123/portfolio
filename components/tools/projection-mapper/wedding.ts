import type { Effect } from './effects';
import { clear } from './kit';

/**
 * Engagement-party effects for Melissa & Eduardo. Same rules as the other effect files:
 * a pure function of `t` plus values derived from the particle index, so the speed slider
 * works without jumps. Particles loop every LOOP seconds, so they repeat seamlessly.
 */

const TAU = Math.PI * 2;
const LOOP = 8;
const wrap = (v: number) => v - Math.floor(v);
const PALETTE = ['#f7b7c5', '#e8b86d', '#fff4e6'];

/** Deterministic pseudo-random number in [0, 1) for particle `i`, channel `k`. */
const hash = (i: number, k: number) => wrap(Math.sin(i * 127.1 + k * 311.7) * 43758.5453);

function heartPath(c: CanvasRenderingContext2D, x: number, y: number, size: number) {
  c.beginPath();
  for (let i = 0; i <= 48; i++) {
    const a = (TAU * i) / 48;
    const px = 16 * Math.sin(a) ** 3;
    const py = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    const X = x + (px * size) / 16;
    const Y = y - (py * size) / 16;
    if (i === 0) c.moveTo(X, Y); else c.lineTo(X, Y);
  }
  c.closePath();
}

const hearts: Effect = (ctx, w, h, t) => {
  clear(ctx, w, h);
  const m = Math.min(w, h);
  const n = Math.min(60, Math.max(18, Math.round((w * h) / 40000)));
  for (let i = 0; i < n; i++) {
    const size = (0.025 + hash(i, 2) * 0.05) * m;
    // Rise from below the frame to above it, then start again.
    const y = h + size * 2 - wrap(t / LOOP + hash(i, 1)) * (h + size * 4);
    const sway = (0.02 + hash(i, 6) * 0.03) * w;
    const x = hash(i, 3) * w + Math.sin(TAU * (1 + Math.floor(hash(i, 4) * 2)) * (t / LOOP) + hash(i, 5) * TAU) * sway;
    ctx.fillStyle = PALETTE[Math.floor(hash(i, 7) * PALETTE.length)];
    heartPath(ctx, x, y, size);
    ctx.fill();
  }
};

const confetti: Effect = (ctx, w, h, t) => {
  clear(ctx, w, h);
  const m = Math.min(w, h);
  const n = Math.min(160, Math.max(40, Math.round((w * h) / 12000)));
  for (let i = 0; i < n; i++) {
    const k = wrap(t / LOOP + hash(i, 1));
    const y = -0.04 * h + k * 1.08 * h;
    const sway = (0.01 + hash(i, 6) * 0.03) * w;
    const x = hash(i, 3) * w + Math.sin(TAU * (1 + Math.floor(hash(i, 4) * 2)) * (t / LOOP) + hash(i, 5) * TAU) * sway;
    const spin = TAU * (1 + Math.floor(hash(i, 8) * 3)) * (t / LOOP) + hash(i, 9) * TAU;
    const cw = (0.008 + hash(i, 10) * 0.007) * m;
    const ch = cw * 1.7;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    ctx.fillStyle = PALETTE[Math.floor(hash(i, 11) * PALETTE.length)];
    ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
    ctx.restore();
  }
};

// Artwork lives in /public/projection-mapper/wedding. Loaded on first use, like the catrinas.
const images = new Map<string, HTMLImageElement>();
function loadImage(name: string) {
  let img = images.get(name);
  if (!img) {
    img = new Image();
    img.src = `/projection-mapper/wedding/${name}.png`;
    images.set(name, img);
  }
  return img;
}

function artwork(name: string): Effect {
  return (ctx, w, h, t) => {
    clear(ctx, w, h);
    const img = loadImage(name);
    if (!img.complete || !img.naturalWidth) return;
    // Fit inside the surface and keep the artwork's proportions.
    const k = Math.min(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
    ctx.globalAlpha = 0.9 + 0.1 * Math.sin(t * 1.2);
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    ctx.globalAlpha = 1;
  };
}

export const weddingEffects: Record<string, Effect> = {
  'wedding-title': artwork('titulo'),
  'wedding-monogram': artwork('monograma'),
  'wedding-hearts': hearts,
  'wedding-confetti': confetti,
};
