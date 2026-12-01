// Draw a transaction's two signatures as a flower.
//
// Honest part (one mark per real byte, nothing invented):
//   - every byte of tx.signatures[0] (secp256k1, 64 B) is one gold petal in the core;
//   - every byte of the ML-DSA-87 signature (4,627 B) is one petal of the bloom;
//   - petals sit on a golden-angle spiral at constant density, so the area each part
//     covers is proportional to its byte count, and every bloom uses the same scale.
//   - a byte's value sets its petal's length, width, small radial offset, and colour.
//
// Decoration (derived, never added data): the palette, outer ring ticks and star dust
// come from the tx hash; the large translucent back petals from the first PQ bytes.

export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // ~137.508 degrees

/** Petal scale is fixed for every bloom, so a classical-only tx is visibly just a seed. */
const REFERENCE_BYTES = 64 + 4627;
const BLOOM_FILL = 0.8; // fraction of the half-size the spiral may use
const RING = 0.9; // outer ring radius as a fraction of the half-size

export interface BloomInput {
  hash: string;
  classical: Uint8Array;
  pq: Uint8Array | null;
}

/**
 * A curated bloom palette: hue and lightness run from `from` (centre) to `to` (edge).
 * No palette touches gold/yellow (roughly 35–70°), so the gold core always stands out.
 */
export interface Palette {
  name: string;
  from: { h: number; s: number; l: number };
  to: { h: number; s: number; l: number };
}

export const PALETTES: readonly Palette[] = [
  { name: "violet → pink", from: { h: 268, s: 72, l: 50 }, to: { h: 328, s: 82, l: 64 } },
  { name: "teal → blue", from: { h: 174, s: 68, l: 44 }, to: { h: 214, s: 80, l: 62 } },
  { name: "indigo → magenta", from: { h: 244, s: 70, l: 52 }, to: { h: 304, s: 78, l: 62 } },
  { name: "coral → rose", from: { h: 12, s: 86, l: 60 }, to: { h: -18, s: 78, l: 66 } },
  { name: "aqua → violet", from: { h: 182, s: 70, l: 50 }, to: { h: 268, s: 74, l: 66 } },
  { name: "deep blue → cyan", from: { h: 226, s: 78, l: 46 }, to: { h: 188, s: 84, l: 62 } },
  { name: "plum → orchid", from: { h: 288, s: 52, l: 40 }, to: { h: 312, s: 64, l: 70 } },
  { name: "ember red → rose", from: { h: 2, s: 82, l: 48 }, to: { h: -24, s: 74, l: 66 } },
];

/** Keep any hue out of the gold band so petals never read as part of the core. */
function avoidGold(h: number): number {
  const x = ((h % 360) + 360) % 360;
  if (x >= 35 && x <= 70) return x < 52.5 ? 34 : 71;
  return x;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-f]/gi, "").padEnd(64, "0").slice(0, 64);
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The tx hash picks one curated palette. */
export function paletteFor(hash: string): Palette {
  return PALETTES[hexToBytes(hash)[0] % PALETTES.length];
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Colour along the palette at radial fraction f, plus a small per-byte nibble offset. */
function bloomColor(pal: Palette, f: number, byte: number, alpha: number): string {
  const hi = ((byte >> 4) - 7.5) / 7.5; // -1..1
  const lo = ((byte & 15) - 7.5) / 7.5;
  const h = avoidGold(lerp(pal.from.h, pal.to.h, f) + hi * 7);
  const s = lerp(pal.from.s, pal.to.s, f);
  const l = lerp(pal.from.l, pal.to.l, f) + lo * 6;
  return `hsla(${h.toFixed(1)}, ${s.toFixed(0)}%, ${l.toFixed(1)}%, ${alpha})`;
}

function paletteHsl(pal: Palette, f: number, l: number, a = 1): string {
  return `hsla(${avoidGold(lerp(pal.from.h, pal.to.h, f)).toFixed(1)}, ${lerp(pal.from.s, pal.to.s, f).toFixed(0)}%, ${l}%, ${a})`;
}

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);

interface Petal {
  x: number;
  y: number;
  angle: number;
  rx: number;
  ry: number;
  color: string;
}

export interface BloomScene {
  size: number;
  hasBloom: boolean;
  palette: Palette;
  /** Draw the bloom at `progress` (0..1) into a context sized `size` CSS px. */
  draw(ctx: CanvasRenderingContext2D, progress: number): void;
}

/**
 * Precompute everything for one bloom at one size. `draw` is then cheap enough to
 * call every animation frame (one ellipse per byte).
 */
export function createBloomScene(input: BloomInput, size: number, opts: { caption?: boolean } = {}): BloomScene {
  const { caption = true } = opts;
  const hashBytes = hexToBytes(input.hash);
  const pal = paletteFor(input.hash);
  const pq = input.pq ?? new Uint8Array();
  const classical = input.classical;
  const hasBloom = pq.length > 0;

  const half = size / 2;
  const cx = half;
  const cy = half;
  const R = half * BLOOM_FILL;
  const k = R / Math.sqrt(REFERENCE_BYTES);
  const n = classical.length + pq.length;

  // ---- petals, in spiral order (core first) ----
  const petals: Petal[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const isCore = i < classical.length;
    const byte = isCore ? classical[i] : pq[i - classical.length];
    const t = byte / 255;
    const angle = i * GOLDEN_ANGLE;
    const r = k * (Math.sqrt(i + 0.5) + (t - 0.5) * 0.4);
    const f = Math.min(r / R, 1);
    const len = k * (1.5 + 1.7 * t) * (0.75 + 0.75 * f);
    const wid = len * (0.36 + 0.14 * t);
    // Petal centre sits a little outward from its spiral point, so petals radiate.
    const pr = r + len * 0.22;
    const x = cx + pr * Math.cos(angle);
    const y = cy + pr * Math.sin(angle);

    const color = isCore
      ? `hsla(${40 + t * 10}, 100%, ${55 + t * 12}%, ${hasBloom ? 0.9 : 0.5})`
      : bloomColor(pal, f, byte, 0.5);
    petals[i] = { x, y, angle, rx: len / 2, ry: wid / 2, color };
  }

  // ---- static layer: background, star dust, ring and ticks (drawn once) ----
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const layer = document.createElement("canvas");
  layer.width = Math.round(size * dpr);
  layer.height = Math.round(size * dpr);
  const lc = layer.getContext("2d")!;
  lc.scale(dpr, dpr);

  const edge = (l: number, a = 1) => (hasBloom ? paletteHsl(pal, 0.5, l, a) : `hsla(250, 10%, ${l}%, ${a})`);

  const bg = lc.createRadialGradient(cx, cy, 0, cx, cy, half * 1.45);
  bg.addColorStop(0, hasBloom ? paletteHsl(pal, 0.2, 12) : "hsl(250, 12%, 8%)");
  bg.addColorStop(0.55, hasBloom ? paletteHsl(pal, 0.8, 5) : "hsl(250, 10%, 5%)");
  bg.addColorStop(1, "#06050a");
  lc.fillStyle = bg;
  lc.fillRect(0, 0, size, size);

  const rand = mulberry32((hashBytes[4] << 24) | (hashBytes[5] << 16) | (hashBytes[6] << 8) | hashBytes[7]);
  const stars = Math.round(90 + (size / 600) * 90);
  for (let s = 0; s < stars; s++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 0.3 + rand() * 0.9 * Math.max(size / 600, 0.6);
    lc.fillStyle = edge(86, 0.08 + rand() * 0.3);
    lc.beginPath();
    lc.arc(x, y, rad, 0, Math.PI * 2);
    lc.fill();
  }

  const ringR = half * RING;
  lc.strokeStyle = edge(76, hasBloom ? 0.16 : 0.08);
  lc.lineWidth = Math.max(0.75, size / 900);
  lc.beginPath();
  lc.arc(cx, cy, ringR, 0, Math.PI * 2);
  lc.stroke();
  for (let m = 0; m < 32; m++) {
    const a = (m / 32) * Math.PI * 2 - Math.PI / 2;
    const tick = size * (0.006 + (hashBytes[m] / 255) * 0.03);
    lc.beginPath();
    lc.moveTo(cx + ringR * Math.cos(a), cy + ringR * Math.sin(a));
    lc.lineTo(cx + (ringR + tick) * Math.cos(a), cy + (ringR + tick) * Math.sin(a));
    lc.stroke();
  }

  // ---- soft back petals: 5..11 of them, from the first PQ bytes, pre-blurred once ----
  const back = document.createElement("canvas");
  back.width = layer.width;
  back.height = layer.height;
  if (hasBloom) {
    const bc = back.getContext("2d")!;
    bc.scale(dpr, dpr);
    if ("filter" in bc) bc.filter = `blur(${Math.max(2, size * 0.014)}px)`;
    bc.globalCompositeOperation = "lighter";
    const count = 5 + (pq[0] % 7);
    const offset = (pq[1] / 255) * Math.PI * 2;
    for (let m = 0; m < count; m++) {
      const angle = offset + (m / count) * Math.PI * 2;
      const L = R * (1.04 + (pq[2 + m] / 255) * 0.14);
      const W = L * 0.34;
      bc.save();
      bc.translate(cx, cy);
      bc.rotate(angle);
      // Teardrop with a rounded tip: both curves meet the tip with a vertical tangent.
      const g = bc.createRadialGradient(L * 0.62, 0, 0, L * 0.62, 0, L * 0.62);
      g.addColorStop(0, paletteHsl(pal, 0.85, 62, 0.11));
      g.addColorStop(0.7, paletteHsl(pal, 0.7, 55, 0.05));
      g.addColorStop(1, paletteHsl(pal, 0.6, 50, 0));
      bc.fillStyle = g;
      bc.beginPath();
      bc.moveTo(0, 0);
      bc.bezierCurveTo(L * 0.28, -W, L, -W * 0.8, L, 0);
      bc.bezierCurveTo(L, W * 0.8, L * 0.28, W, 0, 0);
      bc.fill();
      bc.restore();
    }
  }

  const coreRadius = k * Math.sqrt(classical.length + 0.5);

  function draw(ctx: CanvasRenderingContext2D, progress: number) {
    const p = easeOutCubic(progress);
    const early = Math.min(1, p * 3);
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(layer, 0, 0, size, size);

    ctx.globalCompositeOperation = "lighter";

    if (hasBloom) {
      const s = 0.6 + 0.4 * p;
      ctx.globalAlpha = p;
      ctx.drawImage(back, cx - (size * s) / 2, cy - (size * s) / 2, size * s, size * s);
      ctx.globalAlpha = 1;
    }

    // Soft warm glow behind the gold core.
    const glowR = coreRadius * (hasBloom ? 2.5 : 2.2);
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    glow.addColorStop(0, `rgba(255, 190, 60, ${(hasBloom ? 0.42 : 0.22) * early})`);
    glow.addColorStop(0.35, `rgba(255, 180, 60, ${(hasBloom ? 0.22 : 0.08) * early})`);
    glow.addColorStop(1, "rgba(255, 170, 60, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Petals appear in spiral order; the newest ones grow in over a short window.
    const shown = p * (n + 40);
    for (let i = 0; i < n; i++) {
      const grow = Math.min(1, (shown - i) / 40);
      if (grow <= 0) break;
      const pt = petals[i];
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, pt.rx * grow, pt.ry * grow, pt.angle, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (!hasBloom && caption) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 1.5) * 0.7;
      ctx.fillStyle = "#c9c3b4";
      ctx.font = `${Math.max(9, size * 0.026)}px "Inter Variable", system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("classical signature only · nothing here is quantum-safe", cx, cy + coreRadius * 3.6 + size * 0.03);
      ctx.restore();
    }
  }

  return { size, hasBloom, palette: pal, draw };
}
