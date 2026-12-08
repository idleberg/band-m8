# 01: Filter settings by text

**What to build:** Settings gets a search input above the groups, built like the search inputs on Orders and Merch (`<search>` with `input type="search"`, the placeholder standing in for the label). As the user types, each setting stays visible in full when its own text contains the query, ignoring case. A setting's own text covers its label, its description, button and option text, and the live lists inside it, such as address labels and band names. A match in a section heading keeps every setting in that section visible. A section with no visible settings hides completely. When nothing matches, a muted "No settings match" line shows. Clearing the input shows everything again.

Read the text from the rendered settings. Don't keep a second copy of the labels and descriptions in the script. Each setting is one dt/dd pair; the Bandcamp connect form counts as a single setting. The page's grid relies on `display: contents`, which overrides the UA `hidden` style, so hidden settings and sections need an explicit `display: none`. The first visible heading should not get the top margin that separates sections.

Plain substring matching, not nucleo. Fuzzy subsequence matching would hit most of the long descriptions for short queries (see ADR 0004 for why nucleo stays in the palette).

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] "notify" shows only Order checks
- [x] "mulish" shows Font, matched on an option name
- [x] "bandcamp" shows the whole Bandcamp section, matched on the heading
- [x] "zzz" hides every section and shows "No settings match"
- [x] With "client" typed while disconnected, connecting reapplies the filter to the Bandcamp settings that appear
- [x] Clearing the input shows every setting
- [x] Hidden sections leave no gap, and the first visible heading has no top margin
- [x] `pnpm check` and `pnpm lint` pass
