import { AlignLeft, Code2, Files, Image as ImageIcon, Layers } from "lucide-react";
import clsx from "clsx";
import { useStore } from "../store/appStore";
import { Chip, selectClass } from "./ui";
import type { DateRange, KindFilter, SortOrder } from "../lib/types";

const KINDS: Array<{ id: KindFilter; label: string; icon?: typeof Layers }> = [
  { id: "all", label: "All", icon: Layers },
  { id: "text", label: "Text", icon: AlignLeft },
  { id: "code", label: "Code", icon: Code2 },
  { id: "image", label: "Images", icon: ImageIcon },
  { id: "files", label: "Files", icon: Files },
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
  const query = useStore((state) => state.query);
  const setKind = useStore((state) => state.setKind);
  const setDateRange = useStore((state) => state.setDateRange);
  const setSort = useStore((state) => state.setSort);

  return (
    <div
      className={clsx(
        "flex shrink-0 flex-wrap items-center gap-2 border-b border-line/60 px-5",
        compact ? "py-2" : "py-3",
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {KINDS.map((entry) => (
          <Chip
            key={entry.id}
            active={query.kind === entry.id}
            onClick={() => setKind(entry.id)}
            icon={entry.icon ? <entry.icon className="h-3.5 w-3.5" strokeWidth={1.9} /> : undefined}
          >
            {entry.label}
          </Chip>
        ))}
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <select
          className={selectClass}
          value={query.dateRange}
          aria-label="Filter by date"
          onChange={(event) => setDateRange(event.target.value as DateRange)}
        >
          {RANGES.map((range) => (
            <option key={range.id} value={range.id}>
              {range.label}
            </option>
          ))}
        </select>
        <select
          className={selectClass}
          value={query.sort}
          aria-label="Sort order"
          onChange={(event) => setSort(event.target.value as SortOrder)}
        >
          {SORTS.map((sort) => (
            <option key={sort.id} value={sort.id}>
              {sort.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
