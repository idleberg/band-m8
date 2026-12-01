# 03: Orders

**What to build:** The Orders tab, from the local database. SQLite (`tauri-plugin-sql`) holds mirrored and app-owned data in separate tables (ADR 0003). A sync fills it: the whole history on the first run, then every unshipped order item plus the last 90 days, on launch and from a refresh button, and a full resync from Settings. The table is one generic component, built from Rinse M8's `EpisodeTable` pattern, with one row per order item grouped by order.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Mirrored and app-owned tables are separate, and nothing in a sync writes to app-owned ones
- [ ] The first sync fetches the whole history, later syncs every unshipped order item plus the last 90 days, one band after another
- [ ] A sync runs on launch and from a refresh button; Settings has a full resync and "Delete all mirrored data"
- [ ] HTTP 429 is backed off and retried; a failed sync keeps the previous data and shows a toast with Bandcamp's message
- [ ] The generic table: a real `<table>`, columns as data, `aria-sort`, Graphix's ASCII look with any box-drawing characters `aria-hidden`, the flyout trigger as the last cell, every matched row rendered
- [ ] One row per order item, grouped visually by order, with a band column
- [ ] Table search (FTS5) over buyer name and email, item name, artist, SKU, address, buyer note and tracking code
- [ ] Filters: band, payment state, shipped, order date range, ship-to country; the tab opens filtered to unshipped
- [ ] Sorting by any one column; amounts sort by number and show their own currency code
- [ ] Dates, numbers and money are formatted for the system locale
- [ ] Offline, the table works and write actions are disabled with a visible reason
- [ ] The live-API questions about `getOrders` history and member bands are answered in the spec
