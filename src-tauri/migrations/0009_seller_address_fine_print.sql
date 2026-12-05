-- Small print at the foot of a receipt, such as the registered office, and can be left empty
ALTER TABLE seller_addresses ADD COLUMN fine_print TEXT NOT NULL DEFAULT '';
