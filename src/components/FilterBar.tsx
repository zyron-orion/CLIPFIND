import {
  AlignLeft,
  Code2,
  Folder,
  ImageIcon,
  LayoutGrid,
  SlidersHorizontal,
} from "./icons";
import clsx from "clsx";
import { useStore } from "../store/appStore";
import { tr, useTr } from "../lib/i18n";
import { Chip, selectClass } from "./ui";
import type { DateRange, KindFilter, SortOrder } from "../lib/types";

const KINDS: Array<{ id: KindFilter; label: string; icon: typeof LayoutGrid }> = [
  { id: "all", label: "All", icon: LayoutGrid },
  { id: "text", label: "Text", icon: AlignLeft },
  { id: "code", label: "Code", icon: Code2 },
  { id: "image", label: "Images", icon: ImageIcon },
  { id: "files", label: "Files", icon: Folder },
];

const RANGES: Array<{ id: DateRange; label: string }> = [
  { id: "all", label: "All time" },
  { id: "today", label: "Last 24 hours" },
  { id: "week", label: "Last 7 days" },
  { id: "month", label: "Last 30 days" },
];

const SORTS: Array<{ id: SortOrder; label: string }> = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "largest", label: "Largest first" },
];

export default function FilterBar({ compact = false }: { compact?: boolean }) {
  useTr();
  const query = useStore((state) => state.query);
  const setKind = useStore((state) => state.setKind);
  const setDateRange = useStore((state) => state.setDateRange);
  const setSort = useStore((state) => state.setSort);

  return (
    <div
      className={clsx(
        "relative flex shrink-0 flex-wrap items-center gap-1.5 border-b border-line/40 bg-surface/25 px-3 py-1.5",
        compact && "py-1.5",
      )}
    >
      <div className="flex flex-wrap items-center gap-0.5">
        {KINDS.map((entry) => (
          <Chip
            key={entry.id}
            active={query.kind === entry.id}
            onClick={() => setKind(entry.id)}
            icon={<entry.icon className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden />}
          >
            {tr(entry.label)}
          </Chip>
        ))}
      </div>

      <div className="ms-auto flex items-center gap-1.5">
        <SlidersHorizontal className="me-0.5 h-3 w-3 text-muted/40" strokeWidth={1.8} aria-hidden />
        <select
          className={selectClass}
          value={query.dateRange}
          aria-label={tr("Filter by date")}
          onChange={(event) => setDateRange(event.target.value as DateRange)}
        >
          {RANGES.map((range) => (
            <option key={range.id} value={range.id}>
              {tr(range.label)}
            </option>
          ))}
        </select>
        <select
          className={selectClass}
          value={query.sort}
          aria-label={tr("Sort order")}
          onChange={(event) => setSort(event.target.value as SortOrder)}
        >
          {SORTS.map((sort) => (
            <option key={sort.id} value={sort.id}>
              {tr(sort.label)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
