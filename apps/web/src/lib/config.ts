// REST base for the browser. Defaults to the dev/preview server proxy (/lcd),
// which vite.config.ts forwards to QORE_REST_PROXY_TARGET.
export const REST_URL: string = import.meta.env.VITE_QORE_REST_URL ?? "/lcd";

// The home page hero shows this address's newest hybrid-signed tx when it has one,
// otherwise the newest tx in the live garden. Override with VITE_FEATURED_ADDRESS.
export const FEATURED_ADDRESS: string =
  import.meta.env.VITE_FEATURED_ADDRESS ?? "qor1gcand6vdvu57e0majdmyyktg26zh0mh9w5mnwv";
