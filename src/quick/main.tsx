import React from "react";
import ReactDOM from "react-dom/client";
import QuickApp from "./QuickApp";
import "../styles/index.css";

ReactDOM.createRoot(document.getElementById("quick-root") as HTMLElement).render(
  <React.StrictMode>
    <QuickApp />
  </React.StrictMode>,
);
