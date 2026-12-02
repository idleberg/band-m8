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
