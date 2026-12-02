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

**Status:** ready-for-agent

- [ ] A sync writes digital album and track sales, and leaves out the report's package rows
- [ ] Orders is unchanged and shows no digital sales
- [ ] The Sales tab, marked as for testing, lists physical and digital order items together by date
- [ ] A cart with both kinds shows as one order
- [ ] A digital sale shows "digital" under Shipped, with no checkbox and no ship or address actions
- [ ] Select-all ticks only order items that can be shipped
- [ ] Unshipped leaves digital sales out
- [ ] The Type filter shows all, only physical or only digital order items, combined with the other filters and the table search
- [ ] The table search finds digital sales
- [ ] Refunds and pending payments show as 01 found them
- [ ] Order checks don't notify about digital sales
- [ ] Tests cover writing digital sales, the mixed cart, Unshipped, the Type filter and the order check
