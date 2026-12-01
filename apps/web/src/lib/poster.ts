// Poster PNG (2048 x 2560, 4:5) and the share-on-X link for one bloom.

import { createBloomScene } from "./bloom.js";
import { SITE_URL } from "./config.js";
import { fmtInt } from "./format.js";
import type { BloomTx } from "./tx.js";

export const POSTER_W = 2048;
export const POSTER_H = 2560;
const SERIF = '"Fraunces Variable", Georgia, serif';
const SANS = '"Inter Variable", system-ui, sans-serif';
const MONO = '"JetBrains Mono Variable", Consolas, monospace';

const GOLD = "#f5b93a";
const VIOLET = "#b9a4ff";
const OK = "#8ff0bf";
const TEXT = "#f2efe8";
const MUTED = "#8a8496";

export const shortHash = (h: string) => `${h.slice(0, 8)}…${h.slice(-8)}`;

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  let used = 0;
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) break;
    } else {
      line = next;
    }
    used++;
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (used < words.length || (lines.length === maxLines && line && !lines.includes(line))) {
    lines[lines.length - 1] = lines[lines.length - 1].replace(/\s*\S*$/, "") + "…";
  }
  return lines;
}

/** Draw coloured text runs on one baseline; returns the x after the last run. */
function runs(ctx: CanvasRenderingContext2D, x: number, y: number, parts: [string, string][]): number {
  for (const [text, color] of parts) {
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    x += ctx.measureText(text).width;
  }
  return x;
}

export async function makePoster(tx: BloomTx): Promise<Blob> {
  await Promise.all([
    document.fonts.load(`italic 80px ${SERIF}`),
    document.fonts.load(`500 44px ${SANS}`),
    document.fonts.load(`34px ${MONO}`),
  ]).catch(() => undefined);

  const canvas = document.createElement("canvas");
  canvas.width = POSTER_W;
  canvas.height = POSTER_H;
  const ctx = canvas.getContext("2d")!;

  // Background with faint violet and gold glows, like the site.
  ctx.fillStyle = "#07060b";
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);
  const glow = (x: number, y: number, r: number, c: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, POSTER_W, POSTER_H);
  };
  glow(POSTER_W * 0.2, POSTER_H * 0.05, 1400, "rgba(124, 108, 240, 0.16)");
  glow(POSTER_W * 0.9, POSTER_H * 0.95, 1100, "rgba(245, 185, 58, 0.06)");

  // The bloom, fully grown. Drawn at 1x (the scene itself is resolution-aware).
  const M = 128;
  const size = POSTER_W - M * 2; // 1792
  const scene = createBloomScene(tx, size);
  ctx.save();
  ctx.translate(M, M);
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, 48);
  ctx.clip();
  scene.draw(ctx, 1);
  ctx.restore();
  ctx.strokeStyle = "rgba(185, 164, 255, 0.14)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(M, M, size, size, 48);
  ctx.stroke();

  // ---- caption ----
  const right = POSTER_W - M;
  let y = M + size + 128;
  ctx.textBaseline = "alphabetic";

  // Title + verified badge on one row.
  ctx.font = `italic 600 60px ${SERIF}`;
  ctx.fillStyle = GOLD;
  ctx.fillText("Signature Bloom", M, y);
  ctx.font = `600 36px ${SANS}`;
  const badge = tx.verified ? "✓ hybrid verified" : tx.pq ? "not hybrid-verified" : "classical only";
  const bw = ctx.measureText(badge).width + 64;
  const bh = 64;
  ctx.fillStyle = tx.verified ? "rgba(80, 200, 140, 0.12)" : "rgba(255,255,255,0.04)";
  ctx.strokeStyle = tx.verified ? "rgba(143, 240, 191, 0.55)" : "rgba(255,255,255,0.18)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(right - bw, y - 46, bw, bh, bh / 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = tx.verified ? OK : MUTED;
  ctx.textAlign = "center";
  ctx.fillText(badge, right - bw / 2, y);
  ctx.textAlign = "left";

  // Note.
  const note = tx.memo.trim();
  if (note) {
    y += 120;
    ctx.font = `italic 400 76px ${SERIF}`;
    ctx.fillStyle = TEXT;
    for (const l of wrapLines(ctx, `“${note}”`, size, 2)) {
      ctx.fillText(l, M, y);
      y += 92;
    }
    y -= 92;
  }

  // Byte counts.
  y += 104;
  ctx.font = `500 44px ${SANS}`;
  runs(ctx, M, y, [
    [`${fmtInt(tx.classical.length)} B classical`, GOLD],
    ["  ·  ", MUTED],
    [tx.pq ? `${fmtInt(tx.pq.length)} B post-quantum (ML-DSA-87)` : "no post-quantum signature", VIOLET],
  ]);

  // Block and short hash.
  y += 72;
  ctx.font = `34px ${MONO}`;
  ctx.fillStyle = MUTED;
  ctx.fillText(`block ${fmtInt(tx.height)}  ·  ${shortHash(tx.hash)}  ·  qorechain-diana testnet`, M, y);

  // Footer: the honest framing.
  ctx.font = `32px ${SANS}`;
  ctx.fillStyle = "#77718a";
  ctx.fillText("Gold: what a quantum computer could break. Bloom: what it can't.", M, POSTER_H - 96);
  ctx.textAlign = "right";
  ctx.fillText("#BuildBeforeQDay", right, POSTER_H - 96);
  ctx.textAlign = "left";

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't render the poster."))), "image/png"),
  );
}

export async function downloadPoster(tx: BloomTx): Promise<void> {
  const blob = await makePoster(tx);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `signature-bloom-${tx.hash.slice(0, 10).toLowerCase()}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Prefilled post. X counts any URL as 23 characters; the text stays well under 280. */
export function shareOnXText(tx: BloomTx): string {
  const body = tx.pq
    ? `This QoreChain transaction grew a flower 🌸 A ${fmtInt(tx.classical.length)}-byte gold core (secp256k1: what a quantum computer could break) inside a ${fmtInt(tx.pq.length)}-byte ML-DSA-87 bloom (what it can't).${tx.verified ? " Hybrid-verified on chain." : ""}`
    : `This QoreChain transaction is a bare seed: a ${fmtInt(tx.classical.length)}-byte classical signature and nothing quantum-safe.`;
  const tag = " #BuildBeforeQDay";
  const note = tx.memo.trim();
  // Lead with the note when it fits: 280 - 23 (URL) - 1 (space) = 256 characters of text.
  const withNote = note ? `“${note}” — ${body}${tag}` : "";
  return withNote && [...withNote].length <= 256 ? withNote : `${body}${tag}`;
}

export function shareOnXUrl(tx: BloomTx): string {
  const url = `${SITE_URL}/tx/${tx.hash}`;
  return `https://x.com/intent/post?${new URLSearchParams({ text: shareOnXText(tx), url })}`;
}
