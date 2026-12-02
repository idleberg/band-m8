import type Bandcamp from '@nutriot/bandcamp-api';
import { describe, expect, it } from 'vitest';
import {
	type AppOwned,
	deleteLearnedAbbreviation,
	deleteSellerDetails,
	deleteShipment,
	exportAppOwned,
	importAppOwned,
	orphans,
	saveSellerDetails,
	sellerDetails,
} from './appOwned';
import {
	type Call,
	deleteMirrored,
	listOrderItems,
	markShipped,
	type OrderItem,
	sync,
} from './orders';
import { Palette, type PaletteEntry } from './palette';
import { database } from './testing';

/** An order item with only what the database looks at. */
const item = (sale_item_id: number, payment_id: number) =>
	({
		sale_item_id,
		payment_id,
		order_date: '01 Nov 2026 10:12:00 GMT',
		ship_date: null,
		payment_state: 'paid',
	}) as OrderItem;

/** Bandcamp with one band selling `items`, accepting every "mark shipped". */
function bandcamp(items: OrderItem[]): Call {
	const api = {
		getMyBands: () => Promise.resolve({ bands: [{ band_id: 1, name: 'Band', subdomain: 'band' }] }),
		getOrders: () => Promise.resolve({ success: true, items }),
		getSalesReport: () => Promise.resolve({ report: [] }),
		updateShipped: () => Promise.resolve({ success: true }),
	};

	return (<T>(request: (api: Bandcamp, token: string) => Promise<T>) =>
		request(api as unknown as Bandcamp, 'token')) as Call;
}

const entry = (key: string) => ({ key }) as PaletteEntry;

/** A synced database with two shipments, one of them split, two learned abbreviations and seller details. */
async function seeded() {
	const db = database();
	const call = bandcamp([item(1, 10), item(2, 10), item(3, 20)]);

	await sync(db, call);
	await markShipped(db, call, [{ paymentId: 10, saleItemIds: [1], trackingCode: 'A1' }], {
		carrier: 'DHL',
		shipDate: '2026-11-02',
		notify: false,
	});
	await markShipped(db, call, [{ paymentId: 20, trackingUrl: 'https://track.example/B2' }], {
		shipDate: '2026-11-03',
		notify: false,
	});

	const palette = new Palette();

	await palette.learn(db, 'ann', entry('order:10'));
	await palette.learn(db, 'sy', entry('command:sync'));
	await saveSellerDetails(db, {
		band_id: 1,
		name: 'Band Ltd',
		address: '1 High St',
		footer: 'Thanks!',
	});

	return { db, call };
}

describe('seller details', () => {
	const details = { band_id: 1, name: 'Band Ltd', address: '1 High St\nLondon', footer: '' };

	it('are kept through a sync, a full resync and deleting mirrored data', async () => {
		const { db, call } = await seeded();

		await saveSellerDetails(db, details);
		await saveSellerDetails(db, { ...details, footer: 'Thank you!' });
		await sync(db, call);
		await sync(db, call, { full: true });
		await deleteMirrored(db);

		expect(await sellerDetails(db)).toEqual([{ ...details, footer: 'Thank you!' }]);
	});
});

describe('export and import', () => {
	it('restores the shipments, learned abbreviations and seller details into an empty database', async () => {
		const { db } = await seeded();
		const exported = await exportAppOwned(db);
		const empty = database();

		await importAppOwned(empty, JSON.stringify(exported));

		expect(await exportAppOwned(empty)).toEqual(exported);
		expect(exported).toEqual({
			version: 2,
			shipments: [
				{
					payment_id: 10,
					sale_item_ids: [1],
					carrier: 'DHL',
					tracking_code: 'A1',
					tracking_url: null,
					ship_date: '2026-11-02',
				},
				{
					payment_id: 20,
					sale_item_ids: [3],
					carrier: null,
					tracking_code: null,
					tracking_url: 'https://track.example/B2',
					ship_date: '2026-11-03',
				},
			],
			learned_abbreviations: [
				{ input: 'ann', entry: 'order:10' },
				{ input: 'sy', entry: 'command:sync' },
			],
			seller_details: [{ band_id: 1, name: 'Band Ltd', address: '1 High St', footer: 'Thanks!' }],
		});
	});

	it('imports an export from before seller details', async () => {
		const { db } = await seeded();
		const { seller_details: _, ...exported } = await exportAppOwned(db);
		const empty = database();

		await importAppOwned(empty, JSON.stringify({ ...exported, version: 1 }));

		expect(await exportAppOwned(empty)).toEqual({ ...exported, seller_details: [] });
	});

	it('shows imported shipments with their order items, found by their tracking codes', async () => {
		const { db, call } = await seeded();
		const restored = database();

		await sync(restored, call);
		await importAppOwned(restored, JSON.stringify(await exportAppOwned(db)));

		const found = await listOrderItems(restored, { search: 'A1' });

		expect(found.map((row) => [row.sale_item_id, row.shipment?.carrier])).toEqual([[1, 'DHL']]);
	});

	it('adds nothing when imported again, and keeps what was learned or set since', async () => {
		const { db } = await seeded();
		const exported = await exportAppOwned(db);
		const changed = { band_id: 1, name: 'Band GmbH', address: '', footer: '' };

		await new Palette().learn(db, 'ann', entry('command:sync'));
		await saveSellerDetails(db, changed);
		await importAppOwned(db, JSON.stringify(exported));

		const after = await exportAppOwned(db);

		expect(after.shipments).toEqual(exported.shipments);
		expect(after.learned_abbreviations).toContainEqual({ input: 'ann', entry: 'command:sync' });
		expect(after.seller_details).toEqual([changed]);
	});

	/** A valid export whose first shipment has `change` applied. */
	const withShipment = (valid: AppOwned, change: object) =>
		JSON.stringify({ ...valid, shipments: [{ ...valid.shipments[0], ...change }] });

	it.each<[string, (valid: AppOwned) => string]>([
		['a file that is not JSON', () => 'version: 1'],
		['something else', () => JSON.stringify({ orders: [] })],
		['a later version', (valid) => JSON.stringify({ ...valid, version: 3 })],
		[
			'seller details without an address',
			(valid) =>
				JSON.stringify({ ...valid, seller_details: [{ band_id: 1, name: 'Band', footer: '' }] }),
		],
		[
			'a tracking URL that is not a web link',
			(valid) => withShipment(valid, { tracking_url: 'javascript:alert(1)' }),
		],
		['a shipment without order items', (valid) => withShipment(valid, { sale_item_ids: [] })],
		[
			'an order item twice in one shipment',
			(valid) => withShipment(valid, { sale_item_ids: [1, 1] }),
		],
		['a ship date that is not a date', (valid) => withShipment(valid, { ship_date: 'yesterday' })],
	])('refuses %s, and imports nothing', async (_, file) => {
		const { db } = await seeded();
		const empty = database();

		await expect(importAppOwned(empty, file(await exportAppOwned(db)))).rejects.toThrow(
			"This file isn't a Band M8 export",
		);
		expect(await exportAppOwned(empty)).toEqual({
			version: 2,
			shipments: [],
			learned_abbreviations: [],
			seller_details: [],
		});
	});
});

describe('orphans', () => {
	/** The seeded database after Bandcamp stopped returning order 20 and band 7, with abbreviations learned for an order
	 * and a command that are gone. */
	async function orphaned() {
		const { db } = await seeded();
		const palette = new Palette();

		await palette.learn(db, 'gone', entry('order:99'));
		await palette.learn(db, 'old', entry('command:removed'));
		await saveSellerDetails(db, { band_id: 7, name: 'Old Band', address: '', footer: '' });
		await deleteMirrored(db);
		await sync(db, bandcamp([item(1, 10), item(2, 10)]));

		return db;
	}

	it('lists shipments whose order items are gone, abbreviations whose entry is, and seller details whose band is', async () => {
		const found = await orphans(await orphaned());

		expect(found.shipments.map((shipment) => shipment.payment_id)).toEqual([20]);
		expect(found.learnedAbbreviations).toEqual([
			{ input: 'gone', entry: 'order:99' },
			{ input: 'old', entry: 'command:removed' },
		]);
		expect(found.sellerDetails).toEqual([
			{ band_id: 7, name: 'Old Band', address: '', footer: '' },
		]);
	});

	it('lists none until a sync has filled the mirror, so deleting mirrored data orphans nothing', async () => {
		const db = await orphaned();

		await deleteMirrored(db);

		expect(await orphans(db)).toEqual({
			shipments: [],
			learnedAbbreviations: [],
			sellerDetails: [],
		});
	});

	it('deletes one orphan at a time, and nothing else', async () => {
		const db = await orphaned();
		const [shipment] = (await orphans(db)).shipments;

		await deleteShipment(db, shipment?.id as number);
		await deleteLearnedAbbreviation(db, 'gone');
		await deleteSellerDetails(db, 7);

		const kept = await exportAppOwned(db);

		expect(await orphans(db)).toEqual({
			shipments: [],
			learnedAbbreviations: [{ input: 'old', entry: 'command:removed' }],
			sellerDetails: [],
		});
		expect(kept.shipments.map((left) => left.payment_id)).toEqual([10]);
		expect(kept.learned_abbreviations.map((learned) => learned.input)).toEqual([
			'ann',
			'old',
			'sy',
		]);
		expect(kept.seller_details.map((details) => details.band_id)).toEqual([1]);
	});
});
