# Signature Bloom

**Live: <https://signature-bloom-omega.vercel.app/>**

**Every quantum-safe transaction grows a flower.**

Every QoreChain transaction is signed twice: once with a 64-byte classical
secp256k1 key, once with a 4,627-byte post-quantum ML-DSA-87 key. Signature
Bloom reads both signatures from the chain and draws them, one petal per byte.
**The gold core is what a quantum computer could break; the bloom is what it can't.**

Built for the QoreChain **Build Before Q-Day** fest, Quantum Pass level: the app
sends a hybrid post-quantum transaction through QoreX and reads it back from the
chain.

- A planted bloom: [first bloom from Lagos 🌸](https://signature-bloom-omega.vercel.app/tx/A0B8EA70EE67A91CE52D766A5C38C39B1A8C29558DFE0ACFE2FEF0BF80E97084)
- A garden, with the key-registration seed: [qor1gcand6vd…w5mnwv](https://signature-bloom-omega.vercel.app/address/qor1gcand6vdvu57e0majdmyyktg26zh0mh9w5mnwv)
- Testnet address used by the project: `qor1gcand6vdvu57e0majdmyyktg26zh0mh9w5mnwv`

![Home page: a bloom grown from a real testnet transaction](docs/screenshots/home.jpg)

## What you can do

- **Plant a bloom.** Connect QoreX, write a short note and send yourself 1 uqor.
  QoreX signs it with both keys; the page then opens your bloom.
- **Open any transaction** by hash, or let "Surprise me" pick a recent one.
- **Live garden:** the latest bank transfers on the testnet, each a different flower.
- **My garden:** every transaction an address has sent, with a shareable link
  at `/address/<qor1…>`. Accounts that sign classically grow bare seeds; the
  PQC key registration shows as "key registered 🔑".
- **Download a poster** (2048 × 2560 PNG) or **share on X**, and check the
  **raw proof**: the chain's own JSON for the transaction.

| Transaction page | Poster |
| --- | --- |
| ![Transaction page with byte bars, verified badge and details](docs/screenshots/tx-page.jpg) | ![Poster PNG with bloom, note, byte counts and verified badge](docs/screenshots/poster.jpg) |

| Live garden | My garden (mobile) |
| --- | --- |
| ![Live garden of recent testnet transactions](docs/screenshots/live-garden.jpg) | ![A personal garden on a phone, with a key-registration seed](docs/screenshots/mobile-garden.jpg) |

## Run it (Windows PowerShell)

Requirements: **Node.js 22** (22.13 or later; newer versions also work, pnpm just
prints an "Unsupported engine" warning because the deploy pins 22.x) and
**pnpm 9 or later**.

```powershell
git clone https://github.com/kblaq1178/signature-bloom.git
cd signature-bloom
pnpm install
pnpm dev
```

Open <http://localhost:5173>. Viewing blooms needs nothing else. To plant one you
need the **QoreX** browser extension switched to testnet (in the extension: tap
the version number 7 times, then "Switch to testnet (diana)"), an account whose
post-quantum key is registered, and a little testnet QOR from the
[faucet](https://dashboard.qorechain.io/faucet).

Other commands:

```powershell
pnpm build                 # type-check and build apps/web/dist
pnpm preview               # serve the build on http://localhost:4173
pnpm read-tx <tx-hash>     # print a tx's signature sizes and verify status
```

`pnpm read-tx` with no hash uses a known testnet transaction and prints
`64 bytes (secp256k1)`, `4627 bytes (ML-DSA-87)` and `verified`.

### Configuration (optional)

Copy `apps/web/.env.example` to `apps/web/.env` to override:

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_QORE_REST_URL` | `/lcd` in dev, `https://api-testnet.qore.host` in builds | REST endpoint |
| `QORE_REST_PROXY_TARGET` | testnet REST | where the dev server's `/lcd` proxy points |
| `VITE_FEATURED_ADDRESS` | the project's testnet address | whose newest bloom the home page features |
| `VITE_SITE_URL` | `https://signature-bloom-omega.vercel.app` | the site address used in Share on X links |

### Deploy (Vercel)

A production build is a static site: the public testnet REST API answers
browsers from any origin, so no server or proxy is needed. The live site runs
on Vercel with these project settings:

| Setting | Value |
| --- | --- |
| Root Directory | `apps/web` (with "include files outside the root directory" on) |
| Framework Preset | Vite |
| Install Command | `npx --yes pnpm@12.25.1 install --frozen-lockfile` |
| Build Command | `npx --yes pnpm@12.25.1 run build && test -f dist/index.html` |
| Output Directory | `dist` |
| Node.js Version | 22.x |

[`apps/web/vercel.json`](apps/web/vercel.json) sets the same commands and sends
`/tx/<hash>`, `/address/<qor1…>` and other paths to `index.html`. pnpm is
called through `npx` because the lockfile is pnpm 12's format. On any other
host, serve `apps/web/dist` and fall back to `index.html` for unknown paths.

## How it works

1. **Read the transaction.** `GET /cosmos/tx/v1beta1/txs/{hash}` on
   `qorechain-diana`. The classical signature is `tx.signatures[0]` (64 bytes).
   The post-quantum one is the `pqc_signature` field of the body extension
   `/qorechain.pqc.v1.PQCHybridSignature` (4,627 bytes).
   See [`apps/web/src/lib/tx.ts`](apps/web/src/lib/tx.ts).
2. **Verify from the chain, not the client.** The "hybrid verified" badge appears
   only if `tx_response` has a `pqc_hybrid_verify` event with `status=verified`
   and the tx succeeded (`code` 0).
3. **One byte, one petal.** Each byte is a petal on a golden-angle spiral
   (137.5°). Classical bytes form the gold core, post-quantum bytes the bloom.
   A byte's value sets its petal's length, width, a small radial offset and a
   small hue and lightness shift. See [`apps/web/src/lib/bloom.ts`](apps/web/src/lib/bloom.ts).
4. **Decoration comes from the transaction too.** The tx hash picks one of eight
   palettes (none of them gold, so the core always stands out) and sets the
   32 ring ticks and the star dust. The soft back petals come from the first
   post-quantum bytes. Same transaction, same flower.
5. **Plant.** QoreX is not a Keplr drop-in, so the app uses
   `window.qorex.native.signAndBroadcast` with a `MsgSend` of 1 uqor to yourself
   (encoded with `qorechainRegistry()` from `@qorechain/sdk`) and your note as
   the memo. QoreX adds the ML-DSA-87 layer itself; the page never sees that key.
   See [`apps/web/src/lib/qorex.ts`](apps/web/src/lib/qorex.ts).

## The honest framing

A bigger signature is not a stronger one. Petals are packed at the same density
in every bloom, so the bloom covers about 72 times the core's area because the
ML-DSA-87 signature is about 72 times longer. That size is the cost of
post-quantum mathematics, not a measure of security.

What the picture does say: the gold core is the secp256k1 signature, which a
large enough quantum computer could break; the bloom is the ML-DSA-87 signature,
which it can't, as far as anyone knows. A transaction without a post-quantum
signature stays a bare seed.

## Project layout

| Path | What it is |
| --- | --- |
| `apps/web` | The app. Started from `create-qorechain-dapp` (below) and kept in that structure. |
| `apps/web/src/App.tsx` | The starter's app component: routing, hero, plant flow. |
| `apps/web/src/lib/` | Reading txs, the bloom renderer, QoreX, poster and share. |
| `apps/web/scripts/read-tx.ts` | Command-line check of one transaction. |
| `docs/screenshots` | Images used in this README. |

The starter was generated with:

```powershell
pnpm dlx create-qorechain-dapp@0.14.0 web --template fullstack-web --network testnet --package-manager pnpm --yes --no-install
```

## Credits

- [`@qorechain/sdk`](https://github.com/qorechain/qorechain-sdk) (Apache-2.0) and
  [`create-qorechain-dapp`](https://www.npmjs.com/package/create-qorechain-dapp)
  (Apache-2.0) by QoreChain: client, message registry, starter app.
- [QoreX](https://docs.qorechain.io/qorex) wallet for hybrid signing.
- [React](https://react.dev) (MIT), [Vite](https://vitejs.dev) (MIT),
  [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react) (MIT),
  [TypeScript](https://www.typescriptlang.org) (Apache-2.0),
  [tsx](https://github.com/privatenumber/tsx) (MIT).
- Fonts, self-hosted through [Fontsource](https://fontsource.org):
  [Fraunces](https://github.com/undercasetype/Fraunces),
  [Inter](https://rsms.me/inter/) and
  [JetBrains Mono](https://www.jetbrains.com/lp/mono/), all under the SIL Open Font License 1.1.
- Data: the public QoreChain testnet (`qorechain-diana`) REST API.

## License

[MIT](LICENSE). Fonts keep their own OFL-1.1 licences.
