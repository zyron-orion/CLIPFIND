# Third-party notices

CLIPFIND bundles the following third-party assets and libraries.

## Neat Icons — `@neaticons/react` 2.5.0

- Icons: the **free tier** (201 icons, duotone style) of
  [Neat Icons](https://neaticons.com).
- License: Neat Icons **Free** license — free icons may be used in personal and
  commercial projects, and may be shipped as part of a finished product.
  The icons themselves may not be resold, shared or redistributed as an icon
  set, and may not be used in a logo or trademark.
- How they are used here: only through the official npm package — every glyph
  in the interface is imported from `@neaticons/react/rounded-stroke`, with the
  `rounded-duotone` cut for navigation and kind tiles and `rounded-solid` for
  active pin/star states. No Neat Icons SVG files are copied into this
  repository, so the set is never redistributed.
- Copyright remains with Neat Icons. Full terms: <https://neaticons.com/license>

## WebView2Loader.dll

- Microsoft Edge WebView2 loader, redistributed from the
  `Microsoft.Web.WebView2` NuGet package under Microsoft's WebView2 terms.
- See [`vendor/webview2/README.md`](vendor/webview2/README.md).

## Bundled typefaces — Inter, JetBrains Mono & Vazirmatn

- [Inter](https://rsms.me/inter/) by Rasmus Andersson — SIL Open Font License 1.1.
  Bundled as the variable Latin WOFF2 at `src/assets/fonts/inter-latin.woff2`.
- [JetBrains Mono](https://www.jetbrains.com/lp/mono/) by JetBrains — SIL Open Font
  License 1.1. Bundled as the variable Latin WOFF2 at
  `src/assets/fonts/jetbrains-mono-latin.woff2`.
- [Vazirmatn](https://github.com/rastikerdar/vazirmatn) by Saber Rastikerdar —
  SIL Open Font License 1.1. Bundled as the variable Arabic-script WOFF2 at
  `src/assets/fonts/vazirmatn-arabic.woff2` and the Latin WOFF2 at
  `src/assets/fonts/vazirmatn-latin.woff2`. It renders the Persian interface.
- All three families were taken from the Fontsource distribution. The fonts are
  embedded so the app stays fully offline; no request leaves the machine.
- License text: <https://openfontlicense.org/open-font-license-official-text/>

## Lucide

- [Lucide](https://lucide.dev) icons (ISC license) are still used for a few
  utility glyphs (window chrome, spinners, empty states).
- License text: <https://github.com/lucide-icons/lucide/blob/main/LICENSE>

## Rust and JavaScript dependencies

All crates and npm packages keep their own licenses; run `cargo tree` /
`npm ls` for the full list. CLIPFIND itself is [MIT licensed](LICENSE).
