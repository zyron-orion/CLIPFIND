/** TEMPORARY dev-only entry for the Ctrl+Shift+V panel against the mock bridge. */
import "./mock";
import React from "react";
import ReactDOM from "react-dom/client";
import QuickApp from "../quick/QuickApp";
import "../styles/index.css";

ReactDOM.createRoot(document.getElementById("quick-root") as HTMLElement).render(
  <React.StrictMode>
    <QuickApp />
  </React.StrictMode>,
);
