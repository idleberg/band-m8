# Band M8

A desktop back office for Bandcamp sellers: label and artist accounts working through their orders, merch and sales, with better search, filtering and sorting than Bandcamp's own dashboard. It is not a fan-side client for browsing, listening or a collection.

## Language

### Selling

**Band**:
An artist or label account the API credentials reach, including a label's member bands. Every band appears together in every table.
_Avoid_: Artist, label, account

**Order**:
Everything a buyer bought in one payment.
_Avoid_: Purchase, transaction, sale, payment

**Order item**:
One line of an order: a single item, with its quantity and option, and what a row of the orders table shows. A physical one gets shipped; a digital sale doesn't.
_Avoid_: Line item, sale item, order line

**Digital sale**:
An order item with nothing to ship: an album or track download, from the sales report. Shows in Orders with "—" under Shipped, and is never marked shipped.
_Avoid_: Download, digital order, digital item

**Order page**:
The page showing one whole order: its buyer, ship-to address, every order item, digital sales included, its amounts and its shipments. Opened from an order item in the Orders table or from the palette; going back returns to the table as it was left.
_Avoid_: Order details, order view, order screen

**Receipt**:
The one-page printout for an order, for the parcel or a buyer who asks: its seller address, the buyer and ship-to address, order date, payment ID as its reference, every order item, digital sales included, with option, quantity and price, the order's amounts, and the seller address's note and fine print. Receipt-style, not an invoice: no invoice number, since Band M8 can't produce a valid invoice for every seller's country. An order of only digital sales gets one without an address. Printed, or saved as PDF, from its preview through the system print dialog.
_Avoid_: Invoice, bill, proof of purchase, packing slip, delivery note

**Preview**:
The receipt shown at paper size in the window before it's printed, light in either appearance, since the print dialog's thumbnail is too small to judge it. Opened on a page of its own with the order page's Print receipt button, or for every ticked order at once with Print receipts in Orders, each receipt printing on a page of its own. Back returns to where it was opened; Print opens the print dialog with the receipts alone.
_Avoid_: Print preview, proof

**Sticker**:
One label printed with an order's ship-to address, to stick on the parcel. One per order, however many order items it has.
_Avoid_: Label, address label

**Sticker sheet**:
The page of blank adhesive stickers, such as Avery Zweckform 3660, that stickers are printed onto. Its sticker template sets its size, grid and margins. Printing can start at a chosen slot, to reuse a partly used sheet.
_Avoid_: Label sheet

**Sticker template**:
The measurements of one kind of sticker sheet, in millimetres: its page and sticker size, its columns and rows, its margins, and the gaps, padding and offset that are optional. Built in, such as Avery 3660, or written by anyone as a JSON file to the specification in `docs/sticker-template.md`.
_Avoid_: Label template, layout, preset, format

**Shipment**:
App-owned record of a parcel sent for one or more order items of an order: carrier, tracking code, tracking URL and ship date. An order item shipped directly on bandcamp.com is shipped but has no shipment.
_Avoid_: Tracking, delivery, parcel

**Seller address**:
App-owned record of who receipts are from: a label, unique and not printed, and a name, an address and a free-text note, such as a tax note, a thank-you or terms, and fine print printed small at the foot of a receipt, such as the registered office, any of which can be left empty. Shared by all bands and kept in Settings, where one is the default. Picked on the sticker and receipt pages, which remember the pick for each band and prints the band's name for an empty name.
_Avoid_: Seller details, business details, company details, letterhead

**Merch item**:
A physical item a band sells, such as a record or a T-shirt, with its price and stock.
_Avoid_: Package, product, article

**Option**:
A choice within a merch item, such as a size or colour, with its own SKU and stock.
_Avoid_: Variant, size, flavour

**Shipping origin**:
A place a band ships merch from. Stock is counted per shipping origin.
_Avoid_: Warehouse, location, origin

### Tables

**Table search**:
The search box above a table, narrowing its rows to those containing what was typed. Exact, not fuzzy, unlike the palette.
_Avoid_: Search, find, quick filter

**Filter**:
A fixed control above a table, such as band or shipped, that narrows its rows by one column.
_Avoid_: Facet, refinement

**Flyout**:
The menu holding a table row's less common actions, so a row shows at most three buttons.
_Avoid_: Row menu, context menu, overflow menu

### Palette

**Palette**:
The quick-access field, opened with ⌘K / Ctrl+K, that finds any order, merch item, band or command by fuzzy matching.
_Avoid_: Command palette, launcher, quick open, search

**Palette entry**:
One thing the palette can find: an order, a merch item, a band or a command.
_Avoid_: Result, item, hit

**Subject**:
The palette entry picked first, which the next step acts on.
_Avoid_: Target, selection, object

**Palette action**:
Something that can be done to a subject, such as mark shipped or copy buyer email. Every subject has a default action, which opens it.
_Avoid_: Verb, operation, command

**Command**:
A palette entry that acts on its own, without a subject, such as sync or toggle appearance.
_Avoid_: Action, palette action

**Scope prefix**:
A few characters at the start of the palette's input that limit it to one kind of palette entry: `>` commands, `o:` orders, `m:` merch items, `b:` bands.
_Avoid_: Filter, mode, sigil

**Learned abbreviation**:
What was typed into the palette, remembered with the palette entry then picked, so that entry ranks first the next time the same is typed. App-owned data.
_Avoid_: Alias, shortcut, history

### Data

**Mirrored data**:
Data copied from Bandcamp, which stays its source of truth. A sync overwrites it, and it can always be rebuilt from Bandcamp.
_Avoid_: Cache, remote data, synced data

**App-owned data**:
Data only Band M8 holds, such as a tracking URL, attached to mirrored data by its Bandcamp ID. A sync never changes or deletes it.
_Avoid_: Local data, notes, metadata, extras

**Sync**:
Fetching from Bandcamp to refresh mirrored data: everything on the first run, then every unshipped order item plus the last 90 days. Runs on launch and on request.
_Avoid_: Refresh, update, import

**Order check**:
A light sync run on the interval set in Settings, fetching only orders newer than the newest one known. Notifies about new paid orders. Never notifies during a sync or a full resync.
_Avoid_: Poll, refresh, background sync

**Full resync**:
A sync that fetches the whole history again, started from Settings.
_Avoid_: Rebuild, reset

**Orphan**:
App-owned data whose mirrored counterpart Bandcamp no longer returns. Kept, and listed in Settings, where each can be deleted.
_Avoid_: Dangling, stale, deleted

**Backup**:
A copy of the whole database, made on launch once a day. The last 7 are kept.
_Avoid_: Snapshot, export

**Export**:
The app-owned data as a JSON file, saved from Settings and imported there again.
_Avoid_: Backup, dump, order export

**Order export**:
Every order item of one kind, all, physical or digital, with its band and latest shipment, saved from the palette's Export orders wherever the save dialog says. The Orders table's filters don't apply. Read by other tools, never imported.
_Avoid_: Export, report, download

**Demo mode**:
Band M8 running on recorded sample data, to try it without Bandcamp API credentials. Entered with Try the demo on the welcome view, and kept across restarts until Exit demo on the yellow bar every page shows, which returns to the welcome view. Nothing is sent to Bandcamp and the keychain is never touched. Its data and last check are kept apart from the real ones, in a database of its own, shared with dev mode, without backups.
_Avoid_: Sandbox, trial, test mode, guest mode

### Look

**Theme**:
The named look, a stylesheet on top of Base. Band M8 has one, Helvetic: Sofia Sans with ruled tables, after Rinse M8's Swizz. It replaced Graphix, carried over from Rinse M8.
_Avoid_: Style, skin

**Base**:
The plain styles every theme builds on. Not a theme itself.
_Avoid_: Default theme

**Appearance**:
Light, dark, or following the system. Independent of the theme.
_Avoid_: Theme, colour scheme, mode
