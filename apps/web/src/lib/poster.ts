// Poster PNG (1080 x 1350) and the share-on-X link for one bloom.

import { createBloomScene } from "./bloom.js";
import { fmtInt, fmtLocalTime } from "./format.js";
import type { BloomTx } from "./tx.js";

const W = 1080;
const H = 1350;
const SERIF = '"Fraunces Variable", Georgia, serif';
const SANS = '"Inter Variable", system-ui, sans-serif';
const MONO = '"JetBrains Mono Variable", Consolas, monospace';

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) break;
    } else {
      line = next;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && words.join(" ") !== lines.join(" ")) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, "") + "…";
  }
  return lines;
}

export async function makePoster(tx: BloomTx): Promise<Blob> {
  await Promise.all([
    document.fonts.load(`italic 48px ${SERIF}`),
    document.fonts.load(`600 28px ${SANS}`),
    document.fonts.load(`20px ${MONO}`),
  ]).catch(() => undefined);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#07060b";
  ctx.fillRect(0, 0, W, H);

  // The bloom, fully grown, in a 960 px square.
  const size = 960;
  const scene = createBloomScene(tx, size);
  ctx.save();
  ctx.translate(60, 60);
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, 28);
  ctx.clip();
  scene.draw(ctx, 1);
  ctx.restore();

  let y = 60 + size + 70;
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = "#f2efe8";
  ctx.font = `italic 44px ${SERIF}`;
  const note = tx.memo.trim();
  const lines = note ? wrapLines(ctx, `“${note}”`, W - 120, 2) : ["Signature Bloom"];
  for (const l of lines) {
    ctx.fillText(l, 60, y);
    y += 54;
  }

  y += 10;
  ctx.font = `500 24px ${SANS}`;
  ctx.fillStyle = "#f5b93a";
  const gold = `${fmtInt(tx.classical.length)} B classical`;
  ctx.fillText(gold, 60, y);
  let x = 60 + ctx.measureText(gold).width;
  ctx.fillStyle = "#8a8496";
  ctx.fillText("  ·  ", x, y);
  x += ctx.measureText("  ·  ").width;
  ctx.fillStyle = "#b9a4ff";
  const violet = tx.pq ? `${fmtInt(tx.pq.length)} B post-quantum` : "no post-quantum signature";
  ctx.fillText(violet, x, y);
  x += ctx.measureText(violet).width;
  if (tx.verified) {
    ctx.fillStyle = "#8a8496";
    ctx.fillText("  ·  ", x, y);
    x += ctx.measureText("  ·  ").width;
    ctx.fillStyle = "#8ff0bf";
    ctx.fillText("✓ hybrid verified", x, y);
  }

  y += 40;
  ctx.font = `18px ${MONO}`;
  ctx.fillStyle = "#8a8496";
  ctx.fillText(`block ${fmtInt(tx.height)} · ${fmtLocalTime(tx.timestamp)} · qorechain-diana`, 60, y);
  y += 30;
  ctx.fillText(tx.hash, 60, y);

  ctx.font = `italic 22px ${SERIF}`;
  ctx.fillStyle = "#f5b93a";
  ctx.textAlign = "right";
  ctx.fillText("Signature Bloom", W - 60, H - 40);
  ctx.textAlign = "left";
  ctx.font = `18px ${SANS}`;
  ctx.fillStyle = "#6f6a7a";
  ctx.fillText("Gold: what a quantum computer could break. Bloom: what it can't.", 60, H - 40);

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

export function shareOnXUrl(tx: BloomTx): string {
  const text = tx.pq
    ? `My QoreChain transaction grew a flower: ${fmtInt(tx.classical.length)} classical bytes in the gold core, ${fmtInt(tx.pq.length)} post-quantum ML-DSA-87 bytes in the bloom. #BuildBeforeQDay`
    : `This QoreChain transaction is a bare seed: classical signature only. #BuildBeforeQDay`;
  const url = `${window.location.origin}/tx/${tx.hash}`;
  return `https://x.com/intent/post?${new URLSearchParams({ text, url })}`;
}
