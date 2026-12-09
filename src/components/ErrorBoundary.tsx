/**
 * Last line of defence: if any render throws, show a readable error card with a
 * reload action instead of leaving the Tauri window blank.
 */
import { Component, type ErrorInfo, type ReactNode } from "react";
import { tr } from "../lib/i18n";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Devtools/debug builds only: never sent anywhere (the app has no network).
    console.error("CLIPFIND UI error", error, info.componentStack);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="grid h-full place-items-center bg-bg p-6 text-ink">
        <div className="w-full max-w-[430px] rounded-xl border border-line/80 bg-surface p-5 text-center shadow-pop">
          <h1 className="text-[15px] font-semibold tracking-[-0.02em]">
            {tr("Something went wrong")}
          </h1>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
            {tr("The interface hit an unexpected error. Reloading usually fixes it.")}
          </p>
          <pre className="mt-3 max-h-[110px] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line/60 bg-bg/70 p-2 text-start font-mono text-[11px] leading-relaxed text-muted">
            {error.message}
          </pre>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 inline-flex h-8 items-center justify-center rounded-lg border border-accent-solid/60 bg-accent-solid px-3.5 text-[12px] font-semibold text-accent-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] transition-colors hover:brightness-105"
          >
            {tr("Reload")}
          </button>
        </div>
      </div>
    );
  }
}
