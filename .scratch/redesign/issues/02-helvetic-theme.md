# 02: Helvetic theme replaces Graphix

**What to build:** Band M8 drops Rinse M8's Graphix look for a helvetic one, somewhere between Rinse M8's Swizz theme, Facetypes (facetypes.xyz/mulish) and iA Writer.

- **Type:** Mulish (from Fontsource, regular and bold) replaces Space Mono, with tabular figures so dates, amounts and counts line up.
- **Tables:** ruled like Swizz's Swiss tables. A 2px line in the text colour runs below the header row, and a 1px light grey hairline (the text colour at about 30%) runs below each row, replacing the row of `-` characters.
- **Spacing:** the content gets more padding around it, while table rows stay tight, so the tables use the space efficiently.
- **Tab bar:** it keeps its behaviour and takes on the new colours. A quieter restyle comes later.

Graphix is replaced, not kept as a second theme.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] All text is in Mulish, in regular and bold, and Space Mono is no longer installed
- [x] Numbers are tabular
- [x] Every table has the 2px header line and a light grey hairline below each row, with no dashed row left. Header and row heights match today's.
- [x] Grouped cells still drop their line within an order, so they read as one cell spanning the group's rows
- [x] The content has more padding around it, and table rows stay as dense as today
- [x] Colours meet the contrast test in light, dark and the inverted Settings page. The test reads the new theme.
- [x] The glossary's Theme entry and the spec name the new theme instead of Graphix
- [x] `.scratch/redesign/performance.md` exists and notes the font loading: the families and weights loaded, and that only the faces in use download
- [x] `mise run checks` passes
