# 09: Import your own template in Settings

**What to build:** Settings gets a "Sticker templates" section, between Seller addresses and Data. Import reads a `.json` file written to the specification, refuses a bad one with the reader's message, and lists the imported templates with a Delete button each. They are app-owned data (ADR 0003). The sticker preview's template picker lists them after the built-in ones. A pick whose template was deleted falls back to the first, as an unknown pick does now. No in-app editing: a template is changed by importing a new file.

**Blocked by:** 08: Open template specification

**Status:** resolved

- [x] Importing a valid file lists it in Settings and in the template picker
- [x] Importing a bad file changes nothing and shows why
- [x] A template can't take a built-in template's id; importing one with an imported template's id replaces it
- [x] Deleting a template removes it from both, and a picker set to it falls back to the first
- [x] An imported template prints at its own size and layout
