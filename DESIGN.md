# CLIPFIND design direction

Reference supplied by the owner (screenshot of a dark navy clipboard
manager): deep navy surfaces, one bright blue for actions, pill kind
filters, card rows with kind tiles, a right detail panel with metadata
rows and a full-width Copy button, sidebar groups with storage and
monitoring widgets at the bottom. This file records that direction so
tokens stop drifting between CSS comments, README and code.

## Dials

- ENERGY 1: quiet utility, one focal point per screen (the selected row
  or the primary action).
- RHYTHM 1: uniform dense desktop grid, sidebar + list + detail.
- MOTION 2: short transitions on state change only (120 to 280 ms).
  Skeleton shimmer exists only as a loading state. No decorative loops.

## Palette (tokens in src/styles/index.css)

Dark: bg #080B14, surface #0D121E, surface-2 #131A29, surface-3 #1B2437,
ink #EDF3FC, muted #97A5BB, line #263147, accent #3B82F6 (graphics and
text on dark), accent-2 #60A5FA, accent-solid #2563EB (filled surfaces
carrying white text), danger #F87171, warning #FCD34D.

Light: bg #F4F7FC, surface #FFFFFF, surface-2 #F6F9FD, ink #0C1422,
muted #374356, accent #2563EB, accent-solid #2563EB, danger #D03838,
warning #B45309.

Palette cap (R-29): navy neutrals plus one blue accent family. Syntax
token colors are a separate code-reading palette and must pass AA in
both themes.

## Type

Inter Variable for Latin UI, Vazirmatn for Persian, JetBrains Mono for
code and data only. All three are SIL OFL and ship as bundled WOFF2 so
the app stays fully offline (R-06 reason). Persian text never gets
negative letter-spacing: it disconnects Arabic letterforms.

## Composition

- Title bar: wordmark, centered search (max 520 px), language, theme,
  window controls.
- Sidebar (200 px): Library and System groups, storage card and
  monitoring status pinned to the bottom, matching the reference.
- Main panel: pill kind filters, card rows with duotone kind tiles,
  detail panel on the right (296 px) with Type, Copied, Usage count and
  Size rows, full-width primary Copy, then Pin and Favorite.
- Below 960 px viewport width the detail panel becomes an overlay sheet
  instead of disappearing.
- Toasts stack bottom-center. Quick panel is a floating card window.

## Components and effects (dose rules)

- Icons: Neat Icons rounded-stroke through components/icons.tsx at one
  weight. Duotone for kind tiles and empty states. Solid cut for active
  Pin and Star. Window controls use Neat Minus, Expand and Restore
  (copy glyph), so no second icon library ships.
- Radius: 8 px controls, 12 px cards and fields, 16 px modals. Pills
  only for filters and the switch (functional state).
- Blur: quick panel card and modal overlay only (R-10). Sidebar, title
  bar and cards are solid.
- Glow and shadow: elevation shadow only on the quick panel and modal.
  No accent glow on buttons, badges or indicators (R-13). The 2 px
  accent bar on the active row stays because it marks real selection
  state (R-31 reason).
- Gradients: kind tiles (kind recognition at a glance), storage meter
  fill, and the wordmark text (identity motif). The primary button is
  solid #2563EB, not the reference gradient: white on #2563EB is
  5.17:1 and passes AA, white on the lighter gradient stop does not.
  Recorded per R-01 and R-37.
- Focus: 2 px solid accent outline, full opacity, on every focusable
  element including text fields (R-32). Verified at 3:1 or better in
  both themes.

## States

Empty states name the cause and the next action. Loading uses skeleton
rows. Errors surface as toasts or the error card with a reload action.
Every data view ships all three (R-27).
