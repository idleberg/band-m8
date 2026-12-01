# 05: Order checks and notifications

**What to build:** An order check on the interval set in Settings, which fetches only orders newer than the newest known one (with a day's overlap) and sends a notification for each new paid order. A Rust timer, like Rinse M8's poller, triggers it; how depends on the hidden-webview finding in issue 02. A Keep running setting, copied from Rinse M8, keeps the app in the tray or menu bar when the window closes.

**Blocked by:** 02, 03

**Status:** ready-for-agent

- [ ] Settings has Order checks: Off, 5 min, 15 min, 30 min, 1 h, 3 h, 6 h, 12 h, defaulting to 30 min
- [ ] The interval counts from the last check, and the sync on launch counts as one
- [ ] An overdue check runs on wake from sleep; none runs without credentials or a connection
- [ ] Keep running works as in Rinse M8, with its default
- [ ] A notification for each order that is new and paid, or turns paid; never during a sync or a full resync; each order notifies once, across restarts
- [ ] More than three new orders in one check make one summary notification
- [ ] Clicking a notification opens the Orders tab if the notification plugin supports it on desktop; otherwise this issue records that it only brings the app forward
- [ ] A failed check is silent; Settings shows the time and result of the last check
