// REST base for the browser.
//
// In `pnpm dev` / `pnpm preview` the default is the /lcd proxy from vite.config.ts.
// A static production build calls the public testnet API directly: it sends
// `Access-Control-Allow-Origin: *` on every route this app uses (checked
// 2026-12-01). A relative VITE_QORE_REST_URL (like /lcd) needs a proxy, so it is
// ignored in production builds; set an absolute URL to point elsewhere.
const PUBLIC_TESTNET_REST = "https://api-testnet.qore.host";
const fromEnv = import.meta.env.VITE_QORE_REST_URL as string | undefined;

export const REST_URL: string =
  fromEnv && !(import.meta.env.PROD && fromEnv.startsWith("/"))
    ? fromEnv
    : import.meta.env.DEV
      ? "/lcd"
      : PUBLIC_TESTNET_REST;

// Public address of the deployed site. Share links always point here, even when
// shared from a local dev run. Override with VITE_SITE_URL (e.g. for a fork).
export const SITE_URL: string = (
  (import.meta.env.VITE_SITE_URL as string | undefined) ?? "https://signature-bloom-omega.vercel.app"
).replace(/\/$/, "");

// The home page hero shows this address's newest hybrid-signed tx when it has one,
// otherwise the newest tx in the live garden. Override with VITE_FEATURED_ADDRESS.
export const FEATURED_ADDRESS: string =
  import.meta.env.VITE_FEATURED_ADDRESS ?? "qor1gcand6vdvu57e0majdmyyktg26zh0mh9w5mnwv";
