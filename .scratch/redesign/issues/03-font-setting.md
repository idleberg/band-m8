# 03: Font setting to try Sofia Sans, Lextrall and Epilogue

**What to build:** A Font choice under General in Settings, after Appearance, offering Mulish, Sofia Sans, Lextrall and Epilogue (all from Fontsource, regular and bold). The picked font applies at once and is still applied at first paint after a restart, as Appearance is. The setting is for trying the fonts side by side until the default is chosen, so it can go again once that's settled.

**Blocked by:** 02

**Status:** resolved

- [x] Settings lists the four fonts, with Mulish as the default (since changed: Sofia Sans is the default, listed A to Z with the others)
- [x] Picking one applies it to the whole app straight away, tables and dialogs included, in regular and bold
- [x] The choice survives a restart, with no flash of another font at launch
- [x] An unknown or unreadable stored value falls back to the default
- [x] `performance.md` notes the cost of the extra families, and that the font is set before the first paint
