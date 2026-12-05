-- Seller details per band gave way to seller addresses shared by all bands, before either was released
DROP TABLE seller_details;

-- App-owned data (ADR 0003): who receipts and packing slips are from, picked on the order page. The label tells them
-- apart and isn't printed; the name, address, note and fine print are, and can be left empty. Once any exists, one is
-- the default, which the order page picks until another is.
CREATE TABLE seller_addresses (
	id INTEGER PRIMARY KEY,
	label TEXT NOT NULL COLLATE NOCASE UNIQUE,
	name TEXT NOT NULL,
	address TEXT NOT NULL,
	note TEXT NOT NULL,
	fine_print TEXT NOT NULL,
	is_default INTEGER NOT NULL DEFAULT false
);
