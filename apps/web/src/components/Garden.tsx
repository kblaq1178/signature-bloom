import { useEffect, useRef, useState } from "react";

import { FEATURED_ADDRESS, REST_URL } from "../lib/config.js";
import { fmtInt } from "../lib/format.js";
import { fetchTxs, isAddress, senderQuery, type BloomTx } from "../lib/tx.js";
import { BloomCanvas } from "./BloomCanvas.js";

/** Shareable link to an address's garden. */
export const gardenPath = (address: string) => `/address/${address}`;

/** The address in /address/<qor1…>, if this page is one. */
function addressFromPath(): string | null {
  const m = window.location.pathname.match(/^\/address\/([0-9a-z]+)\/?$/);
  return m && isAddress(m[1]) ? m[1] : null;
}

/** MsgRegisterPQCKey / MsgRegisterPQCKeyV2: signed classically by design, since it registers the PQ key. */
function isKeyRegistration(tx: BloomTx): boolean {
  return /^MsgRegisterPQCKey/i.test(tx.msgType);
}

function GardenGrid({ txs }: { txs: BloomTx[] }): JSX.Element {
  return (
    <ul className="garden">
      {txs.map((tx, i) => (
        <li key={tx.hash} className="garden__item" style={{ animationDelay: `${Math.min(i, 11) * 45}ms` }}>
          <a href={`/tx/${tx.hash}`} className="garden__card" aria-label={`Open bloom of block ${tx.height}`}>
            <BloomCanvas input={tx} label={`Bloom of tx ${tx.hash.slice(0, 8)}`} caption={false} />
            <span className="garden__meta mono">
              <span>#{fmtInt(tx.height)}</span>
              {tx.pq ? (
                <span className="garden__pq">{tx.verified ? "✓ PQ" : "PQ"}</span>
              ) : isKeyRegistration(tx) ? (
                <span
                  className="garden__key"
                  title="the last classical-only transaction, where this account registered its post-quantum key"
                >
                  key registered 🔑
                </span>
              ) : (
                <span>seed</span>
              )}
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
  const fromPath = addressFromPath();
  const initial = fromPath ?? new URLSearchParams(window.location.search).get("address") ?? "";
  const [input, setInput] = useState(initial);
  const [address, setAddress] = useState(isAddress(initial) ? initial : "");
  const [txs, setTxs] = useState<BloomTx[] | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  // /address/<qor1…> is a shareable garden link: jump to it once its blooms are in.
  const jumped = useRef(false);
  useEffect(() => {
    if (!fromPath || jumped.current || (state !== "error" && txs === null)) return;
    jumped.current = true;
    // Effects run after layout, so the section is in place; no animation frame needed
    // (frames don't run in background tabs).
    // "instant" overrides the stylesheet's smooth scrolling, which stalls in background tabs.
    document.getElementById("my-garden")?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [fromPath, txs, state]);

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

  function show(a: string): void {
    if (!isAddress(a)) return;
    setInput(a);
    setAddress(a);
    // Keep the URL shareable: /address/<qor1…> (tx pages keep their own path).
    if (!window.location.pathname.startsWith("/tx/")) {
      window.history.replaceState(null, "", gardenPath(a));
    }
  }

  function submit(e: React.FormEvent): void {
    e.preventDefault();
    show(input.trim());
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
      {!address && (
        <div className="empty">
          <div className="empty__seeds" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div>
            <p className="empty__title">Nothing planted here yet</p>
            <p className="muted small">
              Connect QoreX in “Plant a bloom” and your garden appears here, or paste any <span className="mono">qor1…</span>{" "}
              address above.
            </p>
          </div>
          {isAddress(FEATURED_ADDRESS) && (
            <button className="btn btn--ghost" onClick={() => show(FEATURED_ADDRESS)}>
              See an example garden
            </button>
          )}
        </div>
      )}
      {state === "loading" && <Skeleton count={6} />}
      {state === "error" && <p className="error">Couldn't load that address's transactions. Try again in a moment.</p>}
      {txs && txs.length === 0 && (
        <div className="empty">
          <div>
            <p className="empty__title">No transactions sent from this address yet</p>
            <p className="muted small">
              Its garden starts with the first transaction it signs.{" "}
              <a href="/">Plant a bloom</a> to grow the first flower.
            </p>
          </div>
        </div>
      )}
      {txs && txs.length > 0 && <GardenGrid txs={txs} />}
    </section>
  );
}
