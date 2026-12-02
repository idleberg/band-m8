# 05: Status bar owns syncing

**What to build:** A status bar along the bottom of the window, on every tab, that takes over syncing from the Orders and Merch toolbars.

- **Left side:** while a sync or order check runs, it says so. Offline, it says that syncing needs a connection. Otherwise it shows when the last check was, and "Successful" or "Error". Settings keeps the full result.
- **Right side:** a refresh icon (Feather's `refresh-cw`, drawn like the app's other icon buttons, no new dependency) starts a sync, and spins while one runs.

The Sync buttons and the syncing/offline text leave the toolbars. The bar is inverted on Settings, like the tab bar, and the toast moves up so the bar never covers it.

**Blocked by:** 04

**Status:** resolved

- [x] The bar shows on Orders, Merch and Settings, stays put while the content scrolls, and is inverted on Settings
- [x] It shows a running sync or order check, being offline, or the last check and whether it succeeded
- [x] The refresh icon starts a sync, has an accessible name and a tooltip, and is disabled while a sync runs, offline, or when not connected
- [x] The icon spins while a sync runs, and stays still when the system asks for reduced motion
- [x] Orders and Merch no longer have a Sync button or syncing/offline text of their own
- [x] The toast shows above the bar
- [x] `performance.md` notes that the spinner only animates while syncing
