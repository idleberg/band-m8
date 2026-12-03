# 08: Open template specification

**What to build:** A public specification of the sticker template format as JSON, so anyone can describe their own sticker sheet. It's written for people making a template, not for developers: every field, its unit (millimetres), whether it's required, its default, and the rules a file must meet. It includes a drawing of what margin, gap, padding and offset measure, a worked example, and how to calibrate with a test print. A JSON Schema comes with it so editors can check a file as it's written. Band M8 reads a template file with the same rules and says in plain words what's wrong with a file it refuses. The glossary defines **Sticker template**.

Fields, from the plan: `version` (1), `id` (lowercase letters, digits and hyphens), `name` (with the paper format, such as "Avery 3660 (DIN A4)"), `page` width and height, `sticker` width and height, `columns`, `rows`, `margin` top and left, and optional `gap` x and y (0), `padding` (6) and `offset` x and y (0).

**Blocked by:** 06: Templates carry padding and offset

**Status:** resolved

- [x] The specification and the JSON Schema are in the repo's docs, with tables aligned as the coding standards ask
- [x] A file missing a required field, with a size of 0 or less, a grid that isn't whole numbers, or stickers that overflow the page is refused, and the message names the field
- [x] Optional fields take their defaults
- [x] The specification's example passes both the schema and Band M8's reader, in one test, so the two can't drift apart
- [x] The glossary defines **Sticker template**, and **Sticker sheet** points to it
