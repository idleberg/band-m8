# 01: Ship-to address opens in a map

**What to build:** On the order page, the ship-to address is a link that opens the address in Apple Maps, through the opener plugin already in the app. An order with no physical items or no address shows plain text or nothing, as now, and no link. The receipt stays unlinked.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The ship-to address on the order page is a link that opens Apple Maps with the address as the search
- [ ] The map URL comes from a small pure helper with a unit test, including encoding of newlines, `&` and non-ASCII characters
- [ ] No link when the order has no ship-to address
- [ ] The receipt and printout show the address unlinked
