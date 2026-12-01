# Signature Bloom

Every QoreChain transaction is signed twice: a 64-byte classical secp256k1
signature and a 4,627-byte post-quantum ML-DSA-87 signature. Signature Bloom
draws both as generative art, one point per byte on a golden-angle spiral:

- **Gold core**: the classical signature, the part a quantum computer could break.
- **Bloom**: the ML-DSA-87 signature, the part it can't.

A bigger signature is not "more security"; the bloom is just what a
quantum-resistant signature looks like next to a classical one.

Built for the QoreChain **Build Before Q-Day** fest, Quantum Pass level.

> Work in progress. Setup, features and credits are filled in as each step lands.

## Layout

| Path       | What it is |
| ---------- | ---------- |
| `apps/web` | Starter generated with `create-qorechain-dapp` (template `fullstack-web`, network `testnet`), extended into the app. |

The starter was created with:

```powershell
pnpm dlx create-qorechain-dapp@0.14.0 web --template fullstack-web --network testnet --package-manager pnpm --yes --no-install
```

## Requirements

- Node.js 22.13 or later
- pnpm 9 or later
- Windows PowerShell (commands below are PowerShell)

## Run

```powershell
pnpm install
pnpm dev
```

Then open http://localhost:5173.

## Credits

- [`@qorechain/sdk`](https://github.com/qorechain/qorechain-sdk) and
  [`create-qorechain-dapp`](https://www.npmjs.com/package/create-qorechain-dapp) by QoreChain
- [React](https://react.dev), [Vite](https://vitejs.dev), [TypeScript](https://www.typescriptlang.org)

## License

[MIT](LICENSE)
