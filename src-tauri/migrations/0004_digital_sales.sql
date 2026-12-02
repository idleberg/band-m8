-- Mirrored data (ADR 0003): digital album, track and bundle sales from the sales report, kept with the order items they
-- can share an order with. Only the order items `get_orders` returns can be shipped.
ALTER TABLE order_items ADD COLUMN digital INTEGER GENERATED ALWAYS AS (coalesce(data ->> 'digital', false));

-- So the next sync fetches every band's whole history once, digital sales included, rather than the last 90 days
UPDATE bands SET synced_at = NULL;
