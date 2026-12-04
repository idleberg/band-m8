# 02: Page bar with large buttons and breadcrumbs

**What to build:** The bar between the tabs and the content looks and reads the same on the order, sticker and receipt pages.

- **Large buttons:** a new large button variant, used for every button in this bar.
- **Breadcrumbs:** a large Back button stays on the left, with a breadcrumb trail beside it. Every crumb but the last links back to its page:
  - order page: `Orders › Order from Jane Doe`
  - one order's sticker or receipt: `Orders › Order from Jane Doe › Sticker` (or `› Receipt`)
  - several orders: `Orders › Stickers (3)` or `Orders › Receipts (3)`
- **Wording:** the order page's buttons read "Print sticker" and "Print receipt" in sentence case, each with the printer icon. So do the Orders tab's bulk "Print stickers" and "Print receipts" buttons.
- **Receipt preview:** "Print receipt" opens the receipts page for that order, as "Print sticker" opens the sticker page. The order page's own receipt preview goes away, so both previews live on their own pages.

**Blocked by:** 01: One icon set, from Feather

**Status:** resolved

- [x] A large button variant exists and every button in the bar uses it
- [x] One shared bar component replaces the bar markup the three pages each repeat
- [x] The breadcrumbs read as listed above, the last one marked as the current page
- [x] Breadcrumbs are announced as a breadcrumb navigation
- [x] "Print sticker" and "Print receipt" on the order page, and "Print stickers" and "Print receipts" in the bulk bar, show the printer icon
- [x] "Print receipt" opens the receipts page for that order
- [x] Back from the receipts page returns to the order
- [x] The order page no longer holds a receipt preview of its own
