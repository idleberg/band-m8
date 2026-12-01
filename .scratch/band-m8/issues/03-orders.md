# 03: Orders

**What to build:** The Orders tab, from the local database. SQLite (`tauri-plugin-sql`) holds mirrored and app-owned data in separate tables (ADR 0003). A sync fills it: the whole history on the first run, then every unshipped order item plus the last 90 days, on launch and from a refresh button, and a full resync from Settings. The table is one generic component, built from Rinse M8's `EpisodeTable` pattern, with one row per order item grouped by order.

**Blocked by:** 02

**Status:** ready-for-human

- [x] Mirrored and app-owned tables are separate, and nothing in a sync writes to app-owned ones
- [x] The first sync fetches the whole history, later syncs every unshipped order item plus the last 90 days, one band after another
- [x] A sync runs on launch and from a refresh button; Settings has a full resync and "Delete all mirrored data"
- [x] HTTP 429 is backed off and retried; a failed sync keeps the previous data and shows a toast with Bandcamp's message
- [x] The generic table: a real `<table>`, columns as data, `aria-sort`, Graphix's ASCII look with any box-drawing characters `aria-hidden`, the flyout trigger as the last cell, every matched row rendered
- [x] One row per order item, grouped visually by order, with a band column
- [x] Table search (FTS5) over buyer name and email, item name, artist, SKU, address, buyer note and tracking code
- [x] Filters: band, payment state, shipped, order date range, ship-to country; the tab opens filtered to unshipped
- [x] Sorting by any one column; amounts sort by number and show their own currency code
- [x] Dates, numbers and money are formatted for the system locale
- [x] Offline, the table works and write actions are disabled with a visible reason
- [ ] The live-API questions about `getOrders` history and member bands are answered in the spec

## Comments

### Implementation notes

- The schema is `src-tauri/migrations/0001_orders.sql`, run by tauri-plugin-sql (pinned to 2.6.0; 2.7.0 was a day old) and by the tests, which use Node's built-in SQLite. Mirrored: `bands`, `order_items` (Bandcamp's JSON, with generated columns to filter and sort by) and `order_search`. App-owned: `shipments` and `shipment_items`, created now so the table search can include tracking codes. Issue 04 fills them.
- A sync fetches every band before it writes anything, so a failed request leaves the database as it was. The writes are separate statements, not one transaction, since tauri-plugin-sql's pool doesn't keep one connection across calls. A band's `synced_at` is set only after the order items are written, so a failed write makes the next sync a full one. Upserts only: an order item Bandcamp stops returning stays, until a full resync after "Delete all mirrored data".
- `order_search` is an FTS5 trigram index, rebuilt after each sync. Text of three or more characters is a quoted `MATCH`; shorter text is an escaped `LIKE` on the same table, since trigrams need three characters. Issue 04 needs to rebuild it after recording a shipment.
- Dev mode (`pnpm tauri:fixtures`) uses its own `band-m8-fixtures.db`.
- HTTP 429: `retrying()` wraps the fetch passed to the package. It waits Retry-After's seconds, or 1, 2, 4 and 8 seconds, then passes the fifth 429 on, so the toast shows Bandcamp's message.
- Order items are grouped by `payment_id`. Within a group, date, band, buyer, payment and ship-to show once, and screen readers still get them in every row.
- The flyout has "Copy buyer email" and "Copy address" for now. Issue 04's "Mark shipped" joins them.
- The package doesn't export its `OrderItem` type, so `orders.ts` infers it. That's a gap to file upstream.
- Not yet checked against tauri-plugin-sql in the running app: the migration, the `json_each` upserts and the FTS5 queries have only run on Node's SQLite (3.50+; the app bundles 3.46, which has everything used).

### Live API: still open

Not answered, since there's no usable client yet (see issue 02, "one grant per client"). The sync is written to be correct either way:

- **Whole history:** the first sync, and every later sync's unshipped request, send `start_time: 2000-01-01 00:00:00` rather than leaving it out. Both get everything whether or not `getOrders` defaults to a recent window.
- **Member bands:** a label is fetched on its own, then each member band through the label with `member_band_id`. An order item returned by both is put under the member band. If the label's own request already includes its member bands' orders, the member requests are redundant but harmless.

Both still need checking against the live API, and the answers recorded in the spec.
