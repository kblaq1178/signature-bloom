// Draw a transaction's two signatures as one golden-angle spiral (phyllotaxis):
// one dot per byte, classical bytes first so they form the gold core, then the
// ML-DSA-87 bytes spiralling outward as the bloom.
//
// The picture is fully determined by the signature bytes: same tx, same bloom.

export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // ~137.508 degrees

export interface BloomOptions {
  /** Fill the background; pass null to leave it transparent. */
  background?: string | null;
  /** Fraction of the half-size the spiral may use. */
  fill?: number;
}

/**
 * Draw on a 2D context in CSS pixels; the caller handles devicePixelRatio.
 * `cx`, `cy` is the centre and `size` the square side the bloom fits in.
 */
export function drawBloom(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  classical: Uint8Array,
  pq: Uint8Array | null,
  opts: BloomOptions = {},
): void {
  const { background = "#0a0c11", fill = 0.94 } = opts;
  const pqBytes = pq ?? new Uint8Array();
  const n = classical.length + pqBytes.length;

  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
  }
  if (n === 0) return;

  // r = k * sqrt(i) keeps the dot density even; k makes the last dot land at the edge.
  const radius = (size / 2) * fill;
  const k = radius / Math.sqrt(n);

  const point = (i: number, byte: number) => {
    // Each byte nudges its dot slightly in or out (at most a quarter of the dot
    // spacing), so no two blooms match but the spiral arms stay visible.
    const angle = i * GOLDEN_ANGLE;
    const r = k * (Math.sqrt(i + 0.5) + ((byte - 127.5) / 127.5) * 0.25);
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
  };

  // The bloom: ML-DSA-87 bytes, teal (low byte values) to violet (high).
  for (let j = 0; j < pqBytes.length; j++) {
    const byte = pqBytes[j];
    const { x, y } = point(classical.length + j, byte);
    const t = byte / 255;
    ctx.fillStyle = `hsla(${172 + t * 120}, ${62 + t * 18}%, ${50 + t * 18}%, 0.88)`;
    ctx.beginPath();
    ctx.arc(x, y, k * (0.2 + 0.28 * t), 0, Math.PI * 2);
    ctx.fill();
  }

  // The gold core: secp256k1 bytes, drawn last and with a glow so it reads on top.
  ctx.save();
  ctx.shadowColor = "rgba(255, 196, 70, 0.75)";
  ctx.shadowBlur = k * 1.2;
  for (let i = 0; i < classical.length; i++) {
    const byte = classical[i];
    const { x, y } = point(i, byte);
    const t = byte / 255;
    ctx.fillStyle = `hsl(${38 + t * 12}, 92%, ${52 + t * 18}%)`;
    ctx.beginPath();
    ctx.arc(x, y, k * (0.22 + 0.3 * t), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
