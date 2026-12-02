# 01: Confirm destructive actions in Settings

**What to build:** Like in Rinse M8, every action that deletes data or permanently changes state asks first. A confirmation dialog, ported from Rinse M8, shows a title, a question and two buttons: the action (such as "Delete") and "Cancel". Cancel has focus when it opens, so an accidental Enter does nothing. Esc and [×] decline, and focus goes back to the button that opened it. Only one question shows at a time.

These actions ask first:

- Disconnect, which says the client ID and secret have to be entered again
- Delete a seller address, naming its label
- Delete all mirrored data, which says a full resync fetches it again
- Delete an orphan shipment or learned abbreviation, naming it

Left as they are: Mark shipped and Edit stock/SKU, whose form dialog is already the check; Full resync, which only fetches; Import, which only adds; Make default, which can be undone.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] Each action listed above opens the confirmation dialog, and only the confirming button carries it out
- [ ] Cancel, Esc and [×] leave everything as it was, and focus returns to the opener
- [ ] A test covers confirming, declining, and declining a second question while one is showing
