# 04: Export orders as CSV

**What to build:** The export dialog's **Format** gains CSV. When it is picked, a **Separator** choice shows: Comma or Semicolon. Its default follows the host's region, the way Excel and Numbers decide: a decimal comma means Semicolon. With Semicolon, amounts are written with a decimal comma, so a spreadsheet reads them as numbers.

The file:

- has one header row of field names, in the schema's order, so CSV, JSON and schema agree
- puts the shipment in columns of its own: carrier, tracking code, tracking URL and ship date
- writes empty fields as empty cells
- quotes per RFC 4180 and ends lines with CRLF
- is UTF-8 with a BOM, so Excel shows umlauts correctly
- puts a leading `'` before a text cell starting with `=`, `+`, `-`, `@`, a tab or a carriage return, so a buyer's note can't run as a formula. Numbers are left alone, negative ones included

It saves to Downloads as `band-m8-orders-<hash>.csv`. The chosen format and separator are remembered. Order items still opens on All.

**Blocked by:** 03: JSON Schema for the order export

**Status:** ready-for-agent

- [ ] Picking CSV shows the separator choice; picking JSON hides it
- [ ] The separator defaults to Semicolon on a host with a decimal comma, and to Comma otherwise
- [ ] Format and separator are remembered across openings and restarts; Order items is not
- [ ] With Semicolon, amounts use a decimal comma
- [ ] Cells holding the separator, quotes or line breaks are quoted, and quotes doubled
- [ ] Formula-like text cells are guarded; negative numbers are not
- [ ] The file opens in Numbers and Excel with umlauts intact and amounts as numbers
- [ ] Writing CSV is covered by a test: quoting, decimal mark, empty cells, the formula guard and the shipment columns
