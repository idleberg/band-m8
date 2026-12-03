# 07: Avery 4782 preset

**What to build:** A second built-in sticker sheet, "Avery 4782 (DIN A4)": eight stickers of 97 × 67.7 mm. It shows in the sticker preview's template picker after Avery 3660. Its page margins and gaps come from Avery's published specs, since the size alone doesn't place the stickers. Where sources disagree, the ticket records both and asks instead of picking one. The last box needs a real sheet and a printer, so it's for a human.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human

- [x] Avery 4782's margins and gaps are looked up, with the sources noted
- [x] The picker lists "Avery 4782 (DIN A4)", and the pick is remembered like any other
- [x] Its eight slots all sit inside an A4 page, checked by the existing built-in test
- [ ] A test print on a real sheet puts every address inside its label (human)

## Sources

| Source                                                                                  | Top      | Left    | Gaps |
| --------------------------------------------------------------------------------------- | -------- | ------- | ---- |
| [Labelnation label table](https://www.red-bean.com/labelnation/label-dimensions.html)   | 12.98 mm | 8.01 mm | 0    |
| A4 arithmetic: 2 × 97 mm and 4 × 67.7 mm, centred                                       | 13.1 mm  | 8 mm    | 0    |

- Labelnation's row for 4782 is identical to its row for 3660. Its values are in twips: 736 for the top, 454 for the left and 443 for the right (7.81 mm).
- Retailers agree on 97 × 67.7 mm, 8 per A4 sheet, with a border all round ([office-discount](https://www.office-discount.de/avery-zweckform-etiketten-437848), [officeworld](https://www.officeworld.ch/de/avery-zweckform-etiketten-4782-97-x-677-mm-30-blatt-151492)).
- Avery's own template page, [vorlage-4782](https://www.avery-zweckform.com/vorlage-4782), returned 403 to automated fetches. Its die-cut drawing would settle the 0.12 mm difference.
- Asked and settled: 13.1 / 8 mm, the same as 3660, which has already passed a test print on a real sheet.
