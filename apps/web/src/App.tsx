import { useCallback, useEffect, useMemo, useState } from "react";

import { createClient, type QoreChainClient } from "@qorechain/sdk";

import { BloomCanvas } from "./components/BloomCanvas.js";
import { Footer, Header, HowItWorks } from "./components/Chrome.js";
import { LiveGarden, MyGarden } from "./components/Garden.js";
import { PlantBox } from "./components/PlantBox.js";
import { OpenTx, TxDetails } from "./components/TxPanels.js";
import { FEATURED_ADDRESS, REST_URL } from "./lib/config.js";
import { fmtInt } from "./lib/format.js";
import {
  fetchTx,
  fetchTxs,
  isAddress,
  RECENT_SENDS_QUERY,
  senderQuery,
  TxNotFoundError,
  type BloomTx,
} from "./lib/tx.js";

// A just-planted tx can take a few blocks to be indexed; keep asking for ~40 s.
const RETRY_MS = 2000;
const MAX_TRIES = 20;

type TxState =
  | { kind: "loading" }
  | { kind: "waiting"; tries: number }
  | { kind: "error"; message: string }
  | { kind: "ok"; tx: BloomTx };

function useTx(hash: string | null): TxState | null {
  const [state, setState] = useState<TxState>({ kind: "loading" });

  useEffect(() => {
    if (!hash) return;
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

  return hash ? state : null;
}

/** /tx/<hash> shows one bloom; everything else is the home page. */
function routeHash(): string | null {
  const m = window.location.pathname.match(/^\/tx\/([0-9A-Fa-f]{64})\/?$/);
  return m ? m[1].toUpperCase() : null;
}

function BloomCard({ tx, placeholder }: { tx: BloomTx | null; placeholder: string }): JSX.Element {
  return (
    <div className="bloom-card">
      {tx ? (
        <BloomCanvas
          key={tx.hash}
          input={tx}
          animate
          label={`Bloom of transaction ${tx.hash}: ${tx.classical.length} classical bytes as gold petals in the centre, ${tx.pq?.length ?? 0} post-quantum bytes as the bloom.`}
        />
      ) : (
        <div className="bloom-card__placeholder">
          <span>{placeholder}</span>
        </div>
      )}
    </div>
  );
}

export function App(): JSX.Element {
  // One SDK client for the app's lifetime (from the create-qorechain-dapp starter).
  const client: QoreChainClient = useMemo(
    () => createClient({ network: "testnet", endpoints: { rest: REST_URL } }),
    [],
  );

  const hash = useMemo(routeHash, []);
  const txState = useTx(hash);

  const [recent, setRecent] = useState<BloomTx[] | null>(null);
  const [recentError, setRecentError] = useState<string | null>(null);
  const [connected, setConnected] = useState<string | null>(null);

  const loadRecent = useCallback(() => {
    setRecent(null);
    setRecentError(null);
    fetchTxs(REST_URL, RECENT_SENDS_QUERY, 12)
      .then(setRecent)
      .catch(() => setRecentError("Couldn't reach the testnet API. Try Refresh in a moment."));
  }, []);
  useEffect(loadRecent, [loadRecent]);

  // The featured address's newest bloom, if it has one (undefined = still looking).
  const [featuredOwn, setFeaturedOwn] = useState<BloomTx | null | undefined>(
    hash || !isAddress(FEATURED_ADDRESS) ? null : undefined,
  );
  useEffect(() => {
    if (featuredOwn !== undefined) return;
    fetchTxs(REST_URL, senderQuery(FEATURED_ADDRESS), 10)
      .then((list) => setFeaturedOwn(list.find((t) => t.pq && t.verified) ?? null))
      .catch(() => setFeaturedOwn(null));
  }, [featuredOwn]);

  // Fade sections in as they scroll into view. Content is never hidden by default:
  // only sections that start below the fold are marked pending, and any that come
  // within reach of the viewport are revealed, so nothing can stay invisible.
  useEffect(() => {
    const pending = new Set<Element>();
    document.querySelectorAll(".reveal").forEach((el) => {
      if (el.getBoundingClientRect().top > window.innerHeight) {
        el.classList.add("is-pending");
        pending.add(el);
      }
    });
    let raf = 0;
    const check = () => {
      raf = 0;
      pending.forEach((el) => {
        if (el.getBoundingClientRect().top < window.innerHeight * 0.95) {
          el.classList.remove("is-pending");
          pending.delete(el);
        }
      });
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    // Safety net: reveal everything after a few seconds whatever happens.
    const t = window.setTimeout(() => pending.forEach((el) => el.classList.remove("is-pending")), 4000);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.clearTimeout(t);
      cancelAnimationFrame(raf);
      document.querySelectorAll(".reveal.is-pending").forEach((el) => el.classList.remove("is-pending"));
    };
  }, []);

  // Wait for the featured-address lookup so the hero doesn't swap blooms mid-growth.
  const featured = featuredOwn === undefined ? null : (featuredOwn ?? recent?.find((t) => t.pq) ?? null);
  const heroTx = hash ? (txState?.kind === "ok" ? txState.tx : null) : featured;

  let placeholder = "Growing…";
  if (txState?.kind === "waiting") placeholder = `Waiting for the transaction to land in a block… (${txState.tries * 2} s)`;
  if (txState?.kind === "error") placeholder = "No bloom here";
  if (!hash && recentError) placeholder = "The testnet API didn't answer";

  return (
    <>
      <Header home={!hash} />
      <main className="shell">
        <section className="hero">
          <div className="hero__art">
            <BloomCard tx={heroTx} placeholder={placeholder} />
            {!hash && featured && (
              <a className="hero__caption mono" href={`/tx/${featured.hash}`}>
                {featured === featuredOwn ? "featured" : "live"} · block #{fmtInt(featured.height)} · open this bloom →
              </a>
            )}
          </div>

          <div className="hero__side">
            <h1 className="headline">
              Every <span className="nowrap">quantum-safe</span> transaction <em>grows a flower.</em>
            </h1>

            {!hash && (
              <>
                <p className="lede">
                  QoreChain signs each transaction twice: once with today's elliptic-curve key, once with{" "}
                  <strong>ML-DSA-87</strong>, the NIST post-quantum standard. Signature Bloom draws both, one petal per
                  byte. <span className="gold">The gold core</span> is what a quantum computer could break;{" "}
                  <span className="violet">the bloom</span> is what it can't.
                </p>
                <PlantBox client={client} onConnected={setConnected} />
                <OpenTx recent={recent} />
              </>
            )}

            {hash && (
              <>
                <OpenTx initial={hash} recent={recent} />
                {txState?.kind === "ok" && <TxDetails tx={txState.tx} />}
                {(txState?.kind === "loading" || txState?.kind === "waiting") && (
                  <p className="muted">{txState.kind === "waiting" ? placeholder : "Reading transaction…"}</p>
                )}
                {txState?.kind === "error" && (
                  <p role="alert" className="error">
                    {txState.message}
                  </p>
                )}
                <a href="/" className="small">
                  ← Plant your own bloom
                </a>
              </>
            )}
          </div>
        </section>

        <LiveGarden txs={recent} error={recentError} onRefresh={loadRecent} />
        <MyGarden connected={connected} />
        <HowItWorks />
      </main>
      <Footer />
    </>
  );
}
