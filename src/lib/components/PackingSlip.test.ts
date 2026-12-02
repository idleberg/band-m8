import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { SellerAddress } from '../appOwned';
import type { Order, OrderRow } from '../orders';
import PackingSlip from './PackingSlip.svelte';

/** An order item as the order page has it: a physical one unless `fields` say otherwise. */
function row(fields: Partial<OrderRow> = {}): OrderRow {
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

function order(items: OrderRow[]): Order {
	return {
		items,
		shipments: [],
		amounts: { subtotal: 61.5, shipping: 7.25, tax: 0, total: 68.75, discountCodes: [] },
	};
}

/** The order's amounts in any locale's format, or its currency. */
const prices = /61[.,]50|7[.,]25|68[.,]75|€/u;

/** The slip's text, without markup or runs of whitespace. */
function slipText(items: OrderRow[], sender?: SellerAddress) {
	const { body } = render(PackingSlip, { props: { order: order(items), sender } });

	return body
		.replaceAll(/<[^>]*>/gu, ' ')
		.replaceAll(/\s+/gu, ' ')
		.trim();
}

describe('packing slip', () => {
	it('shows the sender, ship-to address, date, payment ID and buyer note', () => {
		const text = slipText([row()]);

		expect(text).toContain('Difference Engine');
		expect(text).toContain('Ada Lovelace 12 Engine Lane NW1 London United Kingdom');
		expect(text).toContain('2026/11/01');
		expect(text).toContain('4242');
		expect(text).toContain('Please wrap it');
	});

	it('shows the seller address as the sender, with the band name when it has none', () => {
		const sender = {
			id: 1,
			label: 'Warehouse',
			name: 'Engine Records Ltd',
			address: '1 Analytical Row\nLondon',
			footer: 'Thank you!',
			is_default: true,
		};
		const text = slipText([row()], sender);

		expect(text).toContain('Engine Records Ltd 1 Analytical Row London Packing slip');
		expect(text).not.toContain('Warehouse');
		expect(text).not.toContain('Difference Engine');
		expect(text).not.toContain('Thank you');
		expect(slipText([row()], { ...sender, name: '' })).toContain(
			'Difference Engine 1 Analytical Row London Packing slip',
		);
	});

	it('lists each physical order item with its option, SKU and quantity', () => {
		const text = slipText([
			row(),
			row({
				sale_item_id: 2,
				item_name: 'Engine Tee by Ada',
				option: 'M',
				sku: 'TEE-M',
				quantity: 1,
			}),
		]);

		expect(text).toContain('Analytical LP (Black vinyl) Ada LP-BLK 3');
		expect(text).toContain('Engine Tee (M) Ada TEE-M 1');
	});

	it('leaves out prices and digital sales', () => {
		const text = slipText([
			row(),
			row({
				sale_item_id: 2,
				item_name: 'Analytical Download by Ada',
				sku: '',
				option: null,
				digital: true,
			}),
		]);

		expect(text).not.toContain('Analytical Download');
		expect(text).not.toMatch(prices);
	});

	it('leaves out the buyer note when there is none', () => {
		expect(slipText([row({ buyer_note: '' })])).not.toContain('Buyer note');
	});
});
