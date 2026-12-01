import { useEffect, useRef, useState } from "react";

import { createBloomScene, type BloomInput } from "../lib/bloom.js";

interface Props {
  input: BloomInput;
  /** Grow in on mount (~2.5 s). Off for thumbnails. Always off with prefers-reduced-motion. */
  animate?: boolean;
  label: string;
  caption?: boolean;
}

const GROW_MS = 2500;

/** A square bloom that fills its parent's width. */
export function BloomCanvas({ input, animate = false, label, caption = true }: Props): JSX.Element {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(0);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.floor(entry.contentRect.width);
      setSize((prev) => (Math.abs(prev - w) > 2 ? w : prev));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!c || size === 0) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(size * dpr);
    c.height = Math.round(size * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const scene = createBloomScene(input, size, { caption });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!animate || reduce) {
      scene.draw(ctx, 1);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const frame = (now: number) => {
      const t = (now - start) / GROW_MS;
      ctx.clearRect(0, 0, size, size);
      scene.draw(ctx, t);
      if (t < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // Redraw when the tx (hash) or size changes; byte arrays come with the hash.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input.hash, size, animate, caption]);

  return (
    <div ref={wrap} className="bloom-canvas">
      <canvas ref={canvas} role="img" aria-label={label} style={{ width: size || "100%", height: size || "auto" }} />
    </div>
  );
}
