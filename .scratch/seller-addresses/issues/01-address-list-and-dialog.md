# 01: Seller addresses as a list with an edit dialog

**What to build:** In Settings, the seller addresses show as a plain list, one row each: the address label, a muted "default" marker on the default one, an Edit button and a red Delete button. The label and the marker no longer crowd each other or break out of the grid. Edit and Add address both open a dialog with the fields (label, name, address, footer), which move out of the settings page. Making an address the default is a "Default" checkbox in the dialog.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The settings page lists addresses with Edit and a red Delete per row, and no inline fields
- [ ] Long labels and the "default" marker stay inside the settings grid
- [ ] Add address and Edit open the same dialog; a new address starts with the first band's name as its name and an empty, required label
- [ ] An empty or duplicate label is refused with the reason shown in the dialog, and the form stays filled
- [ ] Ticking Default in the dialog makes that address the default; the checkbox is ticked and disabled for the current default
- [ ] Delete keeps its confirmation
- [ ] Esc, Cancel and the close button close the dialog, and focus returns to the button that opened it
