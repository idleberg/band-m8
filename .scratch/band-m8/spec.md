# Band M8

Status: ready-for-agent

## Problem Statement

Bandcamp's own dashboard makes it slow for a seller to find an order, to see what still needs shipping across all their bands, and to keep track of what was sent where: Bandcamp accepts a carrier and tracking code when something is marked shipped, but never returns them. New orders only show up by email or by checking back.

## Solution

Band M8 is a desktop back office for Bandcamp sellers (Tauri and SvelteKit, see ADR 0001). It keeps a local copy of every band's orders and merch, so the Orders and Merch tables can be searched, filtered and sorted instantly, offline included. Marking order items shipped records a shipment (carrier, tracking code, tracking URL, ship date) in Band M8 and sends it to Bandcamp in one step. An order check runs on a chosen interval and sends a notification for each new paid order. A palette (⌘K / Ctrl+K) reaches any order, merch item, band or command by fuzzy matching, learning what you pick. It has its own Helvetic theme, set in Sofia Sans with ruled tables after Rinse M8's Swizz, in light and dark.

The data comes from Bandcamp's official seller API through `@nutriot/bandcamp-api`. Band M8 is that package's first real user, so gaps found in it are fixed upstream rather than worked around.

See `GLOSSARY.md` for the terms used here and `docs/adr/` for the decisions behind them.

## User Stories

1. As a seller, I want to connect with my Bandcamp API client ID and secret once, so that the app can read my bands' data.
2. As a seller, I want my credentials kept in the OS keychain, so that they aren't stored in plain text.
3. As a seller, I want all my bands, including a label's member bands, in one table with a band filter, so that I don't switch between them.
4. As a seller, I want every order item in one table, grouped by order, so that I can see what a buyer bought together.
5. As a seller, I want the Orders tab to open filtered to unshipped order items, so that I see my work first.
6. As a seller, I want a table search across buyer name and email, item, artist, SKU, address, buyer note and tracking code, so that I find an order from whatever I remember about it.
7. As a seller, I want filters for band, payment state, shipped, order date range and ship-to country, so that I can narrow the table.
8. As a seller, I want to sort by any column, so that I can order the table the way I need.
9. As a seller, I want the app to work offline from its local copy, so that I can look things up without a connection.
10. As a seller, I want to mark a whole order, or single order items of it, shipped with a carrier, tracking code and tracking URL, so that split shipments (pre-orders) work.
11. As a seller, I want to mark many orders shipped at once with the same carrier, so that shipping day is quick.
12. As a seller, I want the tracking details I entered kept and shown with the order, so that I can answer "where's my parcel?".
13. As a seller, I want a notification for each new paid order, checked at an interval I choose from 5 minutes to 12 hours, so that I don't have to check.
14. As a seller, I want the app to keep running in the tray or menu bar when I close the window, so that order checks continue.
15. As a seller, I want every merch item and option per shipping origin in one table, so that I see stock at a glance.
16. As a seller, I want to edit stock and SKUs, with a clear retry when a sale came in meanwhile, so that I don't overwrite real numbers.
17. As a seller, I want a palette that reaches any order, merch item, band or command, so that I can jump anywhere from the keyboard.
18. As a seller, I want the palette to learn which entry I pick for what I type, so that my abbreviations work after one use.
19. As a seller, I want daily backups and an export of what only Band M8 knows, so that losing the database doesn't lose my shipments.
20. As a seller, I want a quiet, helvetic look with dense, ruled tables, in light, dark or following the system, so that the data reads at a glance.
21. As a seller using assistive technology, I want the app to meet WCAG 2.2 AA, so that I can use all of it.

## Out of Scope

- Sales reports (a later version)
- Fan-side features: browsing, listening, collections
- More than one Bandcamp account
- Theme picker and custom themes (the theme layering is ready for them)
- Saved views, multi-column sort, cross-table search, user-defined palette aliases
- A system-wide palette hotkey, launching at login
- Cloud sync, currency conversion, languages other than English

## To Verify Against the Live API

- Whether `getOrders` without `start_time` returns the whole history
- How `updateQuantities` rejects an edit whose `quantity_sold` is out of date. The Merch tab doesn't depend on it: an edit stops itself when a re-sync shows the numbers changed (issue 06)
- Bandcamp's rate limits
- Whether a label's member bands need calls of their own
- Whether a client's grant ever expires or can be revoked. A client with an active grant gets no new token from its ID and secret ("multiple active grants"), so connecting again after Disconnect may fail (see issue 02).
