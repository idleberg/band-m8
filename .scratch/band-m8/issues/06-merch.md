# 06: Merch

**What to build:** The Merch tab. A sync fetches every band's merch in full. The generic table shows one row per option at a shipping origin (or per merch item at an origin without options). Stock and SKUs can be edited.

**Blocked by:** 03

**Status:** ready-for-human

- [x] Merch sync is always a full fetch, alongside the order sync
- [x] One row per option at a shipping origin, with band, title, album, option, SKU, available and sold
- [x] Table search over title, album and SKU; filters for band, shipping origin and in stock / sold out
- [x] Editing stock re-syncs that band's merch first, then calls `updateQuantities`; a rejected edit shows the fresh numbers and offers a retry
- [x] Editing a SKU calls `updateSKU`
- [x] Bandcamp is called first; a failure shows its message inline and changes nothing locally
- [ ] How Bandcamp rejects a stale `quantity_sold` is answered in the spec

## Comments

**Agent:** Built. Left for a human: the stale `quantity_sold` question needs the live API, and editing stock there changes real numbers.

- An edit re-syncs the band's merch, then compares the fresh available and sold numbers with the ones it started from. If they changed, nothing is sent: the dialog shows the fresh numbers and offers Retry, which starts from them. Otherwise `updateQuantities` gets the `quantity_sold` the edit started from. Without the comparison, sending the freshly synced count would defeat Bandcamp's own check. Bandcamp's rejection, whatever it looks like, shows inline with Retry.
- A single-band re-sync of a label also fetches its member bands, so member merch that the label's request returns keeps its band.
- The table has a "Ships from" column besides the listed ones, since rows of one option at two origins would otherwise look the same.
- To verify live: edit stock after a sale lands between Bandcamp's fetch and the edit, and record in the spec how `update_quantities` answers.
