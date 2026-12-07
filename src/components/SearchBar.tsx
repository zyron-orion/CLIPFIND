import { useEffect, useRef, useState } from "react";
import { Close as X, Search } from "@neaticons/react/rounded-duotone";
import { useStore } from "../store/appStore";
import clsx from "clsx";

/** Debounced search field: results stream in while typing (no Enter needed). */
export default function SearchBar() {
  const search = useStore((state) => state.query.search);
  const setSearch = useStore((state) => state.setSearch);
  const [text, setText] = useState(search);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (text === search) return;
    const timer = window.setTimeout(() => setSearch(text), 160);
    return () => window.clearTimeout(timer);
  }, [text, search, setSearch]);

  useEffect(() => {
    if (search === "" && text !== "") setText("");
    // Only react to external resets; typing is handled above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if ((event.key === "/" && !typing) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k")) {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="group relative flex items-center">
      <Search className="pointer-events-none absolute left-3 h-[15px] w-[15px] text-muted/80" />
      <input
        ref={inputRef}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setText("");
            setSearch("");
            inputRef.current?.blur();
          }
        }}
        type="text"
        dir="auto"
        placeholder="Search your clipboard…"
        aria-label="Search clipboard history"
        spellCheck={false}
        className={clsx(
          "h-9 w-full rounded-xl border border-line/80 bg-surface-2/70 pl-9 pr-16 text-[13px] text-ink outline-none",
          "transition-[border-color,background-color,box-shadow] duration-150",
          "placeholder:text-muted/70 hover:bg-surface-2 focus:border-accent/45 focus:bg-surface/90",
          "focus:shadow-[0_0_0_3px_rgb(var(--c-accent)/0.12)]",
        )}
      />
      <div className="pointer-events-none absolute right-2 flex items-center gap-1">
        {text ? (
          <button
            type="button"
            aria-label="Clear search"
            onMouseDown={(event) => {
              event.preventDefault();
              setText("");
              setSearch("");
              inputRef.current?.focus();
            }}
            className="pointer-events-auto grid h-6 w-6 place-items-center rounded-md text-muted transition-colors hover:bg-surface-3 hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <span className="kbd">/</span>
        )}
      </div>
    </div>
  );
}
