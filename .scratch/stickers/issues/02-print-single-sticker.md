# 02: Print a single sticker from the Orders menu

**What to build:** The Orders table's context menu gets a "Print sticker" item for physical orders. It opens a sticker preview, shown at paper size like the receipt preview, with:

- a Back button, which returns to the table
- a template dropdown with one template for now, Avery Zweckform 3660 (A4, 8 stickers of 97 × 67.7 mm in 2 columns), remembered between visits
- the From/Return-to picker, as on the receipt
- a Print button, which prints only the sheet, at 100% scale and without a page margin, so the sticker lands on its label

The sticker shows the buyer's shipping address large and the picked seller address small, with its logo. The sticker goes in the first slot. A template describes its page, sticker size, grid and margins, and is checked by a test.

**Blocked by:** 01: Share the sender picker and print helper

**Status:** resolved

- [x] "Print sticker" appears in the menu of physical orders only
- [x] The preview shows the buyer's address and the picked return address on the first slot of an A4 sheet
- [x] Changing the From/Return-to pick changes the sticker and is remembered
- [x] The chosen template is remembered
- [x] Print opens the print dialog with the sheet alone, without the buttons
- [x] Back returns to the table
- [x] The template's layout is covered by a test, and the sheet by a render test
