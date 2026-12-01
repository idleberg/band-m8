# 02: Shell

**What to build:** An empty Band M8 that launches. Tauri 2 and SvelteKit (`adapter-static`, Svelte 5) on pnpm, set up like Rinse M8: Biome, `#lib/*` imports, Vitest, `CODING_STANDARDS.md` and `docs/agents/` copied over. It has the Orders, Merch and Settings tabs, the Graphix theme on Base, the Appearance toggle, and Connect / Disconnect for the Bandcamp credentials. A dev mode runs on fixtures instead of the live API.

**Blocked by:** 01

**Status:** ready-for-human

- [x] `pnpm tauri dev` opens a window titled "Band M8"; pnpm is the only package manager
- [x] Rinse M8's Base (`app.css`) and `graphix.css` are copied unchanged in structure: Base unprefixed, Graphix under `:root[data-skin="graphix"]`, `data-skin="graphix"` set on the root, no theme picker
- [x] Appearance (light, dark, system) works as in Rinse M8, and both pass WCAG 2.2 AA contrast
- [x] Tabs Orders, Merch and Settings, reachable by keyboard, with Orders the default
- [x] Settings has client ID and secret fields and Connect, which fetches a token, lists the bands `getMyBands` returns, and saves the ID, secret and refresh token in the OS keychain (`keyring` crate)
- [x] The access token stays in memory, and an expired one is refreshed once, silently
- [x] Disconnect removes the credentials from the keychain and keeps the database
- [x] Without credentials, the app opens Settings
- [x] Bandcamp requests go through `@tauri-apps/plugin-http`'s fetch passed to the package
- [ ] Fixtures recorded from real responses with buyer details replaced, and a dev mode that uses them
- [x] A test of whether a hidden window's webview still runs JS on an event from a Rust timer, with the result recorded in this issue (it decides how issue 05 works)
- [x] `pnpm check` and `pnpm test` pass

## Comments

### Hidden window and Rust timer events

**Result: yes, the hidden window's webview runs JS on an event from a Rust timer.** On macOS, 39 of 40 events were handled, with a median of 10 ms from emit to handler and a maximum of 25 ms. There was no throttling over the whole 10 minutes. One event, number 14 of 40, was never handled, and there was no error on either side.

How it was tested: a temporary probe, since removed. After 10 s, `setup` hid the main window with `WebviewWindow::hide()`. A `std::thread` then emitted an event every 15 s for 10 minutes. The webview's `listen` handler invoked a command with the event number and `document.hidden` (which was `true` every time), and the Rust side logged both timestamps.

Limits:

- Only macOS was tested, with a debug binary (`cargo run`), not a bundled, signed `.app`. App Nap may treat a bundle differently.
- The Mac stayed awake, and the window was hidden, not minimised.
- The webview loaded from a Vite dev server that another process shared. A page reload from that server may explain the lost event, but that isn't confirmed.

For issue 05: the order check can run its JS on a Rust timer's event. Each check fetches the orders newer than the newest one known, so a lost event only delays notifications until the next check.

### Live API: one grant per client

Recording the fixtures with the `BANDCAMP_CLIENT_ID` client failed on the first call. Bandcamp rejected `getClientCredentials()` with "client 389 has multiple active grants". A client that already holds a grant gets no new token from its ID and secret: only that grant's refresh token works. The likeliest source of that grant is the package's live tests, which throw their refresh token away, but this is unconfirmed.

What this means for Band M8:

- Band M8 needs an API client of its own, so CI's grant doesn't block Connect. The fixtures get recorded with that client.
- Disconnect deletes the refresh token. Connecting the same client again then fails the same way, unless Bandcamp grants expire, which is unknown. This needs settling before release: Disconnect could keep the refresh token, or Connect could take one.

### Notes

- Base's values changed where Rinse M8's fell short of AA, and the structure stayed the same:
  - light `--muted` is now 90 grey (was 104, 3.9:1)
  - dark `--info` (and so `--link`) is now `rgb(80 140 255)` (was 3.6:1)
  - `--accent` is one red in both appearances, so white on the error banner is 4.6:1 (the dark red gave 3.1:1)
  - `src/themes/contrast.test.ts` checks these pairs.
- Graphix lost its rules for Rinse M8's player, download bar and What's New, since Band M8 has none of them.
- Dev mode is `pnpm tauri:fixtures`. It starts connected, keeps credentials in memory only and never touches the keychain. The fixtures in `src/lib/fixtures/` are hand-made in the real response shapes until they're recorded. To record them, put `BANDCAMP_CLIENT_ID` and `BANDCAMP_CLIENT_SECRET` in `.env` and run `pnpm record-fixtures`, which only reads from Bandcamp and replaces buyer details with `scripts/anonymize.ts`.
- Connect and the token refresh are tested against a fake Bandcamp, not the live API yet.
- The `tauri` crate is pinned to `~2.12`, to match `@tauri-apps/api`. The app icon is a placeholder.
