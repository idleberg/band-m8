# 07: Palette

**What to build:** The palette, on ⌘K / Ctrl+K inside the app. `nucleo-matcher-wasm` in the webview (ADR 0004) matches every palette entry: orders, merch items, bands and commands. Picking a subject runs its default action on Enter, or lists its other palette actions on Tab. Scope prefixes narrow it, and learned abbreviations rank what you picked before first.

**Blocked by:** 04, 06

**Status:** ready-for-human

- [x] The matcher is filled from the database and rebuilt after every sync and order check, matched with the indexed API
- [x] Orders match on buyer name, email and payment ID; merch items on title, album and SKU; bands on name; commands on name
- [x] Enter runs the default action (open the subject, or run the command); Tab lists the subject's palette actions, such as mark shipped, copy buyer email, copy address and open on bandcamp.com
- [x] Scope prefixes `>`, `o:`, `m:` and `b:` limit the entries
- [x] Learned abbreviations are stored as app-owned data and rank the entry picked for the same input first
- [x] ARIA 1.2 combobox with a listbox and `aria-activedescendant`, a live region announcing the result count, and matched characters in `<mark>`
- [ ] Gaps found in `nucleo-matcher-wasm` are filed in its repo

## Comments

**Agent:** Built and covered by unit tests, but not run in the app yet. Left for a human: try the combobox with the keyboard and a screen reader, and file the drafts below.

- Enter on an order, merch item or band opens its tab, narrowed to that subject through the URL (`/?order=`, `/merch?item=`, `/?band=`), with a "Show all" button. A later order view, invoice or packing slip only changes the default action in `Palette.svelte`.
- Tab lists the palette actions. Order: open, mark shipped, copy buyer email, copy address. Merch item: open. Band: open orders, open merch, open on bandcamp.com. Shift+Tab or Esc goes back to the results. A command has no other actions, so Tab leaves the field as usual.
- A learned abbreviation is the whole input, trimmed and lower case, scope prefix included. It only applies within the scope typed.
- The "Toggle appearance" command made the appearance setting a shared module (`appearance.svelte.ts`).

### Drafts for github.com/idleberg/nucleo-matcher-wasm

1. **Type the match methods' results.** `matchPattern`, `matchPatternIndexed`, `matchPatternIndices` and their literal counterparts are declared to return `any`, although `MatchResult`, `IndexedMatchResult` and `MatchResultWithIndices` exist. Callers have to cast.
2. **Character positions for indexed matches.** The indexed API avoids copying strings, but returns no matched positions, so highlighting needs a second matcher over the shown items. A `positions(pattern, haystack)` next to `score`, or an option on `matchPatternIndexed` that adds positions, would cover it. Say that positions count code points, not UTF-16 units.
3. **Document the indexed API.** The README doesn't mention `matchPatternIndexed`, `matchLiteralIndexed` or `IndexedMatchResult`.
4. **Document how the ESM build loads its WebAssembly.** `import * as wasm from "./nucleo_wasm_bg.wasm"` needs WebAssembly ESM integration: Vite 8 has it, older bundlers need a plugin, and Node 24 prints an ExperimentalWarning.
