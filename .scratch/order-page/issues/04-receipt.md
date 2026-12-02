# 04: Receipt

**What to build:** A "Receipt" button on the order page opens the print dialog with a receipt for the order, printed and saved as PDF the same way as the packing slip:

- the band's seller details at the top: name and address
- the buyer's name and address
- the order date, and the payment ID as its reference
- every order item, digital sales included, with option, quantity and price
- subtotal, shipping, tax, discount code and total, in the order's currency
- the seller details' footer

It's titled "Receipt", not "Invoice", and has no invoice number (see the spec's Out of Scope). An order with only digital sales gets a receipt without an address when there isn't one.

The packing slip shows the band's seller details as its sender too. Without seller details, both print as before, with the band's name.

**Blocked by:** 02, 03

**Status:** resolved

- [x] The Receipt button prints a receipt with every field listed above
- [x] It's titled "Receipt" and has no invoice number
- [x] An order with only digital sales gets a receipt
- [x] The packing slip shows the seller details as its sender
- [x] Without seller details, the receipt and packing slip show the band's name
- [x] The glossary defines **Receipt**
