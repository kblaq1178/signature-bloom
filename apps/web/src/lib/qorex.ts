// QoreX native lane (window.qorex.native). QoreX is not a Keplr drop-in: it never
// sets window.keplr, so we detect window.qorex. The page never sees the ML-DSA
// key; QoreX adds the post-quantum layer itself when it signs.
// Docs: https://docs.qorechain.io/qorex/dapp-integration

import { MSG_SEND_TYPE_URL, qorechainRegistry } from "@qorechain/sdk";

export const CHAIN_ID = "qorechain-diana";
export const FAUCET_URL = "https://dashboard.qorechain.io/faucet";
export const MAX_NOTE_BYTES = 256;
/** A hybrid bank send uses ~172k gas; leave headroom. QoreX shows the fee before approval. */
const GAS_LIMIT = 300_000;

interface QorexKey {
  bech32Address: string;
  algo: string;
}
interface SignAndBroadcastResult {
  txHash: string;
  code: number;
  height?: number;
  shield?: "shielded" | "downgraded" | "pending" | "classical";
}
interface QorexNative {
  capabilities?: string[];
  enable(chainId: string): Promise<unknown>;
  getKey(chainId: string): Promise<QorexKey>;
  signAndBroadcast(req: {
    chainId: string;
    messages: { typeUrl: string; value: Uint8Array }[];
    memo?: string;
    gasLimit?: number;
  }): Promise<SignAndBroadcastResult>;
}
declare global {
  interface Window {
    qorex?: { native?: QorexNative };
  }
}

/** An error whose message is ready to show to the user. */
export class WalletError extends Error {
  constructor(
    message: string,
    readonly kind: "no-wallet" | "rejected" | "wrong-network" | "no-pq-key" | "failed",
  ) {
    super(message);
    this.name = "WalletError";
  }
}

export function getQorex(): QorexNative | null {
  return window.qorex?.native ?? null;
}

export function noteBytes(note: string): number {
  return new TextEncoder().encode(note).length;
}

/** Translate a QoreX / EIP-1193 style error into something a person can act on. */
export function explainWalletError(err: unknown): WalletError {
  if (err instanceof WalletError) return err;
  const e = (err ?? {}) as { code?: number; message?: string; reason?: string; data?: { reason?: string } };
  const message = e.message ?? String(err);
  const reason = e.reason ?? e.data?.reason ?? "";

  if (e.code === 4001) {
    return new WalletError("You cancelled the request in QoreX. Nothing was sent.", "rejected");
  }
  if (/does not match the active network/i.test(message) || e.code === 4902) {
    return new WalletError(
      `QoreX is on a different network. Switch it to testnet (${CHAIN_ID}): in the extension, tap the version number 7 times, then "Switch to testnet (diana)".`,
      "wrong-network",
    );
  }
  if (reason === "pqc-key-missing" || /pqc-key-missing|no PQC key|post-quantum key/i.test(message)) {
    return new WalletError(
      "This account hasn't registered its post-quantum key yet, so it can't send hybrid-signed transactions. " +
        "Register it once in QoreX (it costs about 0.09 QOR), then plant again.",
      "no-pq-key",
    );
  }
  if (e.code === 4100) {
    return new WalletError(`QoreX did not authorise this request: ${message}`, "failed");
  }
  return new WalletError(message.replace(/^QoreX:\s*/, "QoreX: "), "failed");
}

function noWallet(): WalletError {
  return new WalletError(
    "QoreX wasn't found in this browser. Install the QoreX extension, switch it to testnet, and reload this page.",
    "no-wallet",
  );
}

/** Ask QoreX for access and return the active testnet address. */
export async function connectQorex(): Promise<string> {
  const qorex = getQorex();
  if (!qorex) throw noWallet();
  try {
    await qorex.enable(CHAIN_ID);
    const key = await qorex.getKey(CHAIN_ID);
    return key.bech32Address;
  } catch (err) {
    throw explainWalletError(err);
  }
}

/** True if the chain has a registered ML-DSA-87 key for this address. Null if the check itself failed. */
export async function hasPqcKey(rest: string, address: string): Promise<boolean | null> {
  try {
    const res = await fetch(`${rest.replace(/\/$/, "")}/qorechain/pqc/v1/account/${address}`);
    if (!res.ok) return res.status === 404 ? false : null;
    const json = (await res.json()) as { found?: boolean };
    return json.found === true;
  } catch {
    return null;
  }
}

/**
 * Plant a bloom: send 1 uqor to yourself with the note as memo. QoreX signs it
 * twice (secp256k1 + ML-DSA-87) and broadcasts it. Returns the tx hash.
 */
export async function plantBloom(address: string, note: string): Promise<string> {
  const qorex = getQorex();
  if (!qorex) throw noWallet();
  if (noteBytes(note) > MAX_NOTE_BYTES) {
    throw new WalletError(`The note is too long: QoreX allows at most ${MAX_NOTE_BYTES} bytes.`, "failed");
  }

  const value = qorechainRegistry().encode({
    typeUrl: MSG_SEND_TYPE_URL,
    value: { fromAddress: address, toAddress: address, amount: [{ denom: "uqor", amount: "1" }] },
  });

  let res: SignAndBroadcastResult;
  try {
    res = await qorex.signAndBroadcast({
      chainId: CHAIN_ID,
      messages: [{ typeUrl: MSG_SEND_TYPE_URL, value }],
      memo: note,
      gasLimit: GAS_LIMIT,
    });
  } catch (err) {
    throw explainWalletError(err);
  }
  if (res.code !== 0) {
    throw new WalletError(
      `The chain rejected the transaction (code ${res.code}). Tx ${res.txHash}. Check that you have enough testnet QOR for the fee.`,
      "failed",
    );
  }
  return res.txHash.toUpperCase();
}
