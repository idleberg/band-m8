# 04: Shipping

**What to build:** Marking order items shipped. A shipment (carrier, tracking code, tracking URL, ship date) is app-owned data attached to the order items it covers. Marking shipped sends carrier and code to Bandcamp with `updateShipped` and records the shipment only if that succeeds.

**Blocked by:** 03

**Status:** ready-for-human

- [x] "Mark shipped" on an order ships all its order items; a single order item can be shipped on its own
- [x] The shipment form takes carrier, tracking code, tracking URL (pasted) and ship date, and can notify the buyer
- [x] Bandcamp is called first; a failure shows its message inline and records nothing
- [x] Row checkboxes select order items; bulk "mark shipped" makes one shipment per order, with the same carrier for all
- [x] An order item with a shipment shows its carrier and a link to its tracking URL; one shipped on bandcamp.com shows as shipped without them
- [x] Shipments survive a full resync and "Delete all mirrored data"

## Comments

### Implementation notes

- `markShipped` in `orders.ts` sends every order item to `update_shipped` by sale item ID (`id_type: 's'`), in one request. Only after that succeeds does it insert one `shipments` row per order and its `shipment_items`, then rebuild the table search, so tracking codes are found. A tracking URL other than `http(s)://` is refused before anything is sent, since it becomes a link.
- One dialog covers every case. Carrier, ship date and "notify the buyer" are shared. Each order has its own tracking code and URL: one order for "Mark order shipped" or "Mark item shipped" in the flyout, or one per order for "Mark selected shipped".
- "Mark order shipped" ships the order's unshipped order items, so the second parcel of a split shipment doesn't send the first one's items again. Once none are left, it ships all of them, so tracking can be added to an order shipped on bandcamp.com.
- After the request succeeds, the mirrored `order_items` row gets the ship date too. The row then leaves the Unshipped filter straight away, and the next sync replaces it with Bandcamp's own ship date. This is the only write to mirrored data outside a sync.
- The ship date goes to Bandcamp as noon UTC on the chosen day, which falls on that day in nearly every time zone. The dialog doesn't offer dates after today.
- The writes after the request aren't one transaction, for the same reason as the sync's (tauri-plugin-sql's pool). If one fails, Bandcamp has the shipment while the app has a partial record or none, and the dialog shows the database error. Marking shipped again sends the same items again and records them.
- Tracking links open in the default browser through `tauri-plugin-opener` (pinned to 2.7.3, Rust side only). Its click handler opens `<a target="_blank">`, and `opener:default` allows `http(s)`, `mailto` and `tel` links.
- The table's checkbox column is opt-in (`selected`, `rowName`). "Select all" ticks or unticks the rows shown. Only ticked rows that are shown get shipped in bulk.

### To verify against the live API

- Whether `update_shipped` accepts a ship date later than now (noon UTC on today's date, before noon UTC)
- What ship date `get_orders` returns afterwards, and whether it matches the date chosen

### Not yet checked in the running app

- `INSERT … RETURNING` through tauri-plugin-sql's `select`, the dialog's layout and focus in WebKit, and a tracking link opening the browser
