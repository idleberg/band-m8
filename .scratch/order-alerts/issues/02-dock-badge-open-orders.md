# 02: Dock badge counts open orders

**What to build:** The app icon shows a counter of open orders, as Rinse M8 does for unseen shows. An open order is a paid order with at least one physical item not yet shipped. The count stays current after syncs, order checks and marking items shipped, also while the window is hidden, and the badge disappears at 0.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The badge shows the number of open orders after launch
- [x] An order with several unshipped items counts once; digital-only, fully shipped and unpaid orders don't count
- [x] Marking an order shipped lowers the count; a new order from a check raises it
- [x] No badge at 0
- [x] Unit test covers the count
