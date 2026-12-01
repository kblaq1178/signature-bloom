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

export interface Palette {
  baseHue: number;
  sweep: number;
  sat: number;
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

/** Palette from the tx hash: base hue from the first two bytes, sweep and direction from the next. */
export function paletteFor(hash: string): Palette {
  const h = hexToBytes(hash);
  const dir = h[3] & 1 ? 1 : -1;
  return {
    baseHue: (((h[0] << 8) | h[1]) / 65535) * 360,
    sweep: dir * (50 + (h[2] / 255) * 90),
    sat: 72 + (h[4] / 255) * 18,
  };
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

    let color: string;
    if (isCore) {
      color = `hsla(${38 + t * 14}, 95%, ${56 + t * 16}%, ${hasBloom ? 0.85 : 0.45})`;
    } else {
      const hi = (byte >> 4) - 7.5;
      const lo = (byte & 15) - 7.5;
      const hue = pal.baseHue + pal.sweep * f + (hi / 7.5) * 11;
      const light = 50 + (lo / 7.5) * 8 + f * 8;
      color = `hsla(${hue.toFixed(1)}, ${pal.sat.toFixed(0)}%, ${light.toFixed(1)}%, 0.5)`;
    }
    petals[i] = { x, y, angle, rx: len / 2, ry: wid / 2, color };
  }

  // ---- static layer: background, star dust, ring and ticks (drawn once) ----
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const layer = document.createElement("canvas");
  layer.width = Math.round(size * dpr);
  layer.height = Math.round(size * dpr);
  const lc = layer.getContext("2d")!;
  lc.scale(dpr, dpr);

  const bg = lc.createRadialGradient(cx, cy, 0, cx, cy, half * 1.45);
  bg.addColorStop(0, `hsl(${pal.baseHue}, 42%, ${hasBloom ? 13 : 8}%)`);
  bg.addColorStop(0.55, `hsl(${pal.baseHue + pal.sweep * 0.5}, 38%, 6%)`);
  bg.addColorStop(1, "#06050a");
  lc.fillStyle = bg;
  lc.fillRect(0, 0, size, size);

  const rand = mulberry32((hashBytes[4] << 24) | (hashBytes[5] << 16) | (hashBytes[6] << 8) | hashBytes[7]);
  const stars = Math.round(90 + (size / 600) * 90);
  for (let s = 0; s < stars; s++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 0.3 + rand() * 0.9 * Math.max(size / 600, 0.6);
    lc.fillStyle = `hsla(${pal.baseHue + rand() * 60 - 30}, 60%, 85%, ${0.08 + rand() * 0.32})`;
    lc.beginPath();
    lc.arc(x, y, rad, 0, Math.PI * 2);
    lc.fill();
  }

  const ringR = half * RING;
  lc.strokeStyle = `hsla(${pal.baseHue}, 35%, 75%, ${hasBloom ? 0.16 : 0.08})`;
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

  // ---- big translucent back petals: 5..11 of them, from the first PQ bytes ----
  const backCount = hasBloom ? 5 + (pq[0] % 7) : 0;
  const backOffset = hasBloom ? (pq[1] / 255) * Math.PI * 2 : 0;
  const backPetals = Array.from({ length: backCount }, (_, m) => ({
    angle: backOffset + (m / backCount) * Math.PI * 2,
    len: R * (1.06 + (pq[2 + m] / 255) * 0.16),
    hue: pal.baseHue + pal.sweep * 0.6 + ((pq[2 + m] & 15) - 7.5) * 2,
  }));

  function drawBackPetal(ctx: CanvasRenderingContext2D, angle: number, len: number, hue: number, scale: number) {
    const L = len * scale;
    const W = L * 0.48;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(0, 0, L, 0);
    g.addColorStop(0, `hsla(${hue}, 70%, 55%, 0.0)`);
    g.addColorStop(0.5, `hsla(${hue}, 72%, 55%, 0.16)`);
    g.addColorStop(0.9, `hsla(${hue}, 72%, 62%, 0.2)`);
    g.addColorStop(1, `hsla(${hue}, 72%, 66%, 0.05)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(L * 0.3, -W, L * 0.85, -W * 0.7, L, 0);
    ctx.bezierCurveTo(L * 0.85, W * 0.7, L * 0.3, W, 0, 0);
    ctx.fill();
    ctx.restore();
  }

  const coreRadius = k * Math.sqrt(classical.length + 0.5);

  function draw(ctx: CanvasRenderingContext2D, progress: number) {
    const p = easeOutCubic(progress);
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(layer, 0, 0, size, size);

    ctx.globalCompositeOperation = "lighter";

    for (const b of backPetals) drawBackPetal(ctx, b.angle, b.len, b.hue, p);

    // Soft warm glow behind the gold core.
    const glowR = coreRadius * (hasBloom ? 1.9 : 2.2);
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    glow.addColorStop(0, `rgba(255, 196, 80, ${(hasBloom ? 0.38 : 0.2) * Math.min(1, p * 3)})`);
    glow.addColorStop(0.5, `rgba(255, 170, 60, ${(hasBloom ? 0.12 : 0.06) * Math.min(1, p * 3)})`);
    glow.addColorStop(1, "rgba(255, 196, 80, 0)");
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

/** Accent colour for UI chrome around a bloom (badges, glows). */
export function accentFor(hash: string): string {
  const p = paletteFor(hash);
  return `hsl(${p.baseHue + p.sweep * 0.5}, 70%, 65%)`;
}
