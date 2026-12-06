# 01: Name the file a Settings export saves

**What to build:** A prefactor. Saving an export to Downloads stops being fixed to Settings' JSON of app-owned data. The webview hands over a file name and the file's raw bytes, so a large export doesn't travel as a JSON array of numbers. Any name other than a bare file name starting with `band-m8-` is refused, so nothing can be written outside Downloads. Settings' export keeps working and is named `band-m8-settings-<hash>.json` instead of by day. `<hash>` is the first seven hex digits of the SHA-256 of the file's bytes, so saving the same export twice lands on one file, and a changed export never replaces an earlier one.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Settings' Export saves `band-m8-settings-<hash>.json` to Downloads and shows its toast
- [x] The file's bytes reach the backend as raw bytes, not as a JSON array of numbers
- [x] A name with a path separator, `..`, or without the `band-m8-` prefix is refused with an error
- [x] The name check is covered by a Rust test
