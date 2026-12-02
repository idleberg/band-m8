# Order Page

Status: ready-for-agent

## Problem Statement

An order only shows as rows of the Orders table, one per order item. There's no place that shows a whole order with the buyer's address in full, and nothing to print: packing a parcel means copying the address by hand, and a buyer asking for a receipt gets none.

## Solution

Each order gets an order page, reached from the Orders table and the palette. It shows everything Bandcamp returns for the order, digital sales included, and its shipments. From it, a receipt can be printed, or saved as PDF through the system print dialog. The receipt goes in the parcel too; there's no separate packing slip.

The receipt is receipt-style, not an invoice: Band M8 can't produce a legally valid invoice for every seller's country. Seller addresses (name, address, a free-text footer) are set in Settings and printed on the receipt.

No new API endpoint is needed: `get_orders` and the sales report already return everything shown, and the seller API has nothing for invoices or seller details.

## User Stories

1. As a seller, I want to open an order on its own page, from the table or the palette, so that I see all of it in one place.
2. As a seller, I want the order page to show the ship-to address laid out as on a parcel, so that I can copy it without rearranging it.
3. As a seller, I want the order page to show digital sales too, so that it shows everything the buyer paid for.
4. As a seller, I want to mark an order shipped from its page, so that I don't go back to the table for it.
5. As a seller, I want to print a receipt for an order, so that the parcel says what's in it and a buyer who asks gets one.
6. As a seller, I want to save it as PDF, so that I can email it.
7. As a seller, I want to set my name, address and a footer, so that receipts say who they're from.

## Out of Scope

- Legally valid invoices: invoice numbers, VAT breakdown, credit notes for refunds.
- A one-click PDF export without the print dialog.
- A packing slip: the receipt goes in the parcel instead. Built in 02, then removed.

## Later

Deferred, not rejected. Build the receipt so these can reuse it.

- **Batch printing**: select order items in the Orders table and print one receipt per order, each on its own page, in one print dialog.
- **Label sheets**: address labels for the selected orders on sticker sheets, such as Avery's. A preset per product holds its columns, rows, label size, margins and gaps, driving a CSS grid, with a custom preset for other brands. A start position lets a half-used sheet be used up. Labels are always printed in batches, so they come with batch printing.
- **Receipt templates**: let a seller shape the receipt beyond the seller details, so they can make it meet their country's invoice rules themselves. How is undecided.

## To Verify

- Whether `window.print()` opens the print dialog in the Tauri webview on macOS and on Windows (issue 02). From Tauri's source: yes. On macOS Tauri routes it to the native print dialog, which needs the `core:webview:allow-print` permission; on Windows WebView2 handles it itself. Still to confirm by hand in the built app.
- Whether a mixed cart's digital sales share the physical order items' `payment_id`. Until then, a mixed cart may show as two orders: its physical order items, and its digital sales.
