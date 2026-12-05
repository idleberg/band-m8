# 03: The sample data answers changes too

**What to build:** With the recorded sample data (dev mode, `pnpm tauri:fixtures`), changes made in the app go through the way they would against Bandcamp. Mark shipped (order page, Orders row menu, Print sticker's follow-up), Edit stock and Edit SKU in Merch succeed and update the local copy. Today the sample data has no answer for Bandcamp's update endpoints, so these fail with "No fixture for …".

A later sync puts back what the sample data holds. That's expected: the sample data doesn't remember changes.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] In dev mode, marking an order item shipped records the shipment without an error
- [x] In dev mode, Edit stock and Edit SKU save without an error and show the new value
- [x] Endpoints that still have no recorded answer keep failing with "No fixture for …"

## Comments

A second Edit stock on the same row shows the "numbers changed" notice first, because `editStock` re-syncs and the sample data still holds the old stock. Saving again goes through. This is the "later sync" case above.
