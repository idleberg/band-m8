# 02: Fine print: where the credentials are kept

**What to build:** Below the welcome view's form, a line of fine print says where the client ID and secret are kept, naming this computer's store, and that they're only ever sent to Bandcamp. The keyring crate uses:

- macOS: the macOS Keychain
- Windows: Windows Credential Manager
- Linux: the system keyring through the Secret Service, such as GNOME Keyring or KWallet

Only the current platform's store is named.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The fine print sits below the form, smaller and muted, no wider than the intro paragraph
- [x] It names the store for the platform the app runs on
- [x] It says the credentials only ever go to Bandcamp
