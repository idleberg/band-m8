# 04: Quiet headers and sticky filters

**What to build:** Orders and Merch get out of the way of their tables.

- **Headings:** the visible heading goes, and stays for screen readers, as on Settings, where the active tab already shows the name.
- **Search:** the search field has no visible label, only an accessible name and a placeholder.
- **Sticky:** the filters and the row with the count and the selection actions (such as Mark selected shipped) stay pinned above the table while it scrolls.

The other filters (Band, Payment, Shipped, dates, Ship to, Ships from, Stock) stay as they are for now. More ideas for them come later.

**Blocked by:** 02

**Status:** resolved

- [x] Orders and Merch show no visible heading, and screen readers still find one
- [x] The search field has no visible label, and is announced as searching orders or merch
- [x] Scrolling a long table keeps the filters and the count row pinned at the top, over the table, in light, dark and the inverted Settings appearance
- [x] Nothing scrolls under the pinned block without being covered, and it sits flush with the top of the content
- [x] Opening an order or band from the palette still sets the filters as before
- [x] `performance.md` notes the pinned block's effect on scrolling
