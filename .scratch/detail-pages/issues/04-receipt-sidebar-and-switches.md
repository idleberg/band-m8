# 04: Receipt page sidebar, with switches

**What to build:** The receipts page gets the same sidebar as the sticker page, with the receipt's own switches.

- **Sidebar, top to bottom:** a large primary "Print receipt" button ("Print receipts" for several), with the printer icon; the labelled "From" picker; then switches for Sender address, Logo (when the sender has a logo) and Footer text (when the sender has a footer).
- **What each switch does:** each one removes its part from every receipt shown and printed. Logo is disabled while Sender address is off, as on the sticker page.
- **Remembered:** the app keeps each switch's last setting, all on by default.
- **On-paper controls go away:** the receipt no longer takes controls drawn on the paper itself.

**Blocked by:** 03: Sticker page sidebar, with switches

**Status:** resolved

- [x] The receipts page uses the shared sidebar layout, Print at the top
- [x] Sender address, Logo and Footer text switches each remove their part from the receipts
- [x] Each switch keeps its last setting and starts on
- [x] Logo and Footer text only show when the sender has one
- [x] The receipt tests cover a receipt without the footer and without the sender address
- [x] The existing receipt tests still pass
- [x] Receipts still print alone, one per page, without the sidebar
