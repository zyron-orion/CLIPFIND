# Third-party notices

CLIPFIND bundles the following third-party assets and libraries.

## Neat Icons — `@neaticons/react` 2.5.0

- Icons: the **free tier** (201 icons, duotone style) of
  [Neat Icons](https://neaticons.com).
- License: Neat Icons **Free** license — free icons may be used in personal and
  commercial projects, and may be shipped as part of a finished product.
  The icons themselves may not be resold, shared or redistributed as an icon
  set, and may not be used in a logo or trademark.
- How they are used here: only through the official npm package
  (`import { … } from "@neaticons/react/rounded-duotone"`). No Neat Icons SVG
  files are copied into this repository, so the set is never redistributed.
- Copyright remains with Neat Icons. Full terms: <https://neaticons.com/license>

## WebView2Loader.dll

- Microsoft Edge WebView2 loader, redistributed from the
  `Microsoft.Web.WebView2` NuGet package under Microsoft's WebView2 terms.
- See [`vendor/webview2/README.md`](vendor/webview2/README.md).

## Lucide

- [Lucide](https://lucide.dev) icons (ISC license) are still used for a few
  utility glyphs (window chrome, spinners, empty states).
- License text: <https://github.com/lucide-icons/lucide/blob/main/LICENSE>

## Rust and JavaScript dependencies

All crates and npm packages keep their own licenses; run `cargo tree` /
`npm ls` for the full list. CLIPFIND itself is [MIT licensed](LICENSE).
