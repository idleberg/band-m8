# 02: Shell

**What to build:** An empty Band M8 that launches. Tauri 2 and SvelteKit (`adapter-static`, Svelte 5) on pnpm, set up like Rinse M8: Biome, `#lib/*` imports, Vitest, `CODING_STANDARDS.md` and `docs/agents/` copied over. It has the Orders, Merch and Settings tabs, the Graphix theme on Base, the Appearance toggle, and Connect / Disconnect for the Bandcamp credentials. A dev mode runs on fixtures instead of the live API.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `pnpm tauri dev` opens a window titled "Band M8"; pnpm is the only package manager
- [ ] Rinse M8's Base (`app.css`) and `graphix.css` are copied unchanged in structure: Base unprefixed, Graphix under `:root[data-skin="graphix"]`, `data-skin="graphix"` set on the root, no theme picker
- [ ] Appearance (light, dark, system) works as in Rinse M8, and both pass WCAG 2.2 AA contrast
- [ ] Tabs Orders, Merch and Settings, reachable by keyboard, with Orders the default
- [ ] Settings has client ID and secret fields and Connect, which fetches a token, lists the bands `getMyBands` returns, and saves the ID, secret and refresh token in the OS keychain (`keyring` crate)
- [ ] The access token stays in memory, and an expired one is refreshed once, silently
- [ ] Disconnect removes the credentials from the keychain and keeps the database
- [ ] Without credentials, the app opens Settings
- [ ] Bandcamp requests go through `@tauri-apps/plugin-http`'s fetch passed to the package
- [ ] Fixtures recorded from real responses with buyer details replaced, and a dev mode that uses them
- [ ] A test of whether a hidden window's webview still runs JS on an event from a Rust timer, with the result recorded in this issue (it decides how issue 05 works)
- [ ] `pnpm check` and `pnpm test` pass
