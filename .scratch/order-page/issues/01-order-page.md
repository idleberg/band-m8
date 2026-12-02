# 01: Order page

**What to build:** Each order opens on a page of its own. Clicking an order item in the Orders table, or picking an order in the palette (its default action), opens its order's page. It shows:

- the band
- the buyer: name, email, phone
- the ship-to address, laid out as on a parcel, and the ship-from country
- the buyer note and ship notes, when there are any
- every order item, physical and digital sales alike, with option, SKU and quantity
- subtotal, shipping, tax, discount code and total, in the order's currency
- the payment state and order date
- each shipment, with carrier, tracking code (linked to its tracking URL) and ship date

Mark shipped works from the page as it does from the table, for the whole order or single order items. Going back returns to the Orders table with its filters, search and scroll position as they were.

Digital sales are stored as order items under their transaction ID already, so an order with only digital sales gets a page like any other. A mixed cart's digital sales may not share its `payment_id` (see the spec's To Verify), so it may show as two orders; don't work around that.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Clicking an order item in the Orders table opens its order's page
- [ ] The palette's default action on an order opens its page
- [ ] The page shows every field listed above, and leaves out empty ones
- [ ] An order with only digital sales has a page, without an address or Mark shipped
- [ ] Mark shipped on the page records a shipment and updates the page
- [ ] Going back restores the table's filters, search and scroll position
- [ ] The page meets WCAG 2.2 AA, keyboard use included
- [ ] The glossary defines **Order page**
