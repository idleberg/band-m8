# 06: Templates carry padding and offset

**What to build:** A sticker template gets two more measurements, both in millimetres. **Padding** is the safe area inside each sticker that text keeps clear of; today it's a fixed 6mm. **Offset** shifts every sticker on the sheet by x and y, so a printer that prints a little off can be corrected without touching the margins. Padding defaults to 6 and offset to 0/0, so Avery 3660 prints exactly as it does now.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] A template's padding sets the space between a sticker's edge and its text
- [x] A template's offset moves every sticker by the same x and y
- [x] Without either, the sticker sheet prints as before
- [x] Every built-in template still has every slot inside the page, offset included
- [x] Tests cover offset in the slot arithmetic and padding in the sheet's markup
