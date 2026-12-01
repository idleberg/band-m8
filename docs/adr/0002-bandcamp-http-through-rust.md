# Bandcamp HTTP goes through Rust

The webview never calls Bandcamp's API directly: the API is meant for servers, so calls from the webview would run into CORS, and `@nutriot/bandcamp-api` warns against running in a browser. Instead, the package takes an injected `fetch`, and Band M8 passes in `@tauri-apps/plugin-http`'s, which makes the request from Rust. This keeps the package as the single API layer. We rejected writing the calls as Rust commands (that would bypass the package Band M8 exists to exercise) and a Node sidecar (too heavy).
