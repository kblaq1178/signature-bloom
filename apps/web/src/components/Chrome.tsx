import { CHAIN_ID } from "../lib/qorex.js";

function LogoMark(): JSX.Element {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <ellipse key={a} cx="12" cy="6.2" rx="2.4" ry="5" fill="#b9a4ff" opacity="0.75" transform={`rotate(${a} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="3.2" fill="#f5b93a" />
    </svg>
  );
}

export function Header({ home }: { home: boolean }): JSX.Element {
  const base = home ? "" : "/";
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <a href="/" className="logo">
          <LogoMark />
          <span>Signature Bloom</span>
        </a>
        <nav className="nav" aria-label="Sections">
          <a href={`${base}#live-garden`}>Live garden</a>
          <a href={`${base}#my-garden`}>My garden</a>
          <a href={`${base}#how-it-works`}>How it works</a>
        </nav>
        <span className="pill" title="All data is read from the QoreChain public testnet">
          <span className="pill__dot" />
          {CHAIN_ID} <span className="pill__extra">testnet</span>
        </span>
      </div>
    </header>
  );
}

export function Footer(): JSX.Element {
  return (
    <footer className="site-footer">
      <span>
        Built for{" "}
        <a href="https://build.qorechain.io" target="_blank" rel="noreferrer">
          Build Before Q-Day
        </a>{" "}
        · #BuildBeforeQDay · with{" "}
        <a href="https://www.npmjs.com/package/@qorechain/sdk" target="_blank" rel="noreferrer">
          @qorechain/sdk
        </a>
      </span>
      <span className="mono">MIT licensed</span>
    </footer>
  );
}

const STEPS: { title: string; body: JSX.Element }[] = [
  {
    title: "Two signatures, one transaction",
    body: (
      <>
        Every hybrid QoreChain transaction carries a 64-byte secp256k1 signature and a 4,627-byte ML-DSA-87 signature
        in a <code>PQCHybridSignature</code> extension. Once an account has registered its post-quantum key, the chain
        checks both.
      </>
    ),
  },
  {
    title: "One byte, one petal",
    body: (
      <>
        Each byte becomes a petal on a golden-angle spiral: classical bytes form the gold core, post-quantum bytes the
        bloom. A byte's value sets its petal's colour, size and offset. The tx hash picks the palette, ring and star
        dust.
      </>
    ),
  },
  {
    title: "Bigger isn't stronger",
    body: (
      <>
        Petals are packed at the same density in every bloom, so the bloom covers about 72 times the core's area,
        because the signature is 72 times longer. Size is the cost of post-quantum maths, not a measure of strength.
        The gold is what a quantum computer could break; the bloom is what it can't.
      </>
    ),
  },
  {
    title: "Verified, not decorated",
    body: (
      <>
        The badge comes only from the chain's own <code>pqc_hybrid_verify</code> event with{" "}
        <code>status=verified</code>. A transaction without a post-quantum signature stays a bare seed.
      </>
    ),
  },
];

export function HowItWorks(): JSX.Element {
  return (
    <section id="how-it-works" className="section reveal">
      <h2 className="section__title">How it works</h2>
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <span className="steps__num mono">{String(i + 1).padStart(2, "0")}</span>
            <h3>{s.title}</h3>
            <p>{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
