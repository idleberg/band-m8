# 05: Order checks and notifications

**What to build:** An order check on the interval set in Settings, which fetches only orders newer than the newest known one (with a day's overlap) and sends a notification for each new paid order. A Rust timer, like Rinse M8's poller, triggers it; how depends on the hidden-webview finding in issue 02. A Keep running setting, copied from Rinse M8, keeps the app in the tray or menu bar when the window closes.

**Blocked by:** 02, 03

**Status:** ready-for-human

- [x] Settings has Order checks: Off, 5 min, 15 min, 30 min, 1 h, 3 h, 6 h, 12 h, defaulting to 30 min
- [x] The interval counts from the last check, and the sync on launch counts as one
- [ ] An overdue check runs on wake from sleep; none runs without credentials or a connection
- [ ] Keep running works as in Rinse M8, with its default
- [x] A notification for each order that is new and paid, or turns paid; never during a sync or a full resync; each order notifies once, across restarts
- [x] More than three new orders in one check make one summary notification
- [ ] Clicking a notification opens the Orders tab if the notification plugin supports it on desktop; otherwise this issue records that it only brings the app forward
- [x] A failed check is silent; Settings shows the time and result of the last check

## Comments

### Implementation notes

- Rust emits `order-check` once a minute from a plain thread (`lib.rs`). The webview decides whether a check is due (`checkDue` in `orders.ts`), against the wall clock, so after a wake an overdue check runs within a minute. A check is due half a minute early, so minute ticks don't push a 5-minute interval to 6.
- `check` in `orders.ts` fetches each band with a `synced_at` from a day before its newest order date, or from the beginning if it has no orders yet. A band never synced, such as every band after "Delete all mirrored data", waits for the next sync, so a check can't mistake a whole history for new orders. It doesn't call `getMyBands`, so a new band shows up with the next sync.
- New means paid in what the check fetched, and not paid in the database before the check wrote it. That's also what makes an order notify once across restarts, with no table of its own: the database is written before the notifications are sent, so a crash can drop a notification but never repeat one. A sync never notifies, and the next check sees what it brought in as known. An order that turns paid more than a day before the band's newest order isn't fetched again by a check, so the next sync brings it in silently.
- Checks and syncs share `syncing.running`, so one never runs during the other, and the Orders tab shows "syncing…" during a check too. Every sync counts as a check, and records "synced" or its failure as the last check's result.
- Order checks, Keep running and the last check are kept in `localStorage`, like Appearance. Keep running is on by default. The webview passes it to Rust (`set_keep_running`) at launch and on every change, so the icon shows up once the page has loaded. Closing the window hides it only while the icon exists, as in Rinse M8.
- The tray menu has Show Window and Quit. It uses the app icon on every platform, including the macOS menu bar, until there's a template image like Rinse M8's.
- Notifications go through a Rust command (`notify`), so the webview needs no notification permission. tauri-plugin-notification is pinned to 2.8.1, which reports a click on desktop (`tap`): Rust shows the window and emits `open-orders`, and the layout goes to the Orders tab.

### Not yet checked in the running app

- A check on a hidden window, an overdue check after waking from sleep, the tray, close-to-hide and the Dock icon
- Clicking a notification. As in Rinse M8, a macOS dev build posts its notifications as Terminal, so the click needs a bundled build.
