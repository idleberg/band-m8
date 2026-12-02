# 06: Stacked columns in Orders

**What to build:** Orders gets narrower by putting two lines in one cell in two places:

- Item: the release title over the artist, in a muted color
- Ship to over Shipped, as one column

Bandcamp sends the item name as "$release by $artist". The cell splits it where the name ends in " by " and the order item's `artist`, so a title that itself contains " by " stays whole. A name without that ending shows on one line, as today. The artist line is part of the Item cell, not a column of its own: the Item heading sorts by the name as today, which starts with the title.

The Ship to and Shipped header has a sort button per line, so both can still be sorted. Within an order, Ship to shows only on its first item, as grouped cells do today, so later items show just their own Shipped line. Band stays its own column, grouped as today. A long title, artist or ship-to name truncates on its own line. Amount and Payment stay as they are for now, and Merch's columns don't change.

**Blocked by:** 01, 02

**Status:** ready-for-agent

- [ ] Item shows the release title with the artist muted below it, when the name ends in " by " and the artist
- [ ] A name that doesn't end in " by " and the artist shows whole on one line
- [ ] Orders shows Ship to over Shipped in one column
- [ ] The Ship to and Shipped headings each sort by their line, the direction flips on a second click, and the sorted column is announced
- [ ] An order with several items shows Ship to only on its first item, and screen readers still hear it on every row
- [ ] Band stays its own column, shown on an order's first item as today
- [ ] Long names truncate per line without widening the table or pushing out the actions
- [ ] Shipped still shows the carrier and tracking link when a shipment has them
- [ ] Amount, Payment and the Merch table are unchanged
- [ ] A test covers splitting the item name and the stacked header's sorting and grouped lines
