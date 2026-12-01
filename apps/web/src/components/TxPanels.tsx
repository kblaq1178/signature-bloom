import { useState } from "react";

import { fmtInt, fmtLocalTime } from "../lib/format.js";
import { downloadPoster, shareOnXUrl } from "../lib/poster.js";
import { isTxHash, rawProofUrl, type BloomTx } from "../lib/tx.js";

/** Hash box plus "Surprise me": opens /tx/<hash>. */
export function OpenTx({ initial = "", recent }: { initial?: string; recent: BloomTx[] | null }): JSX.Element {
  const [hash, setHash] = useState(initial);

  function open(e: React.FormEvent): void {
    e.preventDefault();
    if (isTxHash(hash)) window.location.assign(`/tx/${hash.trim().toUpperCase()}`);
  }

  function surprise(): void {
    if (!recent?.length) return;
    const pool = recent.filter((t) => t.hash !== initial);
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? recent[0];
    window.location.assign(`/tx/${pick.hash}`);
  }

  return (
    <div className="open-tx">
      <form className="inline-form" onSubmit={open}>
        <input
          value={hash}
          onChange={(e) => setHash(e.target.value)}
          placeholder="Paste any tx hash"
          aria-label="Transaction hash"
          spellCheck={false}
          className="mono"
        />
        <button className="btn" type="submit" disabled={!isTxHash(hash)}>
          Bloom it
        </button>
      </form>
      <button className="btn btn--ghost btn--block" onClick={surprise} disabled={!recent?.length}>
        ✿ Surprise me with a recent one
      </button>
    </div>
  );
}

function ByteBar({ label, bytes, max, kind }: { label: string; bytes: number; max: number; kind: "gold" | "violet" }) {
  return (
    <div className="bytebar">
      <span className="eyebrow">{label}</span>
      <span className={`bytebar__num bytebar__num--${kind}`}>
        {fmtInt(bytes)} <small>bytes</small>
      </span>
      <span className="bytebar__track">
        <span className={`bytebar__fill bytebar__fill--${kind}`} style={{ width: `${Math.max(1, (bytes / max) * 100)}%` }} />
      </span>
    </div>
  );
}

/** Right-hand panel of /tx/<hash>. */
export function TxDetails({ tx }: { tx: BloomTx }): JSX.Element {
  const [posterState, setPosterState] = useState<"idle" | "busy" | "error">("idle");
  const pqLen = tx.pq?.length ?? 0;
  const max = Math.max(pqLen, tx.classical.length, 1);
  const ratio = tx.classical.length ? Math.round(pqLen / tx.classical.length) : 0;

  async function poster(): Promise<void> {
    setPosterState("busy");
    try {
      await downloadPoster(tx);
      setPosterState("idle");
    } catch {
      setPosterState("error");
    }
  }

  return (
    <div className="tx-details">
      <div className="bytebars">
        <ByteBar label="Classical · secp256k1" bytes={tx.classical.length} max={max} kind="gold" />
        {tx.pq ? (
          <ByteBar label="Post-quantum · ML-DSA-87" bytes={pqLen} max={max} kind="violet" />
        ) : (
          <p className="muted small">No post-quantum signature: this transaction is only a seed.</p>
        )}
        {tx.pq && ratio > 1 && (
          <p className="serif-note">
            The post-quantum signature is {ratio}× the size of the classical one. Size isn't strength: the gold is what
            a quantum computer could forge, the violet is what it can't.
          </p>
        )}
      </div>

      <dl className="kv">
        <div>
          <dt>Verification</dt>
          <dd>
            {tx.verified ? (
              <span className="badge badge--ok" title="tx_response has a pqc_hybrid_verify event with status=verified">
                ✓ hybrid verified
              </span>
            ) : (
              <span className="badge">
                not verified{tx.hybridStatus ? ` · ${tx.hybridStatus}` : ""}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>Block</dt>
          <dd>{fmtInt(tx.height)}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{fmtLocalTime(tx.timestamp)}</dd>
        </div>
        <div>
          <dt>Type</dt>
          <dd>{tx.msgType || "unknown"}</dd>
        </div>
        {tx.memo && (
          <div className="kv__wide">
            <dt>Note</dt>
            <dd className="serif-note">“{tx.memo}”</dd>
          </div>
        )}
        <div className="kv__wide">
          <dt>Signer</dt>
          <dd className="mono break">
            {tx.sender ? <a href={`/?address=${tx.sender}#my-garden`}>{tx.sender}</a> : "unknown"}
          </dd>
        </div>
        <div className="kv__wide">
          <dt>Hash</dt>
          <dd className="mono break">{tx.hash}</dd>
        </div>
      </dl>

      <div className="actions">
        <button className="btn btn--primary" onClick={poster} disabled={posterState === "busy"}>
          {posterState === "busy" ? "Rendering…" : "Download poster"}
        </button>
        <a className="btn" href={shareOnXUrl(tx)} target="_blank" rel="noreferrer">
          Share on X
        </a>
        <a className="btn" href={rawProofUrl(tx.hash)} target="_blank" rel="noreferrer">
          Raw proof ↗
        </a>
      </div>
      {posterState === "error" && <p className="error small">Couldn't render the poster in this browser.</p>}
    </div>
  );
}
