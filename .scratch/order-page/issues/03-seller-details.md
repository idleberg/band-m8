# 03: Seller addresses

**What to build:** Settings gets a section of seller addresses, shared by all bands, as many as the seller wants. Each has a label, unique and not printed, and a name, an address and a free-text footer, for a tax note, a thank-you or terms. A new one's name starts as the band's name. Any but the label can be left empty.

One is the default: the first one added, until another is made it. Deleting the default makes another one the default, so there's one while any exist.

Where an address is used, the order page has a dropdown to pick one, starting at the default and remembering the pick for each band. With no address set, it links to Settings instead. The packing slip prints the picked one as its sender, with the band's name for an empty name.

Seller addresses are app-owned data (ADR 0003): they live in the database, not in `localStorage` like the other settings; only the pick per band does. The Export and its import include them, and so does the Backup. Not attached to a band, they never turn orphan.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] Seller addresses can be added, changed, made the default and deleted in Settings
- [x] They survive a restart, a sync and a full resync
- [x] The Export includes them, and importing it restores them
- [x] The order page picks one, remembered per band, or links to Settings when there's none
- [x] The packing slip prints the picked one as its sender
- [x] The glossary defines **Seller address**
