/** TEMPORARY dev-only preview entry: mounts the real app against the mock IPC bridge. */
import "./mock";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "../App";
import "../styles/index.css";
import { useStore } from "../store/appStore";
import type { Settings, View } from "../lib/types";

const params = new URLSearchParams(window.location.search);
const requestedView = params.get("view") as View | null;
const requestedTheme = params.get("theme") as Settings["theme"] | null;

(window as unknown as { __CF_STORE__: typeof useStore }).__CF_STORE__ = useStore;

function applyRequestedState() {
  const state = useStore.getState();
  if (!state.settings) return false;
  if (requestedTheme === "light" || requestedTheme === "dark") {
    if (state.settings.theme !== requestedTheme) void state.saveSettings({ theme: requestedTheme });
  }
  if (requestedView && state.view !== requestedView) state.setView(requestedView);
  return true;
}

const poll = window.setInterval(() => {
  if (applyRequestedState()) window.clearInterval(poll);
}, 150);
window.setTimeout(() => window.clearInterval(poll), 5000);

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
