# Redesign: performance notes

## Font loading (02)

Helvetic loads one family, Mulish, from `@fontsource/mulish`, in two weights: 400 and 700. `+layout.ts` imports `400.css` and `700.css` only, so no other weight or italic is bundled.

Each weight is split into five subsets (Latin, Latin Extended, Cyrillic, Cyrillic Extended, Vietnamese), each its own `@font-face` with a `unicode-range`. The webview only loads a subset once text on the page needs a character in its range, and only for a weight in use. In practice that's the Latin subset in regular and bold, about 13 KB each as WOFF2. All ten files together are 94 KB. A buyer's name in Cyrillic pulls in that subset when it's first shown.

| Subset            | WOFF2 per weight |
| ----------------- | ---------------- |
| Latin             | 13 KB            |
| Latin Extended    | 13 KB            |
| Cyrillic          | 7 KB             |
| Cyrillic Extended | 9 KB             |
| Vietnamese        | 5 KB             |

The files ship inside the app, so loading them reads from disk, with no network involved. Fontsource sets `font-display: swap`, so text shows in the fallback for the moment it takes.

Mulish's figures are tabular already: every digit is 600 units wide, and the font has no `tnum` feature. `font-variant-numeric: tabular-nums` on `body` costs nothing with it, and keeps figures in line for fonts that need the feature.

Space Mono is gone, so the bundle loses its files rather than carrying both.

## Font setting (03)

Sofia Sans, Lextrall and Epilogue join Mulish, from Fontsource like it, in 400 and 700 only. Their files ship in the bundle whichever font is picked, but the webview loads a face only for text set in it, so at runtime the cost is the picked font's Latin subset in regular and bold, as with Mulish.

| Font       | Subsets                                       | Latin WOFF2, 400 / 700 | All WOFF2 |
| ---------- | --------------------------------------------- | ---------------------- | --------- |
| Mulish     | Latin, Latin Ext., Cyrillic, Cyr. Ext., Viet. | 13 / 13 KB             | 94 KB     |
| Sofia Sans | Latin, Latin Ext., Cyrillic, Cyr. Ext., Greek | 15 / 16 KB             | 82 KB     |
| Lextrall   | Latin                                         | 46 / 46 KB             | 91 KB     |
| Epilogue   | Latin, Latin Ext., Vietnamese                 | 14 / 15 KB             | 69 KB     |

The three add 242 KB of WOFF2 to the bundle, plus 339 KB of the WOFF fallbacks Fontsource also lists, which the webview never loads. Vite inlines Sofia Sans' two Cyrillic Extended files, under 2 KB each, into the CSS. Lextrall's Latin subset is three times Mulish's, so it's the one that loads noticeably more.

Mulish stays in each font's stack, so it fills in what the others lack, such as a Vietnamese name in Sofia Sans or a Cyrillic one in Epilogue or Lextrall. That loads the Mulish subset as well.

The font is set before the first paint: app.html reads it from storage alongside the appearance and sets `data-font` on the root, and Helvetic has a rule for each font but its default. A stored value without a rule keeps the default. Since Fontsource uses `font-display: swap`, the first frames can still show the fallback while the face is read from disk.

Sofia Sans became the default, and the setting stays, so all four families keep shipping.

## Pinned filters (04)

The filters and the count row are `position: sticky` inside `<main>`, the one scroller, with no script involved: no scroll listener, nothing that runs per frame. WebKit normally gives a sticky box in a scroller its own compositing layer, so scrolling should move the rows under it without repainting either. That's expected rather than measured: the Web Inspector's paint flashing in `pnpm tauri:fixtures` would confirm it. The cost is that one layer, about the width of the window and the height of the block, held in memory while Orders or Merch is open.

The block is opaque (`--paper`), so nothing under it is blended into it.

## Status bar (05)

The refresh icon spins with a CSS animation that only applies while a sync runs: the `spinning` class is on the button only then, so the rest of the time nothing animates and the bar never repaints on its own. With reduced motion asked for, the icon stays still even during a sync. The rotation is a transform, which WebKit should run on the compositor without repainting the icon each frame. That's expected rather than measured, like the pinned filters' layer.

The bar is in the normal flow below `<main>`, not fixed, so it adds no layer of its own and nothing scrolls under it.
