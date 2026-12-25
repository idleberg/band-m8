# 04: Sign `mise dev` builds

**What to build:** When `APPLE_SIGNING_IDENTITY` is set, `mise dev` re-signs the debug binary with that identity and the bundle id `com.idleberg.band-m8` before each launch, so dev rebuilds don't ask for the keychain password. Dev, local and release builds then share one identity and the same keychain entry.

Planned approach, the same as Rinse M8's code-signing ticket 04: on macOS, a cargo runner (a small shell script) runs `codesign` on the app binary and then starts it. Test binaries pass straight through, and so does everything when the identity isn't set. If Rinse M8 found that Tauri's `dev` doesn't launch through cargo's runner, use whatever it switched to.

**Blocked by:** 01 (Add the signing secrets)

**Status:** ready-for-human

- [ ] With the identity set, `codesign -dv` on the debug binary shows the Developer ID authority and the bundle id as its identifier
- [ ] After a Rust change and the automatic rebuild, the relaunched app reads the Bandcamp session without a keychain prompt
- [ ] Without the identity, `mise dev` runs as before
- [x] `cargo test` passes, and CI is unaffected

## Comments

- Same as Rinse M8's `155ba2a`: the runner is in `src-tauri/.cargo/config.toml` and the script is `scripts/sign-dev.sh`.
- The script was checked on stand-in binaries, not by launching the app. A `band-m8` binary gets the Developer ID authority, team `5APV3R5N75` and identifier `com.idleberg.band-m8`. A `band_m8_lib-<hash>` test binary passes through unsigned, and so does everything without the identity.
- `cargo test` with the identity set runs through the script, and its test binaries stay unsigned. CI only runs Biome on Ubuntu.
- Not checked here: that Tauri CLI 2.12.6 launches with `cargo run`, as 2.13 does in Rinse M8. Running `mise dev` with the identity confirms it, along with the first three boxes.
