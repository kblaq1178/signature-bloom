import { useEffect, useRef } from "react";

import { drawBloom } from "../lib/bloom.js";

interface Props {
  classical: Uint8Array;
  pq: Uint8Array | null;
  /** CSS pixel side of the square canvas. */
  size: number;
  label: string;
}

export function BloomCanvas({ classical, pq, size, label }: Props): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBloom(ctx, size / 2, size / 2, size, classical, pq);
  }, [classical, pq, size]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      style={{ width: size, height: size, display: "block", borderRadius: 12 }}
    />
  );
}
