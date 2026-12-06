# 05: Western (Windows-1252) encoding for CSV

**What to build:** The export dialog gains an **Encoding** choice for CSV: Unicode (the default, UTF-8 with a BOM) or Western (Windows-1252), for older Excel versions and accounting tools that can't read Unicode. Like the separator, it shows only for CSV and is remembered. In Western, a character Windows-1252 can't hold becomes `?`. No new dependency: Windows-1252 is Latin-1 plus a small table for its 32 extra characters.

**Blocked by:** 04: Export orders as CSV

**Status:** ready-for-agent

- [ ] Encoding shows for CSV only, defaults to Unicode, and is remembered
- [ ] A Western file has no BOM, and its characters are Windows-1252 bytes
- [ ] Encoding is covered by a test: the UTF-8 BOM, `€` as 0x80, `ü` as 0xFC, and an unmappable character as `?`
