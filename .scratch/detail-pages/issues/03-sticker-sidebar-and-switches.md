# 03: Sticker page sidebar, with switches

**What to build:** The sticker page's controls move out of the cramped bar into a sidebar on the right of the sheets.

- **Divider:** a light vertical border separates the sidebar from the sheets. It stops short of the top and bottom and fades out at both ends.
- **Scrolling:** the sidebar stays in place while the sheets scroll.
- **Order, top to bottom:**
  1. a large primary "Print sticker" button ("Print stickers" for several), with the printer icon
  2. a line with the template picker and its visible "Template" label
  3. a line with the "From" picker and its visible label
  4. a line with the Return address switch
  5. a line with the Logo switch, when the sender has a logo
- **Switch control:** a new toggle-switch style for checkboxes, which still behaves as a native checkbox and is announced as a switch.
- **Bug fix:** turning off Return address now actually removes it from the stickers. Today the setting is never handed to the sheet, so it changes nothing.

**Blocked by:** 02: Page bar with large buttons and breadcrumbs

**Status:** resolved

- [x] The sidebar layout, with its faded divider, is a shared style that other pages can use
- [x] Each of the template picker, the From picker and the switches sits on a line of its own, with visible labels
- [x] Print is at the top of the sidebar
- [x] The switch style is available app-wide, works by keyboard and shows its disabled state
- [x] Turning off Return address removes the seller address and logo from the printed stickers
- [x] Logo is disabled while Return address is off
- [x] Both settings are remembered as before
- [x] The sheets still print alone, without the sidebar
