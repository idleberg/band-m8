# 06: Copy and map controls on hover

**What to build:** Some order details on the order page show a small icon button while hovered or focused.

- **Copy:** the buyer's email, phone and the payment ID each get a copy button. The email and phone keep their own links.
- **Map:** the ship-to address is no longer a link. A compass button opens it in the chosen map service, as the link did, still without the recipient's name.
- **Copy helper:** a copy shows the usual "… copied to clipboard" toast. The copy helper the Orders tab and the palette each define for themselves becomes one shared helper.

**Blocked by:** 01: One icon set, from Feather; 05: Order details in a sidebar

**Status:** resolved

- [x] Copy buttons appear on hover and on keyboard focus, without shifting the layout
- [x] Each copy button is named for what it copies
- [x] Copying shows the toast, and a failure is reported like other errors
- [x] The ship-to address is plain text
- [x] Its compass button opens the map service with the address but not the name
- [x] The Orders tab, the palette and the order page share one copy helper
