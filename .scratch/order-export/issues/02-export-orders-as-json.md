# 02: Export orders as JSON from the palette

**What to build:** A palette command, "Export orders", opens an export dialog. There is no button in Orders. The dialog offers:

- **Order items**: All (the default, every time it opens), Physical or Digital
- **Format**: JSON only for now; CSV comes later

Export writes every order item in the database of the chosen kind. The Orders table's filters and selection don't apply. Each order item carries every field, its band and its latest shipment. The physical-item count, which only the table uses, is left out. The file goes to Downloads as `band-m8-orders-<hash>.json`, with `<hash>` as in 01. A toast confirms it, and the dialog closes. A failure shows in the dialog, like the shipment dialog's.

GLOSSARY gains **Order export**, kept apart from **Export**, which stays the app-owned data from Settings. Each lists the other under _Avoid_.

**Blocked by:** 01: Name the file a Settings export saves

**Status:** ready-for-agent

- [ ] "Export orders" appears among the palette's commands and opens the export dialog
- [ ] The dialog opens on All every time
- [ ] All, Physical and Digital each export exactly those order items, regardless of the Orders table's filters
- [ ] The JSON file holds every field of each order item, its band and its shipment, without the physical-item count
- [ ] The file lands in Downloads as `band-m8-orders-<hash>.json`, and a toast says so
- [ ] Esc and Cancel close the dialog and give focus back
- [ ] Building the export from order items is covered by a test
- [ ] GLOSSARY has **Order export**, and it is distinguished from **Export**
