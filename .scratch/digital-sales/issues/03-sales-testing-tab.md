# 03: Sales tab for testing

**What to build:** A Sales tab, marked as for testing, that works like Orders but lists every sale in date order, physical and digital, which Bandcamp's own dashboard never does. It's there to see how a mixed list feels before Orders changes. Afterwards it either replaces Orders or goes away (04), so it reuses what Orders has rather than growing features of its own.

A sync brings in each band's digital album and track sales from the sales report, as mirrored data, over the same span as its orders: the whole history first, then the last 90 days. Physical sales still come from the orders the sync already fetches. The report's package rows are left out, so nothing shows twice. Orders itself doesn't change and still shows physical order items only.

In the Sales tab, a digital sale is an order item with nothing to ship:

- Its Shipped cell says "digital".
- It has no checkbox, and its flyout has no Mark shipped or Copy address, so nothing ever sends it to Bandcamp as shipped.
- Select-all ticks only order items that can be shipped.

A cart with both kinds is one order, grouped as today. Unshipped leaves digital sales out, so the tab also opens on the work to do. A Type filter next to Shipped offers All, Physical and Digital.

Order checks stay as they are: they fetch orders only and notify about new paid physical orders. The palette keeps opening orders in Orders.

**Blocked by:** 02

**Status:** resolved

- [x] A sync writes digital album and track sales, and leaves out the report's package rows
- [x] Orders is unchanged and shows no digital sales
- [x] The Sales tab, marked as for testing, lists physical and digital order items together by date
- [x] A cart with both kinds shows as one order
- [x] A digital sale shows "digital" under Shipped, with no checkbox and no ship or address actions
- [x] Select-all ticks only order items that can be shipped
- [x] Unshipped leaves digital sales out
- [x] The Type filter shows all, only physical or only digital order items, combined with the other filters and the table search
- [x] The table search finds digital sales
- [x] Refunds and pending payments show as 01 found them
- [x] Order checks don't notify about digital sales
- [x] Tests cover writing digital sales, the mixed cart, Unshipped, the Type filter and the order check

## Comments

- A label's member bands get no digital sales: the label's report leaves them out, and theirs can't be fetched (01).
- A mixed cart shows as one order only if its digital rows share the order's transaction ID, which 01 couldn't verify. If they don't, the cart shows as two orders.
- Migration 0004 clears every band's `synced_at`, so the next sync fetches the whole history once, digital sales included. Until that sync, order checks skip every band.
