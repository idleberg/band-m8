# 04: Shipping

**What to build:** Marking order items shipped. A shipment (carrier, tracking code, tracking URL, ship date) is app-owned data attached to the order items it covers. Marking shipped sends carrier and code to Bandcamp with `updateShipped` and records the shipment only if that succeeds.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] "Mark shipped" on an order ships all its order items; a single order item can be shipped on its own
- [ ] The shipment form takes carrier, tracking code, tracking URL (pasted) and ship date, and can notify the buyer
- [ ] Bandcamp is called first; a failure shows its message inline and records nothing
- [ ] Row checkboxes select order items; bulk "mark shipped" makes one shipment per order, with the same carrier for all
- [ ] An order item with a shipment shows its carrier and a link to its tracking URL; one shipped on bandcamp.com shows as shipped without them
- [ ] Shipments survive a full resync and "Delete all mirrored data"
