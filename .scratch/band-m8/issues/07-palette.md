# 07: Palette

**What to build:** The palette, on ⌘K / Ctrl+K inside the app. `nucleo-matcher-wasm` in the webview (ADR 0004) matches every palette entry: orders, merch items, bands and commands. Picking a subject runs its default action on Enter, or lists its other palette actions on Tab. Scope prefixes narrow it, and learned abbreviations rank what you picked before first.

**Blocked by:** 04, 06

**Status:** ready-for-agent

- [ ] The matcher is filled from the database and rebuilt after every sync and order check, matched with the indexed API
- [ ] Orders match on buyer name, email and payment ID; merch items on title, album and SKU; bands on name; commands on name
- [ ] Enter runs the default action (open the subject, or run the command); Tab lists the subject's palette actions, such as mark shipped, copy buyer email, copy address and open on bandcamp.com
- [ ] Scope prefixes `>`, `o:`, `m:` and `b:` limit the entries
- [ ] Learned abbreviations are stored as app-owned data and rank the entry picked for the same input first
- [ ] ARIA 1.2 combobox with a listbox and `aria-activedescendant`, a live region announcing the result count, and matched characters in `<mark>`
- [ ] Gaps found in `nucleo-matcher-wasm` are filed in its repo
