import { useCallback, useEffect, useState } from "react";

import { fromBase, type QoreChainClient } from "@qorechain/sdk";

import { REST_URL } from "../lib/config.js";
import { short } from "../lib/format.js";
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
} from "../lib/qorex.js";

type Status = { kind: "idle" } | { kind: "busy"; text: string } | { kind: "error"; error: WalletError };

interface Account {
  address: string;
  uqor: bigint | null;
  pqKey: boolean | null;
}

/** Connect QoreX and plant a bloom: a 1 uqor self-send with the note as memo, hybrid-signed by QoreX. */
export function PlantBox({ client, onConnected }: { client: QoreChainClient; onConnected: (a: string | null) => void }): JSX.Element {
  const [hasWallet, setHasWallet] = useState(() => getQorex() !== null);
  const [account, setAccount] = useState<Account | null>(null);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });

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
      onConnected(address);
    },
    [client, onConnected],
  );

  // QoreX fires this when the account, wallet or network changes.
  useEffect(() => {
    const onChange = () => {
      setAccount(null);
      setStatus({ kind: "idle" });
      onConnected(null);
    };
    window.addEventListener("qorex_keystorechange", onChange);
    return () => window.removeEventListener("qorex_keystorechange", onChange);
  }, [onConnected]);

  async function connect(): Promise<void> {
    setStatus({ kind: "busy", text: "Waiting for QoreX…" });
    try {
      await loadAccount(await connectQorex());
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

  const bytes = noteBytes(note.trim());
  const busy = status.kind === "busy";
  const lowFunds = account?.uqor != null && account.uqor < 50_000n;

  return (
    <div className="panel">
      <div className="panel__head">
        <h2 className="panel__title">Plant a bloom</h2>
        <span className="muted small">1 uqor to yourself, with a note</span>
      </div>

      {!account && (
        <>
          <button className="btn btn--primary" onClick={connect} disabled={busy || !hasWallet}>
            Connect QoreX
          </button>
          {!hasWallet && (
            <p className="muted small">
              QoreX isn't installed in this browser. Install the QoreX extension, switch it to testnet ({CHAIN_ID}), and
              reload.
            </p>
          )}
        </>
      )}

      {account && (
        <>
          <dl className="kv kv--compact">
            <div>
              <dt>Account</dt>
              <dd className="mono" title={account.address}>
                {short(account.address)}
              </dd>
            </div>
            <div>
              <dt>Balance</dt>
              <dd>{account.uqor === null ? "unknown" : `${fromBase(account.uqor.toString())} QOR`}</dd>
            </div>
            <div>
              <dt>PQ key</dt>
              <dd>
                {account.pqKey === true && <span className="ok">registered</span>}
                {account.pqKey === false && <span className="warn">not registered</span>}
                {account.pqKey === null && "couldn't check"}
              </dd>
            </div>
          </dl>

          {account.pqKey === false && (
            <p className="warn small">
              This account has no ML-DSA-87 key on chain yet, so it can't send hybrid-signed transactions. Register it
              once in QoreX (about 0.09 QOR), then plant.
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
            <span className="sr-only">Your note</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="hello, post-quantum world"
              disabled={busy}
            />
            <span className={`small ${bytes > MAX_NOTE_BYTES ? "warn" : "muted"}`}>
              {bytes} / {MAX_NOTE_BYTES} bytes · the note goes on chain in public, for good
            </span>
          </label>

          <button
            className="btn btn--primary"
            onClick={plant}
            disabled={busy || bytes === 0 || bytes > MAX_NOTE_BYTES || account.pqKey === false}
          >
            Plant bloom
          </button>
        </>
      )}

      {status.kind === "busy" && <p className="muted small">{status.text}</p>}
      {status.kind === "error" && (
        <p role="alert" className="error small">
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
    </div>
  );
}
