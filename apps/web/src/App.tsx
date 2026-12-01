import { useCallback, useEffect, useMemo, useState } from "react";

import { createClient, fromBase, type QoreChainClient } from "@qorechain/sdk";

import { REST_URL } from "./lib/config.js";
import {
  CHAIN_ID,
  connectQorex,
  explainWalletError,
  FAUCET_URL,
  getQorex,
  hasPqcKey,
  MAX_NOTE_BYTES,
  noteBytes,
  plantBloom,
  WalletError,
} from "./lib/qorex.js";
import { isTxHash } from "./lib/tx.js";

type Status =
  | { kind: "idle" }
  | { kind: "busy"; text: string }
  | { kind: "error"; error: WalletError };

interface Account {
  address: string;
  /** Spendable uqor, or null if the balance couldn't be read. */
  uqor: bigint | null;
  /** Whether the chain has this account's ML-DSA-87 key; null if unknown. */
  pqKey: boolean | null;
}

function short(s: string): string {
  return s.length > 20 ? `${s.slice(0, 10)}…${s.slice(-6)}` : s;
}

export function App(): JSX.Element {
  // One SDK client for the app's lifetime (from the create-qorechain-dapp starter).
  const client: QoreChainClient = useMemo(
    () => createClient({ network: "testnet", endpoints: { rest: REST_URL } }),
    [],
  );

  const [hasWallet, setHasWallet] = useState(() => getQorex() !== null);
  const [account, setAccount] = useState<Account | null>(null);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [hash, setHash] = useState("");

  // Extensions can inject after first paint; keep looking for a few seconds.
  useEffect(() => {
    if (hasWallet) return;
    let tries = 0;
    const t = window.setInterval(() => {
      tries += 1;
      if (getQorex() !== null) setHasWallet(true);
      if (getQorex() !== null || tries >= 10) window.clearInterval(t);
    }, 500);
    return () => window.clearInterval(t);
  }, [hasWallet]);

  const loadAccount = useCallback(
    async (address: string) => {
      const [balances, pqKey] = await Promise.all([
        client.rest.getAllBalances(address).catch(() => null),
        hasPqcKey(REST_URL, address),
      ]);
      const uqor = balances
        ? BigInt((balances.balances as { denom: string; amount: string }[]).find((b) => b.denom === "uqor")?.amount ?? "0")
        : null;
      setAccount({ address, uqor, pqKey });
    },
    [client],
  );

  // QoreX fires this when the account, wallet or network changes.
  useEffect(() => {
    const onChange = () => {
      setAccount(null);
      setStatus({ kind: "idle" });
    };
    window.addEventListener("qorex_keystorechange", onChange);
    return () => window.removeEventListener("qorex_keystorechange", onChange);
  }, []);

  async function connect(): Promise<void> {
    setStatus({ kind: "busy", text: "Waiting for QoreX…" });
    try {
      const address = await connectQorex();
      await loadAccount(address);
      setStatus({ kind: "idle" });
    } catch (err) {
      setStatus({ kind: "error", error: explainWalletError(err) });
    }
  }

  async function plant(): Promise<void> {
    if (!account) return;
    setStatus({ kind: "busy", text: "Approve the transaction in QoreX…" });
    try {
      const txHash = await plantBloom(account.address, note.trim());
      setStatus({ kind: "busy", text: "Planted. Opening your bloom…" });
      window.location.assign(`/tx/${txHash}`);
    } catch (err) {
      setStatus({ kind: "error", error: explainWalletError(err) });
    }
  }

  function openHash(e: React.FormEvent): void {
    e.preventDefault();
    if (isTxHash(hash)) window.location.assign(`/tx/${hash.trim().toUpperCase()}`);
  }

  const bytes = noteBytes(note.trim());
  const busy = status.kind === "busy";
  const lowFunds = account?.uqor !== null && account?.uqor !== undefined && account.uqor < 50_000n;

  return (
    <main className="page">
      <header className="topbar">
        <a href="/" className="brand">
          Signature Bloom
        </a>
        <span className="muted small">
          {client.network.chainId ?? CHAIN_ID} testnet
        </span>
      </header>

      <section className="hero">
        <h1>Every QoreChain transaction is signed twice.</h1>
        <p>
          Once with a 64-byte classical secp256k1 key, once with a 4,627-byte post-quantum ML-DSA-87 key. Signature
          Bloom draws both, one dot per byte: <span className="gold">the gold core</span> is what a quantum computer
          could break, <span className="violet">the bloom</span> is what it can't.
        </p>
      </section>

      <section className="card">
        <h2>Plant a bloom</h2>
        <p className="muted">
          Send yourself 1 uqor with a short note. QoreX signs it with both keys, and the note grows into your bloom.
        </p>

        {!account && (
          <>
            <button className="primary" onClick={connect} disabled={busy || !hasWallet}>
              Connect QoreX
            </button>
            {!hasWallet && (
              <p className="muted small">
                QoreX isn't installed in this browser. Install the QoreX extension, switch it to testnet (
                {CHAIN_ID}), and reload.
              </p>
            )}
          </>
        )}

        {account && (
          <>
            <dl className="facts">
              <dt>Account</dt>
              <dd title={account.address}>{short(account.address)}</dd>
              <dt>Balance</dt>
              <dd>{account.uqor === null ? "unknown" : `${fromBase(account.uqor.toString())} QOR`}</dd>
              <dt>Post-quantum key</dt>
              <dd>
                {account.pqKey === true && "registered"}
                {account.pqKey === false && <span className="warn">not registered</span>}
                {account.pqKey === null && "couldn't check"}
              </dd>
            </dl>

            {account.pqKey === false && (
              <p className="warn small">
                This account has no ML-DSA-87 key on chain yet, so it can't send hybrid-signed transactions. Register
                it once in QoreX (about 0.09 QOR), then plant.
              </p>
            )}
            {lowFunds && (
              <p className="warn small">
                You may not have enough testnet QOR for the fee.{" "}
                <a href={FAUCET_URL} target="_blank" rel="noreferrer">
                  Get some from the faucet
                </a>
                .
              </p>
            )}

            <label className="field">
              <span>Your note</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder="gm, post-quantum world"
                disabled={busy}
              />
              <span className={`small ${bytes > MAX_NOTE_BYTES ? "warn" : "muted"}`}>
                {bytes} / {MAX_NOTE_BYTES} bytes. The note goes on chain in the memo, in public, for good.
              </span>
            </label>

            <button
              className="primary"
              onClick={plant}
              disabled={busy || bytes === 0 || bytes > MAX_NOTE_BYTES || account.pqKey === false}
            >
              Plant bloom
            </button>
          </>
        )}

        {status.kind === "busy" && <p className="muted">{status.text}</p>}
        {status.kind === "error" && (
          <p role="alert" className="error">
            {status.error.message}
            {status.error.kind === "no-pq-key" && (
              <>
                {" "}
                Need testnet QOR?{" "}
                <a href={FAUCET_URL} target="_blank" rel="noreferrer">
                  Faucet
                </a>
                .
              </>
            )}
          </p>
        )}
      </section>

      <section className="card">
        <h2>Open any transaction</h2>
        <form onSubmit={openHash} className="row">
          <input
            value={hash}
            onChange={(e) => setHash(e.target.value)}
            placeholder="64-character tx hash"
            aria-label="Transaction hash"
            spellCheck={false}
          />
          <button type="submit" disabled={!isTxHash(hash)}>
            Open bloom
          </button>
        </form>
      </section>
    </main>
  );
}
