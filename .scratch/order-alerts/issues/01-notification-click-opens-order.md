# 01: Notification click opens the order

**What to build:** Clicking the notification for a new order brings the window forward on that order's page, as clicking a show notification does in Rinse M8. The summary notification shown for many new orders at once still opens the Orders tab.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] A single-order notification opens that order's page when clicked, including when the window is hidden to the menu bar
- [x] The "N new orders" summary notification still opens the Orders tab
- [x] Unit test covers which notifications carry an order and which don't
