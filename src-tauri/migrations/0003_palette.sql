-- App-owned data (ADR 0003): what was typed into the palette, trimmed and in lower case, and the key of the palette
-- entry then picked, such as `order:123`, so that entry ranks first the next time the same is typed.
CREATE TABLE learned_abbreviations (
	input TEXT PRIMARY KEY,
	entry TEXT NOT NULL
);
