import { expect, it } from 'vitest';
import { anonymize } from './anonymize';

const buyer = {
	buyer_name: 'Jane Real',
	buyer_email: 'jane@real.example',
	buyer_phone: '+49 30 1234567',
	buyer_note: 'Please sign it, Jane',
	ship_notes: 'Leave with neighbour at no. 5',
	ship_to_name: 'Jane Real',
	ship_to_street: 'Realstraße 12',
	ship_to_street_2: 'Hinterhaus',
	ship_to_city: 'Berlin',
	ship_to_state: 'BE',
	ship_to_zip: '10115',
	ship_to_phone: '+49 30 1234567',
	ship_to_country: 'Germany',
	ship_to_country_code: 'DE',
	paypal_id: '9XY12345AB678901C',
};

const items = [
	{ ...buyer, sale_item_id: 1, payment_id: 10, item_name: 'LP', sku: 'LP-1' },
	{ ...buyer, sale_item_id: 2, payment_id: 10, item_name: 'Shirt', sku: 'TS-1' },
	{
		...buyer,
		sale_item_id: 3,
		payment_id: 11,
		buyer_name: 'Ana Other',
		buyer_email: 'ana@other.example',
		buyer_phone: null,
		ship_to_street_2: null,
	},
];

it('replaces every buyer detail', () => {
	const json = JSON.stringify(anonymize(items));

	for (const value of [
		'Jane',
		'jane@real.example',
		'1234567',
		'Realstraße',
		'Hinterhaus',
		'Berlin',
		'10115',
		'neighbour',
		'9XY12345AB678901C',
		'Ana',
	]) {
		expect(json).not.toContain(value);
	}
});

it('gives the same buyer the same stand-in, and another buyer another', () => {
	const [first, second, third] = anonymize(items);

	expect(first?.buyer_name).toBe(second?.buyer_name);
	expect(first?.buyer_email).toBe(second?.buyer_email);
	expect(third?.buyer_email).not.toBe(first?.buyer_email);
});

it("replaces the sales report's buyer details, and keeps the IDs that link a row to its order", () => {
	const [row] = anonymize([
		{
			...buyer,
			bandcamp_transaction_id: 10,
			bandcamp_transaction_item_id: 1,
			item_type: 'package',
			paypal_transaction_id: '9XY12345AB678901C',
			country: 'Germany',
			country_code: 'DE',
			region_or_state: 'Brandenburg',
			city: 'Potsdam',
		},
	]);
	const json = JSON.stringify(row);

	for (const value of [
		'Jane',
		'jane@real.example',
		'Realstraße',
		'9XY12345AB678901C',
		'Brandenburg',
		'Potsdam',
	]) {
		expect(json).not.toContain(value);
	}

	expect(row).toMatchObject({
		bandcamp_transaction_id: 10,
		bandcamp_transaction_item_id: 1,
		country: 'Germany',
		country_code: 'DE',
	});
});

it('keeps what the tables need, and keeps missing details missing', () => {
	const [first, , third] = anonymize(items);

	expect(first).toMatchObject({
		sale_item_id: 1,
		payment_id: 10,
		item_name: 'LP',
		sku: 'LP-1',
		ship_to_country: 'Germany',
		ship_to_country_code: 'DE',
	});
	expect(third?.buyer_phone).toBeNull();
	expect(third?.ship_to_street_2).toBeNull();
});
