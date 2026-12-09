import React from "react";
import ReactDOM from "react-dom/client";
import QuickApp from "./QuickApp";
import ErrorBoundary from "../components/ErrorBoundary";
import { applyInitialAppearance } from "../lib/appearance";
import "../styles/index.css";

applyInitialAppearance();

ReactDOM.createRoot(document.getElementById("quick-root") as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <QuickApp />
    </ErrorBoundary>
  </React.StrictMode>,
);
