# 01: Not connected: no "Sync failed" banner

**What to build:** A sync or order check still running when Bandcamp gets disconnected, such as with Disconnect in Settings mid-sync, ends quietly. The red status bar already says Bandcamp isn't connected, so the error banner stays empty: no "Sync failed: Not connected to Bandcamp" or "Disconnected from Bandcamp" on top of it. The interrupted run isn't recorded as a failed check in Settings either.

The guard belongs in the shared sync runner, so it covers every caller (launch, welcome view, Settings, palette, status bar, Rust's scheduled order check), not just one path.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Disconnecting during a full resync leaves only the red status bar, with no error banner
- [x] Disconnecting during an order check doesn't record a failed last check
- [x] A sync that fails while still connected still shows "Sync failed: …" in the banner, as now
