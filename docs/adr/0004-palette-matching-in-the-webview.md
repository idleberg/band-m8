# Palette matching runs in the webview

The palette matches with `nucleo-matcher-wasm` in the webview, not with the `nucleo-matcher` crate on Tauri's Rust side, which would be the obvious choice in a Tauri app. Matching in the webview avoids an IPC round trip on every keystroke and exercises our own package. The cost is that every palette entry's searchable strings sit in webview memory, rebuilt after each sync. `nucleo-matcher-napi` was ruled out because a Tauri webview has no Node runtime.
