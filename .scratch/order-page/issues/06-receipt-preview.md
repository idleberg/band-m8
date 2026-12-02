# 06: Preview a receipt before printing

**What to build:** The order page's "Receipt" button opens a preview view instead of the print dialog, because the thumbnail in the macOS print dialog is too small to judge the page:

- the receipt shown at paper size, in light colours whatever the appearance
- a Back button, which returns to the order page
- a Print button, which opens the print dialog with only the receipt in it, as in 04, without the buttons
- the seller address picked on the order page carries over to the preview, so the receipt shows the same sender

The order page no longer prints the receipt itself. An order with only digital sales previews a receipt without an address. The glossary defines **Preview**.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The Receipt button opens a preview of the receipt
- [ ] The preview is readable at full size in light and dark appearance
- [ ] Back returns to the order page
- [ ] Print opens the print dialog with the receipt alone, without the buttons
- [ ] The preview shows the seller address picked on the order page
- [ ] An order with only digital sales previews a receipt without an address
- [ ] The glossary defines **Preview**
