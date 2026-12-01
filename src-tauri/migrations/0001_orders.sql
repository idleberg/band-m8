-- Mirrored data (ADR 0003): Bandcamp's, overwritten by a sync and dropped by "Delete all mirrored data".

-- `synced_at` is when the band's whole history was last fetched, NULL until its first sync
CREATE TABLE bands (
	band_id INTEGER PRIMARY KEY,
	name TEXT NOT NULL,
	subdomain TEXT NOT NULL,
	label_id INTEGER,
	synced_at TEXT
);

-- One row per order item, as `get_orders` returns it, with its dates in ISO 8601. The generated columns are what the
-- table filters and sorts by.
CREATE TABLE order_items (
	sale_item_id INTEGER PRIMARY KEY,
	band_id INTEGER NOT NULL,
	data TEXT NOT NULL,
	payment_id INTEGER GENERATED ALWAYS AS (data ->> 'payment_id'),
	order_date TEXT GENERATED ALWAYS AS (data ->> 'order_date'),
	payment_state TEXT GENERATED ALWAYS AS (data ->> 'payment_state'),
	ship_date TEXT GENERATED ALWAYS AS (data ->> 'ship_date'),
	ship_to_country TEXT GENERATED ALWAYS AS (data ->> 'ship_to_country'),
	ship_to_country_code TEXT GENERATED ALWAYS AS (data ->> 'ship_to_country_code'),
	buyer_name TEXT GENERATED ALWAYS AS (data ->> 'buyer_name'),
	item_name TEXT GENERATED ALWAYS AS (data ->> 'item_name'),
	quantity INTEGER GENERATED ALWAYS AS (data ->> 'quantity'),
	order_total REAL GENERATED ALWAYS AS (data ->> 'order_total')
);

-- The table search's index, one row per order item by `sale_item_id`. Trigram, so it finds any part of a word.
-- Derived from both kinds of data, and rebuilt after a sync.
CREATE VIRTUAL TABLE order_search USING fts5(text, tokenize = 'trigram');

-- App-owned data: only Band M8 holds it, so nothing that touches mirrored data writes here. Linked by Bandcamp IDs,
-- without foreign keys, since the mirrored rows can go away.
CREATE TABLE shipments (
	id INTEGER PRIMARY KEY,
	payment_id INTEGER NOT NULL,
	carrier TEXT,
	tracking_code TEXT,
	tracking_url TEXT,
	ship_date TEXT NOT NULL
);

CREATE TABLE shipment_items (
	shipment_id INTEGER NOT NULL REFERENCES shipments ON DELETE CASCADE,
	sale_item_id INTEGER NOT NULL,
	PRIMARY KEY (shipment_id, sale_item_id)
);
