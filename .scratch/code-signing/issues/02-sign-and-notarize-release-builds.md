# 02: Sign and notarize release builds

**What to build:** A tagged release produces macOS DMGs and updater archives that are signed with the Developer ID certificate, notarized and stapled, for both Apple Silicon and Intel. Users who download the app don't get Gatekeeper's "unverified developer" warning, and later updates don't ask for the keychain password.

The release workflow passes the `APPLE_*` secrets from ticket 01 to the Tauri build. Tauri then imports the certificate into a temporary keychain, signs with the hardened runtime, notarizes and staples, and the DMG and updater archive are built from the stapled app. Tauri reads the notary API key from a file, so a macOS-only step writes `APPLE_API_PRIVATE_KEY` to the runner's temp directory and the build gets that path as `APPLE_API_KEY_PATH`. Windows and Linux builds are unchanged. There is no entitlements file unless notarization or launching the app shows that one is needed.

Rinse M8 already ships this. Follow its release workflow.

**Blocked by:** 01 (Add the signing secrets)

**Status:** ready-for-human

- [x] The release workflow's macOS builds receive the certificate, identity and notary key secrets, and the key file is written only on macOS
- [ ] Both macOS jobs log signing with the Developer ID identity and notarization as accepted, and the app is stapled
- [ ] `spctl -a -vv` on the installed app from the release DMG reports `source=Notarized Developer ID`, and `xcrun stapler validate` succeeds
- [ ] Windows and Linux release builds still succeed

## Comments

- The workflow change is the same as Rinse M8's `85e6e20`. actionlint passes on the new steps.
- The workflow also has Rinse M8's dry run (`8bfc526`): a manual `workflow_dispatch` run builds, signs and notarizes, but skips the version and updater key check and `create-release`.
- The second and fourth boxes can be checked with a dry run once ticket 01's secrets are set. The third needs the DMG from that run's artifacts.
- Checked again: apart from Rinse M8's Last.fm keys and `bun`, the signing steps are identical to its workflow. actionlint's one finding is SC2231 (info) in the existing "Collect bundles" step. All six `APPLE_*` secrets are set on the repository.
- Left to do by hand: GitHub only runs `workflow_dispatch` from a workflow on the default branch, so push this to main, then run `gh workflow run release.yml`. For the third box, `gh run download <run-id> -n band-m8-aarch64-apple-darwin` gets the DMG.
