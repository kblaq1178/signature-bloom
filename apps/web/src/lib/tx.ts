// Read a QoreChain transaction from the Cosmos REST API and pull out the two
// signatures it carries: the classical secp256k1 one (tx.signatures[0]) and the
// post-quantum ML-DSA-87 one (the PQCHybridSignature body extension).
//
// Works in the browser and in Node 22+ (both have fetch and atob).

export const PQC_HYBRID_TYPE_URL = "/qorechain.pqc.v1.PQCHybridSignature";

/** Expected sizes on qorechain-diana. Used only for display, never as a check. */
export const SECP256K1_SIG_BYTES = 64;
export const ML_DSA_87_SIG_BYTES = 4627;

export interface BloomTx {
  hash: string;
  height: number;
  /** tx_response.code; 0 means the tx was committed successfully. */
  code: number;
  timestamp: string;
  memo: string;
  /** Short type of the first message, e.g. "MsgSend". */
  msgType: string;
  /** Signer address from the pqc_hybrid_verify event, else the first message's sender. */
  sender: string | null;
  /** tx.signatures[0], the secp256k1 signature. */
  classical: Uint8Array;
  /** pqc_signature from the PQCHybridSignature extension, or null if the tx has none. */
  pq: Uint8Array | null;
  /** True only if tx_response has a pqc_hybrid_verify event with status=verified and code 0. */
  verified: boolean;
  /** Raw status attribute of pqc_hybrid_verify, if the event exists. */
  hybridStatus: string | null;
}

export class TxNotFoundError extends Error {
  constructor(hash: string) {
    super(`Transaction ${hash} was not found on this network.`);
    this.name = "TxNotFoundError";
  }
}

interface EventAttribute {
  key: string;
  value: string;
}
interface TxEvent {
  type: string;
  attributes: EventAttribute[];
}
interface Extension {
  "@type": string;
  pqc_signature?: string | null;
}
interface GetTxResponse {
  tx: {
    body: {
      messages: Array<Record<string, unknown>>;
      memo: string;
      extension_options?: Extension[];
    };
    signatures: string[];
  };
  tx_response: {
    txhash: string;
    height: string;
    code: number;
    timestamp: string;
    events: TxEvent[];
  };
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function isTxHash(s: string): boolean {
  return /^[0-9A-Fa-f]{64}$/.test(s.trim());
}

function attr(event: TxEvent | undefined, key: string): string | null {
  return event?.attributes.find((a) => a.key === key)?.value ?? null;
}

/** Turn a GetTx REST response into a BloomTx. Exported for tests and for list endpoints. */
export function parseTx(res: GetTxResponse): BloomTx {
  const { tx, tx_response: r } = res;

  const ext = tx.body.extension_options?.find((e) => e["@type"] === PQC_HYBRID_TYPE_URL);
  const pq = ext?.pqc_signature ? base64ToBytes(ext.pqc_signature) : null;

  const hybridEvent = r.events.find((e) => e.type === "pqc_hybrid_verify");
  const hybridStatus = attr(hybridEvent, "status");

  const firstMsg = tx.body.messages[0];
  const msgSender =
    typeof firstMsg?.from_address === "string"
      ? firstMsg.from_address
      : typeof firstMsg?.sender === "string"
        ? firstMsg.sender
        : null;

  return {
    hash: r.txhash,
    height: Number(r.height),
    code: r.code,
    timestamp: r.timestamp,
    memo: tx.body.memo ?? "",
    msgType: String(firstMsg?.["@type"] ?? "").split(".").pop() ?? "",
    sender: attr(hybridEvent, "address") ?? msgSender,
    classical: tx.signatures[0] ? base64ToBytes(tx.signatures[0]) : new Uint8Array(),
    pq,
    verified: r.code === 0 && hybridStatus === "verified",
    hybridStatus,
  };
}

export const PUBLIC_REST = "https://api-testnet.qore.host";

/** Public, shareable link to the raw GetTx JSON (the "raw proof"). */
export function rawProofUrl(hash: string): string {
  return `${PUBLIC_REST}/cosmos/tx/v1beta1/txs/${hash}`;
}

export function isAddress(s: string): boolean {
  return /^qor1[02-9ac-hj-np-z]{38,58}$/.test(s.trim());
}

/** Newest-first search, e.g. `message.action='/cosmos.bank.v1beta1.MsgSend'`. */
export async function fetchTxs(rest: string, query: string, limit = 12): Promise<BloomTx[]> {
  const params = new URLSearchParams({ query, order_by: "ORDER_BY_DESC", limit: String(limit), page: "1" });
  const res = await fetch(`${rest.replace(/\/$/, "")}/cosmos/tx/v1beta1/txs?${params}`);
  if (!res.ok) throw new Error(`REST API returned ${res.status} for the transaction search.`);
  const json = (await res.json()) as { txs?: GetTxResponse["tx"][]; tx_responses?: GetTxResponse["tx_response"][] };
  const txs = json.txs ?? [];
  const responses = json.tx_responses ?? [];
  return responses.map((r, i) => parseTx({ tx: txs[i], tx_response: r }));
}

export const RECENT_SENDS_QUERY = "message.action='/cosmos.bank.v1beta1.MsgSend'";
export const senderQuery = (address: string) => `message.sender='${address}'`;

/** Fetch one transaction by hash. `rest` is the REST base, e.g. https://api-testnet.qore.host or /lcd. */
export async function fetchTx(rest: string, hash: string): Promise<BloomTx> {
  const h = hash.trim().toUpperCase();
  if (!isTxHash(h)) throw new Error("A transaction hash is 64 hex characters.");

  const res = await fetch(`${rest.replace(/\/$/, "")}/cosmos/tx/v1beta1/txs/${h}`);
  if (res.status === 404 || res.status === 400) throw new TxNotFoundError(h);
  if (!res.ok) throw new Error(`REST API returned ${res.status} for tx ${h}.`);
  return parseTx((await res.json()) as GetTxResponse);
}
