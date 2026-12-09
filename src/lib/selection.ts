/**
 * Multi-select store for the history list.
 *
 * Lives outside the component so the window-level keyboard handler can toggle
 * the selected row with Space, while the bulk bar and row checkboxes read the
 * same state.
 */
import { create } from "zustand";

interface SelectionState {
  selected: Set<number>;
  toggle: (id: number) => void;
  clear: () => void;
  set: (ids: number[]) => void;
}

export const useSelectionStore = create<SelectionState>((set, get) => ({
  selected: new Set(),
  toggle: (id) => {
    const next = new Set(get().selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    set({ selected: next });
  },
  clear: () => set({ selected: new Set() }),
  set: (ids) => set({ selected: new Set(ids) }),
}));
