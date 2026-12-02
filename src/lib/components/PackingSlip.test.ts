import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { SellerAddress } from '../appOwned';
import type { OrderRow } from '../orders';
import PackingSlip from './PackingSlip.svelte';
import { order, row } from './testOrder';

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
