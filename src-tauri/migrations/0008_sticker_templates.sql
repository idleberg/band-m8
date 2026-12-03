-- App-owned data (ADR 0003): sticker templates imported in Settings, as read from their file with the defaults filled
-- in. Listed in the sticker preview after the built-in ones, whose ids they can't take.
CREATE TABLE sticker_templates (
	id TEXT PRIMARY KEY,
	template TEXT NOT NULL
);
