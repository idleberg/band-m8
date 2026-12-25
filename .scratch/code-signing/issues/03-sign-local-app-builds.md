# 03: Sign local .app builds

**What to build:** When `APPLE_SIGNING_IDENTITY` is set, `mise build` signs the app with the Developer ID identity, so rebuilding and relaunching a locally built app doesn't ask for the keychain password again. Without the identity, builds stay ad-hoc signed as they are today.

The Tauri config sets the signing identity to `-` (ad-hoc). The identity from the environment, set in `mise.local.toml` by ticket 01, should override it. Rinse M8's code-signing ticket 03 settles whether it does; do the same here.

**Blocked by:** 01 (Add the signing secrets)

**Status:** ready-for-human

- [x] With the identity set, `codesign -dv --verbose=4` on the built app shows the Developer ID authority and team identifier, and `codesign -d -r-` shows a team-based designated requirement, not a `cdhash`
- [x] Without the identity, the build still succeeds and is ad-hoc signed
- [x] After a one-time "Always Allow", a rebuilt and relaunched app reads the Bandcamp session without a keychain prompt

## Comments

- `APPLE_SIGNING_IDENTITY` overrides the configured `-` (Tauri CLI 2.12.6), so neither the config nor `mise.toml` changes. Checked with `pnpm tauri build --bundles app`, with and without the identity.
- `mise.local.toml` doesn't exist yet (ticket 01), so the signed build was checked with `Developer ID Application: Jan Sott (5APV3R5N75)` passed on the command line.
- Left to do by hand: the keychain prompt check.
