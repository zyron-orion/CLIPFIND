import { useEffect, useRef, useState } from "react";
import { Search, X } from "./icons";
import { useStore } from "../store/appStore";
import { tr, useTr } from "../lib/i18n";
import clsx from "clsx";

/** Debounced search field: results stream in while typing (no Enter needed). */
export default function SearchBar() {
  useTr();
  const search = useStore((state) => state.query.search);
  const setSearch = useStore((state) => state.setSearch);
  const [text, setText] = useState(search);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (text === search) return;
    const timer = window.setTimeout(() => setSearch(text), 160);
    return () => window.clearTimeout(timer);
  }, [text, search, setSearch]);

  useEffect(() => {
    if (search !== "" || text === "") return;
    setText("");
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
      <Search
        className={clsx(
          "pointer-events-none absolute start-2.5 h-[14px] w-[14px] transition-colors duration-200",
          focused ? "text-accent" : "text-muted/60 group-hover:text-muted/90",
        )}
        strokeWidth={1.8}
        aria-hidden
      />
      <input
        ref={inputRef}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setText("");
            setSearch("");
            inputRef.current?.blur();
          }
        }}
        type="text"
        dir="auto"
        placeholder={tr("Search your clipboard…")}
        aria-label={tr("Search clipboard history")}
        spellCheck={false}
        className={clsx(
          "h-8 w-full rounded-lg border ps-8 pe-14 text-[12.5px] tracking-[-0.006em] text-ink outline-none",
          "transition-[border-color,background-color,box-shadow] duration-200",
          "placeholder:text-muted/55",
          focused
            ? "border-line bg-surface-2/90 shadow-[inset_0_1px_0_rgb(var(--sheen)/0.05),0_0_0_3px_rgb(var(--c-accent)/0.07)]"
            : "border-line/60 bg-surface-2/40 hover:border-line/80 hover:bg-surface-2/60",
        )}
      />
      <div className="pointer-events-none absolute end-1.5 flex items-center gap-1">
        {text ? (
          <button
            type="button"
            aria-label={tr("Clear search")}
            onMouseDown={(event) => {
              event.preventDefault();
              setText("");
              setSearch("");
              inputRef.current?.focus();
            }}
            className="pointer-events-auto grid h-6 w-6 place-items-center rounded-md text-muted transition-colors hover:bg-surface-3 hover:text-ink"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        ) : (
          <span className="kbd">/</span>
        )}
      </div>
    </div>
  );
}
