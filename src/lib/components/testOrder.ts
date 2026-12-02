import type { Order, OrderRow } from '../orders';

/** An order item as the order page has it: a physical one unless `fields` say otherwise. */
export function row(fields: Partial<OrderRow> = {}): OrderRow {
	return {
		order_date: '2026-11-01T10:12:00.000Z',
		sale_item_id: 1,
		payment_id: 4242,
		paypal_id: 'PAYPAL',
		payment_state: 'paid',
		sku: 'LP-BLK',
		item_name: 'Analytical LP by Ada',
		item_url: 'https://example.bandcamp.com/merch/item',
		artist: 'Ada',
		option: 'Black vinyl',
		quantity: 3,
		discount_code: null,
		sub_total: 61.5,
		tax: 0,
		shipping: 7.25,
		order_total: 68.75,
		currency: 'EUR',
		ship_from_country_name: 'Germany',
		buyer_name: 'Ada Lovelace',
		buyer_email: 'ada@example.org',
		buyer_phone: null,
		buyer_note: 'Please wrap it',
		ship_notes: '',
		ship_to_name: 'Ada Lovelace',
		ship_to_street: '12 Engine Lane',
		ship_to_street_2: null,
		ship_to_city: 'London',
		ship_to_state: '',
		ship_to_zip: 'NW1',
		ship_to_country: 'United Kingdom',
		ship_to_country_code: 'GB',
		ship_to_phone: '',
		ship_date: null,
		begins_shipping_on: '',
		band_id: 3,
		band: 'Difference Engine',
		shipment: null,
		digital: false,
		physical_items: 1,
		...fields,
	};
}

/** An order of `items`, with the amounts of one physical order item unless `amounts` say otherwise. */
export function order(items: OrderRow[], amounts: Partial<Order['amounts']> = {}): Order {
	return {
		items,
		shipments: [],
		amounts: {
			subtotal: 61.5,
			shipping: 7.25,
			tax: 0,
			total: 68.75,
			discountCodes: [],
			...amounts,
		},
	};
}
