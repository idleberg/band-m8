# 02: Logo on a seller address

**What to build:** A seller address can have a logo. The address dialog gets a logo field to choose an image file, preview it and remove it again. The receipt prints the logo at the right edge of the paper, as tall as the sender block (the address's name and address) beside it. An address without a logo prints as before.

**Blocked by:** 01 (Seller addresses as a list with an edit dialog)

**Status:** ready-for-agent

**Decisions:**

- Formats: SVG and PNG only
- Storage: the image is a file in the app's data folder, with its path kept in the database next to the address
- Still open for the implementer: a size cap, and whether the logo travels with the address export and import (`ExportedSellerAddress`); default to leaving it out of the export unless that is trivial

**Acceptance criteria:**

- [ ] The address dialog lets the user choose an SVG or PNG image, shows a preview, and removes it
- [ ] The logo is remembered with the address and survives a restart
- [ ] The receipt shows the logo on the right side of the paper, matching the height of the sender address, keeping its aspect ratio
- [ ] The logo also appears in the receipt preview and in the printed or saved PDF
- [ ] An address without a logo prints exactly as before
- [ ] Any other file type, or an unreadable file, is refused with the reason shown in the dialog, and the form stays filled
- [ ] Removing a logo or deleting an address deletes its file from the data folder
- [ ] A test covers the receipt with and without a logo
