# 04: Demo mode

**What to build:** Someone without Bandcamp API credentials can try every feature of the app on sample data.

- The welcome view gets a second button, "Try the demo", beside the primary Connect button. It needs no credentials.
- In demo mode the app runs on the recorded sample data that dev mode uses. Nothing is sent to Bandcamp, the keychain is never read or written, and the data lives in a database separate from the real one, with no daily backups.
- A yellow bar at the top of the window says the app is in demo mode, with an "Exit demo" button. Exiting returns to the welcome view.
- The demo's last check is kept apart from the real one. After exiting, the app opens as if the demo never happened: the welcome view, not Settings.
- Demo mode survives a restart until it's exited.

The session and database are chosen at launch, so entering and exiting reload the window.

Add **Demo mode** to `GLOSSARY.md`. The yellow bar's colour is a theme token, checked for AA contrast alongside the other banners.

Note: the sample data now ships in the app. Re-recording it from the live API replaces only buyer details, so band and merch names would come from the real account.

**Blocked by:** 03: The sample data answers changes too

**Status:** resolved

- [x] "Try the demo" on the welcome view opens Orders, Merch and Settings filled with sample data
- [x] The yellow demo bar shows on every page, above the error banner, with "Exit demo"
- [x] Syncing, order checks, Mark shipped, Edit stock, Edit SKU, stickers and receipts all work in demo mode without Bandcamp
- [x] No keychain entry is created or changed by demo mode
- [x] Exit demo returns to the welcome view, and the real database is untouched
- [x] The demo bar's text passes the AA contrast test in both appearances
- [x] `GLOSSARY.md` defines Demo mode

## Comments

Demo mode shares `band-m8-fixtures.db` with dev mode. Only the last check is kept apart in `localStorage`. Other preferences, such as the palette's command history and the sticker and receipt toggles, are shared with the real app. Seller address logos saved in demo mode land in the real app's `logos` folder.
