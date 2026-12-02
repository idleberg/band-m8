-- App-owned data (ADR 0003): who a band's receipts and packing slips are from, set in Settings. A band without a row
-- prints with its own name. Any field can be left empty.
CREATE TABLE seller_details (
	band_id INTEGER PRIMARY KEY,
	name TEXT NOT NULL,
	address TEXT NOT NULL,
	footer TEXT NOT NULL
);
