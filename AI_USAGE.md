# AI usage

I built Signature Bloom solo during the fest. I used AI as a tool: **Claude** for research and review, and **Claude Code** to write code. I made the decisions, approved every step, and did all the wallet and on-chain work myself.

## What I did

- **Set the brief and shaped the idea.** I asked for a beautiful project that wouldn't repeat any of the ~86 existing Quantum Pass entries. I chose Signature Bloom only after testing it against the rules and asking whether it could beat the existing entries. Then I shaped it: I made *planting* the main feature instead of just viewing, insisted on the honest "size isn't strength" framing, directed the design, and decided against adding a smart contract.
- **Set the rules of the build.** Read the docs first, propose a plan, wait for my OK, build in small steps I can run, and ask before every push.
- **Set up everything on-chain.** I installed QoreX and switched it to testnet, used the faucet, registered for the fest, and approved the post-quantum key registration.
- **Tested it for real.** I planted the first bloom from my own wallet: block **11,095,276**, verified hybrid signature. Every transaction in this project was signed by me.
- **Directed the design.** I rejected the first plain version as not professional enough, then reviewed each design round from screenshots until it met my standard.
- **Shipped it.** I created the GitHub repo, chose and set up Vercel hosting, and fixed the deploy settings: https://signature-bloom-omega.vercel.app/
- **Made the key calls**, including:
  - The honest framing: *the gold core is what a quantum computer could break; the bloom is what it can't. Size isn't strength.*
  - Making **planting** the main feature, not just viewing.
  - Choosing a finished, tested app over a risky last-minute smart contract.

## What the AI did

- **Claude:** researched the rules and existing projects, reviewed plans and screenshots, and helped with setup and the submission text.
- **Claude Code:** read the QoreChain docs and real testnet data, then wrote the code: the starter setup, the transaction reader, the art engine, the QoreX planting flow, the UI and the README. It also debugged build issues (pnpm/esbuild, the fresh-clone setup, the Vercel output folder).

## Generated work

What was AI-generated, what wasn't, and who reviewed it.

| Part | Made by | Reviewed and approved by me |
|---|---|---|
| Starter app in `apps/web` | `create-qorechain-dapp@0.14.0` (QoreChain's official tool, not AI) | ✓ |
| Transaction reader (`apps/web/src/lib/tx.ts`) and `read-tx` script (`apps/web/scripts/read-tx.ts`) | Claude Code | ✓ checked against real testnet transactions |
| Bloom art engine (`apps/web/src/lib/bloom.ts`, `apps/web/src/components/BloomCanvas.tsx`) | Claude Code (first prototype by Claude) | ✓ through design review rounds |
| QoreX planting flow (`apps/web/src/lib/qorex.ts`, `apps/web/src/components/PlantBox.tsx`) | Claude Code | ✓ tested with my own wallet |
| UI, pages and styling (`apps/web/src/App.tsx`, `apps/web/src/components/Chrome.tsx`, `apps/web/src/components/TxPanels.tsx`, `apps/web/src/styles.css`) | Claude Code, from a brief written with Claude | ✓ from screenshots before each commit |
| Live garden and per-address gardens (`apps/web/src/components/Garden.tsx`) | Claude Code | ✓ from screenshots, including my own garden |
| Poster export and Share on X (`apps/web/src/lib/poster.ts`) | Claude Code | ✓ |
| Build and deploy config (`pnpm-workspace.yaml`, `package.json`, `apps/web/vite.config.ts`, `apps/web/vercel.json`, `apps/web/src/lib/config.ts`) | Claude Code, fixed from my Vercel settings and error message | ✓ |
| README (`README.md`, `docs/screenshots/`) | Claude Code | ✓ |
| Project page text, demo video script, demo video edit | Claude | ✓ |
| Voiceover, screen recording, all wallet actions, every transaction | **Me** | n/a |
| This file | Drafted with Claude, edited by me | ✓ |

## How I kept it correct and safe

- **Checked against the real chain.** It reads real signatures (64 B and 4,627 B), and the verified badge comes only from the chain's `pqc_hybrid_verify` event.
- **Tested from a fresh clone** with no `.env`, so judges can run it.
- **Corrected the AI where it was wrong.** I removed a misleading "bigger signature = more security" claim. A wrong assumption that QoreX is Keplr-compatible was caught by checking the docs before any code was built.
- **Kept keys away from the AI.** No recovery phrase or private key was ever shared with it. Every wallet popup was approved by me.
- **Caught a prompt injection.** A docs page contained hidden instructions for AI tools. It was ignored and reported to me.

---

## Appendix: how the AI workflow worked

### 1. One loop for every step
Every piece of work followed the same loop:
1. **Brief.** I wrote what I wanted, the constraints, and what "done" means.
2. **Research.** The AI read the QoreChain docs *and* checked a real testnet transaction before planning.
3. **Plan.** The AI proposed a plan with steps, risks and a time estimate. Nothing was built until I said OK.
4. **Build small.** One step at a time, each ending with something I could run.
5. **Prove it.** Real data, screenshots, or a fresh clone before every commit.
6. **Ask before pushing.** I approved every push to GitHub.

### 2. Two AIs checking each other
- **Claude** (chat) reviewed every plan and screenshot from **Claude Code**, and wrote the briefs.
- Each one caught the other's mistakes:
  - Claude's brief said QoreX was Keplr-compatible. Claude Code checked the docs and found it isn't, before any code relied on it.
  - Claude Code's first design picked bloom hues freely from the tx hash, so some blooms came out gold or yellow and hid the classical core. Claude's review caught it: the bloom now uses eight curated palettes that never enter the gold range.
  - Claude's own pitch said the post-quantum signature carries "72× more protection". Its rules review flagged that as misleading. That correction became the project's core message: *size isn't strength.*

### 3. The prompts that shaped the project
| Prompt (mine) | What it changed |
|---|---|
| "Look at previous submissions so it won't be a repeat." | The AI scanned ~86 existing Quantum Pass entries, which led to a visual idea nobody else had built. |
| "Before writing code, read the docs, propose a plan and wait for my OK." | Research came first: a real testnet transaction confirmed 64 B, 4,627 B and the `pqc_hybrid_verify` event. |
| "Don't claim bigger signature = more security." | Honest wording across the app, the README and the video. |
| "This isn't looking cool and professional at all." | A full design pass, then a review round from screenshots. |
| "Show me screenshots before committing." | Every visual change was approved by me before it was committed. |

### 4. Verification, not trust
| Claim | How it was checked |
|---|---|
| The signature data is read correctly | `read-tx` on a real transaction printed **64 / 4627 / verified** |
| Planting works | A stand-in wallet tested six cases, then **my real QoreX transaction** (block 11,095,276) |
| Judges can run it | A fresh clone with no `.env`: install, build and run all passed |
| The live site works | A production build served with no proxy, then the Vercel deploy |

### 5. Bugs found during the build
- **pnpm 12 blocked esbuild's install script.** A fresh install would have failed for judges. Fixed in the workspace config.
- **The dev proxy pointed at localhost.** A fresh clone showed an empty page. Fixed to default to the public testnet.
- **Vercel couldn't find the output folder.** With the Root Directory set to `apps/web`, Vercel ignored the config at the repo root. Fixed by moving `vercel.json` into `apps/web` and pinning the output folder, from my Vercel settings and the error message.
- **A scroll animation hid whole sections.** "How it works" and "My garden" stayed invisible in some browsers. Fixed so content is visible by default.

### 6. Knowing when to stop
To make sure the project met "deploy on testnet", I had the AI plan a BloomGarden smart contract. It found 3,291 cross-VM transactions on the testnet, checked the latest 20 (all hybrid-verified), and estimated about 5 hours of work. I decided not to build it. A finished, tested app was worth more than a risky last-minute feature. The AI made the plan; the decision was mine.

### 7. Safety
- A docs page contained hidden instructions aimed at AI tools. They were **ignored and reported** to me.
- No private key or recovery phrase was ever given to an AI.
- Every wallet approval and every push was done by me.
