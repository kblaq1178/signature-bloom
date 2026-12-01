// REST base for the browser. Defaults to the dev/preview server proxy (/lcd),
// which vite.config.ts forwards to QORE_REST_PROXY_TARGET.
export const REST_URL: string = import.meta.env.VITE_QORE_REST_URL ?? "/lcd";
