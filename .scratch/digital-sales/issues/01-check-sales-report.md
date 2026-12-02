# 01: Check the sales report against the live API

**What to build:** Orders shows physical sales only, because `get_orders` returns merch orders only. Digital album and track sales are only in the Sales API's sales report. Before building on the report, check against the live API how it lines up with the orders we already sync.

Run a throwaway, read-only check with the API credentials in `.env`, with the app closed (a second grant can fail with "multiple active grants"). The check can only call the get-only endpoints (client credentials, my bands, orders, sales report, and generating and fetching a report if needed). Anything else throws, so nothing on Bandcamp can change. It prints structure only, never buyer details.

Questions to answer, for about the last 12 months:

- Is the report's transaction ID an order's `payment_id`, and a package row's transaction item ID its `sale_item_id`? Do digital rows' item IDs ever clash with an order item's?
- Which `item_type`s occur, and how many of each? What format does the report's date have?
- How do refunds and pending payments show: as their own rows, with negative amounts, through the related transaction ID, or not at all?
- Does a label's report cover its member bands, or do they need calls of their own?
- Does a whole-history report work in one call, how long does it take, or does it need generating and fetching instead?

Record the answers under "To Verify Against the Live API" in the Band M8 spec. If the IDs don't match, stop and agree a new approach with the user before 03. The fallback is a separate table for digital sales, where a mixed cart shows as two orders.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] The check can only call get-only endpoints, and prints no buyer details
- [x] Each question above has an answer recorded in the spec
- [x] The user has confirmed the approach in 03 if the IDs don't match (not needed: the IDs match)
