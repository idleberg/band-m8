# 02: Link to a single setting or section

**What to build:** A link to `/settings#<id>` shows only what that id names.

- **Sections:** each section gets an id from its heading: `general`, `bandcamp`, `seller-addresses`, `sticker-templates` and `data`. A section id shows the whole section.
- **Settings:** any id inside a setting names that setting, so the control ids already on the page work as they are. For example, `#font` shows only Font.
- **Unknown hash:** an id that matches nothing falls back to the text filter, so every setting shows.

The link filter lasts until the user types in the filter input, which replaces it with the text filter. Clicking the Settings tab also clears it, because that URL has no hash.

Leave the URL alone when typing clears the link filter. Kit 3 deprecates `replaceState`, and a shallow `goto` leaves `page.url` unchanged, so overriding the value derived from the hash is enough.

Point the existing links at the new anchors:

- "Add a seller address" on Receipts and Sticker goes to `#seller-addresses`.
- "Connect it in Settings" in the status bar goes to `#bandcamp`.

**Blocked by:** 01 (Filter settings by text)

**Status:** resolved

- [x] `/settings#seller-addresses` shows only the Seller addresses section
- [x] `/settings#font` shows only the Font setting
- [x] `/settings#nonsense` shows every setting
- [x] Typing in the filter replaces the link filter with the text filter
- [x] The Settings tab shows every setting after a hash link
- [x] With no seller address, "Add a seller address" on Receipts and on Sticker opens Settings filtered to Seller addresses
- [x] While disconnected, the status bar's "Connect it in Settings" opens Settings filtered to Bandcamp
- [x] `pnpm check` and `pnpm lint` pass
