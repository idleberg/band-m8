# 01: One icon set, from Feather

**What to build:** Every icon in the app comes from Feather, drawn the same way. The sync icon already uses Feather's refresh-cw. The error banner's close icon and the row menu's more icon are hand-drawn on a 16-unit grid; they switch to Feather's `x` and `more-horizontal`. One icon component holds the whole set, ready for the icons later tickets add: `copy`, `compass`, `printer` and `check-square`. One rule in the global styles sets the stroke for every icon, instead of each component setting its own.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The close, more and sync icons render through the shared icon component, from Feather's paths
- [x] The component also offers `copy`, `compass`, `printer` and `check-square`
- [x] All icons have the same stroke weight, set in one place, and look as heavy as the sync icon does today
- [x] No component still holds its own inline SVG or its own stroke override
