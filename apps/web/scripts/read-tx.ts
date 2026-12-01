// Print the signature sizes and hybrid-verify status of a testnet transaction.
//
//   pnpm read-tx <hash>
//
// Set QORE_REST to use another REST endpoint (default: qorechain-diana testnet).

import { fetchTx } from "../src/lib/tx.js";

const DEFAULT_HASH = "8C57FB7313DF1E81901D4AD91C03A72ECAD181983104FE76B67953E513676B50";
const rest = process.env.QORE_REST ?? "https://api-testnet.qore.host";
const hash = process.argv[2] ?? DEFAULT_HASH;

try {
  const tx = await fetchTx(rest, hash);
  console.log(`tx         ${tx.hash}`);
  console.log(`height     ${tx.height}   code ${tx.code}   ${tx.timestamp}`);
  console.log(`sender     ${tx.sender ?? "(unknown)"}`);
  console.log(`memo       ${JSON.stringify(tx.memo)}`);
  console.log(`classical  ${tx.classical.length} bytes (secp256k1)`);
  console.log(`pq         ${tx.pq ? tx.pq.length : 0} bytes (ML-DSA-87)${tx.pq ? "" : "  - no PQCHybridSignature extension"}`);
  console.log(`hybrid     ${tx.verified ? "verified" : `NOT verified (pqc_hybrid_verify status: ${tx.hybridStatus ?? "missing"})`}`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
