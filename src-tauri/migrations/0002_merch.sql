-- Mirrored data (ADR 0003), replaced whole for each band a merch sync fetches.

-- One row per option at a shipping origin, or per merch item at an origin when it has no options. `option_id` is NULL
-- for a merch item without options, and `available` is NULL for one with unlimited stock.
CREATE TABLE merch (
	band_id INTEGER NOT NULL,
	package_id INTEGER NOT NULL,
	option_id INTEGER,
	origin_id INTEGER NOT NULL,
	title TEXT NOT NULL,
	album_title TEXT,
	option TEXT,
	sku TEXT,
	available INTEGER,
	sold INTEGER NOT NULL
);

-- `name` is the country, with the state in front where Bandcamp has one
CREATE TABLE shipping_origins (
	origin_id INTEGER PRIMARY KEY,
	band_id INTEGER NOT NULL,
	name TEXT NOT NULL
);
