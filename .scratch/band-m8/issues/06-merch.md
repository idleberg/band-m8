# 06: Merch

**What to build:** The Merch tab. A sync fetches every band's merch in full. The generic table shows one row per option at a shipping origin (or per merch item at an origin without options). Stock and SKUs can be edited.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] Merch sync is always a full fetch, alongside the order sync
- [ ] One row per option at a shipping origin, with band, title, album, option, SKU, available and sold
- [ ] Table search over title, album and SKU; filters for band, shipping origin and in stock / sold out
- [ ] Editing stock re-syncs that band's merch first, then calls `updateQuantities`; a rejected edit shows the fresh numbers and offers a retry
- [ ] Editing a SKU calls `updateSKU`
- [ ] Bandcamp is called first; a failure shows its message inline and changes nothing locally
- [ ] How Bandcamp rejects a stale `quantity_sold` is answered in the spec
