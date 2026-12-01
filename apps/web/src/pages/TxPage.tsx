import { useEffect, useState } from "react";

import { BloomCanvas } from "../components/BloomCanvas.js";
import { REST_URL } from "../lib/config.js";
import { fetchTx, TxNotFoundError, type BloomTx } from "../lib/tx.js";

// A just-planted tx can take a few blocks to be indexed; keep asking for ~40 s.
const RETRY_MS = 2000;
const MAX_TRIES = 20;

type State =
  | { kind: "loading" }
  | { kind: "waiting"; tries: number }
  | { kind: "error"; message: string }
  | { kind: "ok"; tx: BloomTx };

const GOLD = "#f5b93a";
const BLOOM = "#7c8cf0";

function useCanvasSize(): number {
  const pick = () => Math.max(280, Math.min(560, window.innerWidth - 48));
  const [size, setSize] = useState(pick);
  useEffect(() => {
    const onResize = () => setSize(pick());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return size;
}

function short(s: string, head = 10, tail = 8): string {
  return s.length > head + tail + 1 ? `${s.slice(0, head)}…${s.slice(-tail)}` : s;
}

export function TxPage({ hash }: { hash: string }): JSX.Element {
  const [state, setState] = useState<State>({ kind: "loading" });
  const size = useCanvasSize();

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    setState({ kind: "loading" });

    const attempt = (tries: number) => {
      fetchTx(REST_URL, hash)
        .then((tx) => !cancelled && setState({ kind: "ok", tx }))
        .catch((err: unknown) => {
          if (cancelled) return;
          if (err instanceof TxNotFoundError && tries < MAX_TRIES) {
            setState({ kind: "waiting", tries });
            timer = window.setTimeout(() => attempt(tries + 1), RETRY_MS);
            return;
          }
          const message =
            err instanceof TxNotFoundError
              ? "This transaction isn't on qorechain-diana. Check the hash, or reload in a minute if you only just sent it."
              : err instanceof Error
                ? err.message
                : String(err);
          setState({ kind: "error", message });
        });
    };
    attempt(1);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [hash]);

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <a href="/" style={styles.brand}>
          Signature Bloom
        </a>
        <span style={styles.network}>qorechain-diana testnet</span>
      </header>

      {state.kind === "loading" && <p style={styles.muted}>Reading transaction…</p>}
      {state.kind === "waiting" && (
        <p style={styles.muted}>Waiting for the transaction to land in a block… ({state.tries * 2} s)</p>
      )}

      {state.kind === "error" && (
        <p role="alert" style={styles.error}>
          {state.message}
        </p>
      )}

      {state.kind === "ok" && (
        <article style={{ ...styles.card, maxWidth: size + 48 }}>
          <div style={styles.badgeRow}>
            {state.tx.verified ? (
              <span style={styles.badge} title="tx_response has a pqc_hybrid_verify event with status=verified">
                ✓ Hybrid signature verified on chain
              </span>
            ) : (
              <span style={styles.badgeOff}>
                Not hybrid-verified
                {state.tx.hybridStatus ? ` (status: ${state.tx.hybridStatus})` : " (no pqc_hybrid_verify event)"}
              </span>
            )}
          </div>

          <BloomCanvas
            classical={state.tx.classical}
            pq={state.tx.pq}
            size={size}
            label={`Bloom of transaction ${state.tx.hash}: ${state.tx.classical.length} classical bytes in gold at the centre, ${state.tx.pq?.length ?? 0} post-quantum bytes around it.`}
          />

          {state.tx.memo && <blockquote style={styles.memo}>{state.tx.memo}</blockquote>}

          <div style={styles.legend}>
            <p style={styles.legendRow}>
              <span style={{ ...styles.dot, background: GOLD }} />
              <span>
                <strong>Gold core: {state.tx.classical.length} bytes, secp256k1.</strong> The classical signature, the
                part a large enough quantum computer could break.
              </span>
            </p>
            <p style={styles.legendRow}>
              <span style={{ ...styles.dot, background: BLOOM }} />
              <span>
                {state.tx.pq ? (
                  <>
                    <strong>Bloom: {state.tx.pq.length} bytes, ML-DSA-87.</strong> The post-quantum signature, the part
                    it can't.
                  </>
                ) : (
                  <strong>This transaction carries no post-quantum signature, so there is no bloom.</strong>
                )}
              </span>
            </p>
            <p style={styles.fine}>
              One dot per signature byte on a golden-angle spiral; each byte's value sets its colour and size. The
              bloom is bigger because ML-DSA signatures are bigger, not because size means more security.
            </p>
          </div>

          <dl style={styles.meta}>
            <dt>Tx</dt>
            <dd title={state.tx.hash}>{short(state.tx.hash, 12, 12)}</dd>
            <dt>Signer</dt>
            <dd title={state.tx.sender ?? ""}>{state.tx.sender ? short(state.tx.sender, 10, 6) : "unknown"}</dd>
            <dt>Block</dt>
            <dd>{state.tx.height.toLocaleString()}</dd>
            <dt>Time</dt>
            <dd>{new Date(state.tx.timestamp).toUTCString()}</dd>
          </dl>
        </article>
      )}
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    margin: 0,
    padding: "1.25rem 1.5rem 3rem",
    background: "#05070b",
    color: "#e7e9ee",
    fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
    lineHeight: 1.5,
    boxSizing: "border-box",
  },
  header: { display: "flex", justifyContent: "space-between", alignItems: "baseline", maxWidth: 608, margin: "0 auto 1rem" },
  brand: { color: "#e7e9ee", textDecoration: "none", fontWeight: 650, fontSize: "1.1rem" },
  network: { color: "#8a90a0", fontSize: "0.8rem" },
  muted: { color: "#8a90a0", textAlign: "center" },
  error: { color: "#ff9b8f", textAlign: "center", maxWidth: 520, margin: "2rem auto" },
  card: { margin: "0 auto", display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem" },
  badgeRow: { minHeight: 32 },
  badge: {
    display: "inline-block",
    padding: "0.3rem 0.8rem",
    borderRadius: 999,
    background: "rgba(80, 200, 140, 0.14)",
    border: "1px solid rgba(80, 200, 140, 0.5)",
    color: "#8ff0bf",
    fontSize: "0.85rem",
    fontWeight: 600,
  },
  badgeOff: {
    display: "inline-block",
    padding: "0.3rem 0.8rem",
    borderRadius: 999,
    border: "1px solid #3a3f4c",
    color: "#a6abb8",
    fontSize: "0.85rem",
  },
  memo: {
    margin: 0,
    fontSize: "1.15rem",
    fontStyle: "italic",
    textAlign: "center",
    overflowWrap: "anywhere",
    maxWidth: "100%",
  },
  legend: { width: "100%", display: "flex", flexDirection: "column", gap: "0.4rem" },
  legendRow: { display: "flex", gap: "0.6rem", alignItems: "baseline", margin: 0, fontSize: "0.92rem" },
  dot: { flex: "0 0 auto", width: 10, height: 10, borderRadius: 999, transform: "translateY(1px)" },
  fine: { margin: "0.3rem 0 0", color: "#8a90a0", fontSize: "0.8rem" },
  meta: {
    width: "100%",
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    gap: "0.2rem 1rem",
    margin: 0,
    fontSize: "0.82rem",
    color: "#a6abb8",
    fontFamily: "ui-monospace, Consolas, monospace",
  },
};
