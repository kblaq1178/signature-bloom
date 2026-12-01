import React from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App.js";
import { TxPage } from "./pages/TxPage.js";
import "./styles.css";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root element #root not found");
}

// Minimal path routing: /tx/<hash> shows one bloom, everything else the home page.
// Vite's dev and preview servers serve index.html for unknown paths.
const txMatch = window.location.pathname.match(/^\/tx\/([0-9A-Fa-f]{64})\/?$/);

createRoot(container).render(
  <React.StrictMode>{txMatch ? <TxPage hash={txMatch[1].toUpperCase()} /> : <App />}</React.StrictMode>,
);
