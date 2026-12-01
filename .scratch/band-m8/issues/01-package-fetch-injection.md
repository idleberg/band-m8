# 01: Injectable fetch in @nutriot/bandcamp-api

**What to build:** `@nutriot/bandcamp-api` takes an optional `fetch` in its constructor and uses it for every request, falling back to the global `fetch`. Band M8 needs this to send requests through `@tauri-apps/plugin-http` (ADR 0002). The work happens in `~/Repositories/_nutriot/bandcamp-api`, which Band M8 links locally.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The constructor accepts an optional `fetch` with the global `fetch`'s signature
- [x] Every method, `fetchSalesReport` included, uses it
- [x] Without the option, behaviour is unchanged
- [x] A test proves a passed-in `fetch` receives the request
- [x] The README documents the option, in neutral wording (no mention of Tauri or Band M8)
- [x] Any other gap found along the way is filed under the package repo's `.scratch/`
