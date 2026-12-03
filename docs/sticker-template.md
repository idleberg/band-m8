# Sticker template specification

A sticker template describes a sheet of blank address stickers, so Band M8 can print an address onto each one. It's a small JSON file you can write in any text editor. This page lists everything a template holds, the rules a file has to meet, and how to check your measurements with a test print.

Every measurement is in millimetres, written as a number with a decimal point, such as `38.1`.

## Example

A sheet of DIN A4 with 21 stickers of 63.5 × 38.1 mm, in 3 columns and 7 rows, with 2.5 mm between the columns:

```json
{
	"$schema": "https://raw.githubusercontent.com/idleberg/band-m8/main/docs/sticker-template.schema.json",
	"version": 1,
	"id": "a4-21-up",
	"name": "21 stickers, 63.5 × 38.1 mm (DIN A4)",
	"page": { "width": 210, "height": 297 },
	"sticker": { "width": 63.5, "height": 38.1 },
	"columns": 3,
	"rows": 7,
	"margin": { "top": 15.15, "left": 7.25 },
	"gap": { "x": 2.5, "y": 0 },
	"padding": 4,
	"offset": { "x": 0, "y": 0 }
}
```

The stickers fit the page. Across: 7.25 mm of margin, 3 stickers of 63.5 mm and 2 gaps of 2.5 mm end at 202.75 mm, inside the page's 210 mm. Down: 15.15 mm of margin and 7 stickers of 38.1 mm end at 281.85 mm, inside its 297 mm.

## Fields

| Field            | Required | Default | What it measures                                                                                 |
| ---------------- | -------- | ------- | ------------------------------------------------------------------------------------------------ |
| `version`        | yes      |         | The version of this specification: always `1`.                                                   |
| `id`             | yes      |         | What Band M8 knows the template by: lowercase letters, digits and hyphens, such as `avery-3660`. |
| `name`           | yes      |         | The name the template picker shows, with the paper format, such as `Avery 3660 (DIN A4)`.        |
| `page.width`     | yes      |         | The width of the sheet.                                                                          |
| `page.height`    | yes      |         | The height of the sheet.                                                                         |
| `sticker.width`  | yes      |         | The width of one sticker.                                                                        |
| `sticker.height` | yes      |         | The height of one sticker.                                                                       |
| `columns`        | yes      |         | How many stickers sit side by side.                                                              |
| `rows`           | yes      |         | How many stickers sit one below the other.                                                       |
| `margin.top`     | yes      |         | From the top edge of the sheet to the first row of stickers.                                     |
| `margin.left`    | yes      |         | From the left edge of the sheet to the first column of stickers.                                 |
| `gap.x`          | no       | 0       | The space between two stickers side by side.                                                     |
| `gap.y`          | no       | 0       | The space between two rows of stickers.                                                          |
| `padding`        | no       | 6       | The space inside each sticker that the address keeps clear of.                                   |
| `offset.x`       | no       | 0       | Moves every sticker to the right, or to the left below 0, for a printer that prints off.         |
| `offset.y`       | no       | 0       | Moves every sticker down, or up below 0.                                                         |
| `$schema`        | no       |         | Where the JSON Schema is, for editors. Band M8 skips it.                                         |

A field with a dot, such as `page.width`, is written inside its group: `"page": { "width": 210, "height": 297 }`.

## What the measurements mean

```text
←────────────────────────── page.width ──────────────────────────→
┌────────────────────────────────────────────────────────────────┐
│          ↕ margin.top                                          │
│          ┌──────────────────────┐    ┌──────────────────────┐  │
│←────────→│ ↕ padding            │←──→│                      │  │
│  margin  │   Jo Example         │ gap│                      │  │
│  .left   │   1 Sample Road      │ .x │                      │  │
│          │   Exampletown        │    │                      │  │
│          └──────────────────────┘    └──────────────────────┘  │
│               ↕ gap.y                                          │
│          ┌──────────────────────┐    ┌──────────────────────┐  │
│          │ ↕ sticker.height     │    │                      │  │
│          └──────────────────────┘    └──────────────────────┘  │
│          ←─── sticker.width ────→                              │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

Padding keeps the address clear of every edge of its sticker, not only the top. The offset isn't drawn: it moves every sticker together, margins and all, by the same amount. Measure margins from the sheet itself and leave the offset for what your printer adds; see [Calibrating with a test print](#calibrating-with-a-test-print).

## Rules

Band M8 refuses a file that breaks any of these, and says which field is wrong, such as “page.height” is missing.

- The file is JSON, saved with the `.json` extension.
- Every required field is there.
- Measurements are numbers, not text: `210`, not `"210"` or `"210 mm"`.
- Page and sticker sizes are more than 0.
- Margins, gaps and padding are 0 or more. An offset can be below 0.
- `columns` and `rows` are whole numbers, 1 or more.
- `version` is `1`.
- `id` holds only lowercase letters, digits and hyphens.
- `name` isn't empty.
- No other fields. A misspelt field, such as `paddng`, is refused instead of skipped, so a typo can't quietly fall back to a default.
- The stickers fit the page. Across, `margin.left` + `offset.x` + `columns` × `sticker.width` + (`columns` − 1) × `gap.x` is at most `page.width`. Down, the same with `margin.top`, `offset.y`, `rows`, `sticker.height`, `gap.y` and `page.height`. The offset can't move them past the top or left edge either.

## Checking a file as you write it

[sticker-template.schema.json](sticker-template.schema.json) is a JSON Schema of these rules. Editors such as Visual Studio Code read the `$schema` line at the top of the example and mark mistakes as you type. The schema can't check that the stickers fit the page; Band M8 checks that when it reads the file.

## Calibrating with a test print

Measurements from a manufacturer's website are often a fraction of a millimetre off, and printers shift what they print. A test print on plain paper costs no stickers:

1. Print a sheet of stickers onto plain paper. In the print dialog, set the scale to 100% or “Actual size”, never “Fit to page”.
2. Lay the print on a sticker sheet and hold both up to a window or a lamp.
3. Look at where the addresses sit inside the stickers.
   - **Every address is off by the same amount, in the same direction:** your printer prints off. Set the offset to make up for it: addresses 1.5 mm too far right need an `offset.x` of `-1.5`, addresses 2 mm too high an `offset.y` of `2`.
   - **The addresses drift further off from one sticker to the next:** a sticker size or gap is wrong. Measure ten stickers in a row with a ruler and divide by ten, which is more exact than measuring one.
   - **An address touches the edge of its sticker:** raise the padding.
4. Change the file, import it again, and print another test until every address sits inside its sticker.
