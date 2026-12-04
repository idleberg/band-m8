# 05: Order details in a sidebar

**What to build:** The order page uses the shared sidebar layout.

- **Main column:** the order's heading, its order items with their totals, and its shipments.
- **Sidebar:** at the top, the large "Print sticker" button (only when the order has something to post), then "Print receipt", both non-primary with the printer icon, where the print preview's buttons sit, so they don't move when switching between the order and its preview. Then the order's details (Band, Buyer, Ship to, Ships from, notes, Payment, Payment ID, Ordered), each label stacked above its value to suit the narrow column. Discount code moves here, since it's not an amount.
- **Page bar:** keeps only "Mark order shipped", the page's primary action.

**Blocked by:** 03: Sticker page sidebar, with switches

**Status:** resolved

- [x] Print sticker and Print receipt sit at the top of the sidebar, where the print preview's buttons are; Mark order shipped stays in the page bar
- [x] Order details sit in the sidebar, behind the divider, and stay in place while the page scrolls
- [x] Labels stack above their values
- [x] Discount code shows among the details, only when the order has one
- [x] Order items, totals and shipments fill the main column
- [x] An order of only digital sales, and an order no longer on Bandcamp, still show correctly
