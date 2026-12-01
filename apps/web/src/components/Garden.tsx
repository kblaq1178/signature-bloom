import { useEffect, useState } from "react";

import { REST_URL } from "../lib/config.js";
import { fmtInt } from "../lib/format.js";
import { fetchTxs, isAddress, senderQuery, type BloomTx } from "../lib/tx.js";
import { BloomCanvas } from "./BloomCanvas.js";

function GardenGrid({ txs }: { txs: BloomTx[] }): JSX.Element {
  return (
    <ul className="garden">
      {txs.map((tx, i) => (
        <li key={tx.hash} className="garden__item" style={{ animationDelay: `${Math.min(i, 11) * 45}ms` }}>
          <a href={`/tx/${tx.hash}`} className="garden__card" aria-label={`Open bloom of block ${tx.height}`}>
            <BloomCanvas input={tx} label={`Bloom of tx ${tx.hash.slice(0, 8)}`} caption={false} />
            <span className="garden__meta mono">
              <span>#{fmtInt(tx.height)}</span>
              {tx.pq ? <span className="garden__pq">{tx.verified ? "✓ PQ" : "PQ"}</span> : <span>seed</span>}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function Skeleton({ count = 12 }: { count?: number }): JSX.Element {
  return (
    <ul className="garden" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="garden__item">
          <div className="garden__card garden__card--empty" />
        </li>
      ))}
    </ul>
  );
}

interface LiveProps {
  txs: BloomTx[] | null;
  error: string | null;
  onRefresh: () => void;
}

export function LiveGarden({ txs, error, onRefresh }: LiveProps): JSX.Element {
  return (
    <section id="live-garden" className="section reveal">
      <div className="section__head">
        <h2 className="section__title">Live garden</h2>
        <p className="section__lede">
          The latest bank transfers on the testnet. Each one is a different flower, because each signature is different.
        </p>
        <button className="btn btn--ghost" onClick={onRefresh}>
          Refresh
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {!txs && !error && <Skeleton />}
      {txs && <GardenGrid txs={txs} />}
    </section>
  );
}

export function MyGarden({ connected }: { connected: string | null }): JSX.Element {
  const initial = new URLSearchParams(window.location.search).get("address") ?? "";
  const [input, setInput] = useState(initial);
  const [address, setAddress] = useState(isAddress(initial) ? initial : "");
  const [txs, setTxs] = useState<BloomTx[] | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  // Fill in the wallet's address when QoreX connects, unless one is already shown.
  useEffect(() => {
    if (connected && !address) {
      setInput(connected);
      setAddress(connected);
    }
  }, [connected, address]);

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    setState("loading");
    setTxs(null);
    fetchTxs(REST_URL, senderQuery(address), 12)
      .then((list) => {
        if (cancelled) return;
        setTxs(list);
        setState("idle");
      })
      .catch(() => !cancelled && setState("error"));
    return () => {
      cancelled = true;
    };
  }, [address]);

  function submit(e: React.FormEvent): void {
    e.preventDefault();
    const a = input.trim();
    if (!isAddress(a)) return;
    setAddress(a);
    const url = new URL(window.location.href);
    url.searchParams.set("address", a);
    window.history.replaceState(null, "", url);
  }

  return (
    <section id="my-garden" className="section reveal">
      <div className="section__head">
        <h2 className="section__title">My garden</h2>
        <p className="section__lede">
          Every transaction an address has sent, as a bed of flowers. Accounts that still sign classically only grow
          bare seeds.
        </p>
        <form className="inline-form" onSubmit={submit}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="qor1…"
            aria-label="QoreChain address"
            spellCheck={false}
            className="mono"
          />
          <button className="btn" type="submit" disabled={!isAddress(input)}>
            Show
          </button>
        </form>
      </div>
      {state === "loading" && <Skeleton count={6} />}
      {state === "error" && <p className="error">Couldn't load that address's transactions. Try again in a moment.</p>}
      {txs && txs.length === 0 && <p className="muted">No transactions sent from this address yet. Plant one above.</p>}
      {txs && txs.length > 0 && <GardenGrid txs={txs} />}
    </section>
  );
}
