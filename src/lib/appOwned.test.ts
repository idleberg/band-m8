import type Bandcamp from '@nutriot/bandcamp-api';
import { describe, expect, it } from 'vitest';
import {
	type AppOwned,
	deleteLearnedAbbreviation,
	deleteSellerAddress,
	deleteShipment,
	exportAppOwned,
	importAppOwned,
	makeDefaultAddress,
	orphans,
	type SellerAddress,
	saveSellerAddress,
	sellerAddresses,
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
import { importedTemplates, importTemplate } from './stickers';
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

/** A seller address with nothing but its label. */
const address = (label: string) => ({ label, name: '', address: '', footer: '', fine_print: '' });

/** The labels of the seller addresses, the default marked with a star. */
const labels = async (db: ReturnType<typeof database>) =>
	(await sellerAddresses(db)).map((saved) => (saved.is_default ? `${saved.label}*` : saved.label));

/** A sticker template file, with only what it can't leave out. */
const herma = {
	version: 1,
	id: 'herma-4508',
	name: 'Herma 4508 (DIN A4)',
	page: { width: 210, height: 297 },
	sticker: { width: 70, height: 36 },
	columns: 3,
	rows: 8,
	margin: { top: 4.5, left: 0 },
};

/** A synced database with two shipments, one of them split, two learned abbreviations, two seller addresses, the
 * default not first by label, and an imported sticker template. */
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
	await saveSellerAddress(db, {
		label: 'Warehouse',
		name: 'Band Ltd',
		address: '1 High St\nLondon',
		footer: 'Thank you!',
		fine_print: 'Registered in England',
	});
	await saveSellerAddress(db, address('Home'));
	await importTemplate(db, JSON.stringify(herma));

	return { db, call };
}

describe('seller addresses', () => {
	it('makes the first one added the default, and another one when asked', async () => {
		const db = database();

		await saveSellerAddress(db, address('Home'));
		await saveSellerAddress(db, address('Away'));

		expect(await labels(db)).toEqual(['Home*', 'Away']);

		const [, away] = await sellerAddresses(db);

		await makeDefaultAddress(db, away?.id as number);

		expect(await labels(db)).toEqual(['Away*', 'Home']);
	});

	it('changes one by its ID, and keeps them through a sync, a full resync and deleting mirrored data', async () => {
		const { db, call } = await seeded();
		const [warehouse] = (await sellerAddresses(db)) as [SellerAddress];

		await saveSellerAddress(db, { ...warehouse, label: 'Depot', footer: '' });
		await sync(db, call);
		await sync(db, call, { full: true });
		await deleteMirrored(db);

		expect(await sellerAddresses(db)).toEqual([
			{ ...warehouse, label: 'Depot', footer: '' },
			{ id: 2, ...address('Home'), is_default: false, logo: null },
		]);
	});

	it.each([
		['a label already taken, in any case', ' home '],
		['an empty label', ' '],
	])('refuses %s', async (_, label) => {
		const { db } = await seeded();

		await expect(saveSellerAddress(db, address(label))).rejects.toThrow();
		expect(await labels(db)).toEqual(['Warehouse*', 'Home']);
	});

	it('makes another one the default when the default is deleted', async () => {
		const { db } = await seeded();
		const [warehouse, home] = (await sellerAddresses(db)) as SellerAddress[];

		await deleteSellerAddress(db, warehouse?.id as number);

		expect(await labels(db)).toEqual(['Home*']);

		await deleteSellerAddress(db, home?.id as number);

		expect(await labels(db)).toEqual([]);
	});
});

describe('export and import', () => {
	it('restores the shipments, learned abbreviations, seller addresses and sticker templates into an empty database', async () => {
		const { db } = await seeded();
		const exported = await exportAppOwned(db);
		const empty = database();

		await importAppOwned(empty, JSON.stringify(exported));

		expect(await exportAppOwned(empty)).toEqual(exported);
		expect(await importedTemplates(empty)).toEqual(await importedTemplates(db));
		expect(exported).toEqual({
			version: 3,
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
			seller_addresses: [
				{
					label: 'Warehouse',
					name: 'Band Ltd',
					address: '1 High St\nLondon',
					footer: 'Thank you!',
					fine_print: 'Registered in England',
					is_default: true,
				},
				{ ...address('Home'), is_default: false },
			],
			sticker_templates: [
				{
					id: 'herma-4508',
					name: 'Herma 4508 (DIN A4)',
					page: { width: 210, height: 297 },
					sticker: { width: 70, height: 36 },
					columns: 3,
					rows: 8,
					margin: { top: 4.5, left: 0 },
					gap: { x: 0, y: 0 },
					padding: 6,
					offset: { x: 0, y: 0 },
				},
			],
		});
	});

	it('imports an export from before seller addresses', async () => {
		const { db } = await seeded();
		const { seller_addresses: _, sticker_templates: __, ...exported } = await exportAppOwned(db);
		const empty = database();

		await importAppOwned(empty, JSON.stringify({ ...exported, version: 1 }));

		expect(await exportAppOwned(empty)).toEqual({
			...exported,
			version: 3,
			seller_addresses: [],
			sticker_templates: [],
		});
	});

	it('imports an export from before fine print, without any', async () => {
		const { db } = await seeded();
		const exported = await exportAppOwned(db);
		const addresses = exported.seller_addresses.map(({ fine_print: _, ...rest }) => rest);
		const empty = database();

		await importAppOwned(empty, JSON.stringify({ ...exported, seller_addresses: addresses }));

		expect((await exportAppOwned(empty)).seller_addresses).toEqual(
			addresses.map((saved) => ({ ...saved, fine_print: '' })),
		);
	});

	it('imports an export from before sticker templates', async () => {
		const { db } = await seeded();
		const { sticker_templates: _, ...exported } = await exportAppOwned(db);
		const empty = database();

		await importAppOwned(empty, JSON.stringify({ ...exported, version: 2 }));

		expect(await exportAppOwned(empty)).toEqual({ ...exported, version: 3, sticker_templates: [] });
	});

	it('fills in the defaults of a sticker template left without them', async () => {
		const { db } = await seeded();
		const { version: _, ...template } = herma;
		const empty = database();

		await importAppOwned(
			empty,
			JSON.stringify({ ...(await exportAppOwned(db)), sticker_templates: [template] }),
		);

		expect(await importedTemplates(empty)).toEqual(await importedTemplates(db));
	});

	it('shows imported shipments with their order items, found by their tracking codes', async () => {
		const { db, call } = await seeded();
		const restored = database();

		await sync(restored, call);
		await importAppOwned(restored, JSON.stringify(await exportAppOwned(db)));

		const found = await listOrderItems(restored, { search: 'A1' });

		expect(found.map((row) => [row.sale_item_id, row.shipment?.carrier])).toEqual([[1, 'DHL']]);
	});

	it('adds nothing when imported again, and keeps what was learned or changed since', async () => {
		const { db } = await seeded();
		const exported = await exportAppOwned(db);
		const [warehouse, home] = (await sellerAddresses(db)) as SellerAddress[];

		await new Palette().learn(db, 'ann', entry('command:sync'));
		await saveSellerAddress(db, { ...(home as SellerAddress), name: 'Band GmbH' });
		await makeDefaultAddress(db, home?.id as number);
		await importTemplate(db, JSON.stringify({ ...herma, name: 'Herma 4508 (calibrated)' }));
		await importAppOwned(db, JSON.stringify(exported));

		const after = await exportAppOwned(db);

		expect(after.shipments).toEqual(exported.shipments);
		expect(after.learned_abbreviations).toContainEqual({ input: 'ann', entry: 'command:sync' });
		expect(await sellerAddresses(db)).toEqual([
			{ ...home, name: 'Band GmbH', is_default: true },
			{ ...warehouse, is_default: false },
		]);
		expect(after.sticker_templates.map((template) => template.name)).toEqual([
			'Herma 4508 (calibrated)',
		]);
	});

	/** A valid export whose first shipment has `change` applied. */
	const withShipment = (valid: AppOwned, change: object) =>
		JSON.stringify({ ...valid, shipments: [{ ...valid.shipments[0], ...change }] });

	it.each<[string, (valid: AppOwned) => string]>([
		['a file that is not JSON', () => 'version: 1'],
		['something else', () => JSON.stringify({ orders: [] })],
		['a later version', (valid) => JSON.stringify({ ...valid, version: 4 })],
		[
			'a sticker template whose stickers run off the page',
			(valid) =>
				JSON.stringify({
					...valid,
					sticker_templates: [{ ...valid.sticker_templates[0], rows: 9 }],
				}),
		],
		[
			"a sticker template with a built-in template's id",
			(valid) =>
				JSON.stringify({
					...valid,
					sticker_templates: [{ ...valid.sticker_templates[0], id: 'avery-3660' }],
				}),
		],
		[
			'a seller address without a label',
			(valid) =>
				JSON.stringify({
					...valid,
					seller_addresses: [{ ...valid.seller_addresses[0], label: '' }],
				}),
		],
		[
			'two seller addresses with the same label',
			(valid) =>
				JSON.stringify({
					...valid,
					seller_addresses: [
						valid.seller_addresses[0],
						{ ...valid.seller_addresses[1], label: 'WAREHOUSE' },
					],
				}),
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
			version: 3,
			shipments: [],
			learned_abbreviations: [],
			seller_addresses: [],
			sticker_templates: [],
		});
	});
});

describe('orphans', () => {
	/** The seeded database after Bandcamp stopped returning order 20, and abbreviations learned for an order and a
	 * command that are gone. */
	async function orphaned() {
		const { db } = await seeded();
		const palette = new Palette();

		await palette.learn(db, 'gone', entry('order:99'));
		await palette.learn(db, 'old', entry('command:removed'));
		await deleteMirrored(db);
		await sync(db, bandcamp([item(1, 10), item(2, 10)]));

		return db;
	}

	it('lists shipments whose order items are gone, and abbreviations whose entry is', async () => {
		const found = await orphans(await orphaned());

		expect(found.shipments.map((shipment) => shipment.payment_id)).toEqual([20]);
		expect(found.learnedAbbreviations).toEqual([
			{ input: 'gone', entry: 'order:99' },
			{ input: 'old', entry: 'command:removed' },
		]);
	});

	it('lists none until a sync has filled the mirror, so deleting mirrored data orphans nothing', async () => {
		const db = await orphaned();

		await deleteMirrored(db);

		expect(await orphans(db)).toEqual({ shipments: [], learnedAbbreviations: [] });
	});

	it('deletes one orphan at a time, and nothing else', async () => {
		const db = await orphaned();
		const [shipment] = (await orphans(db)).shipments;

		await deleteShipment(db, shipment?.id as number);
		await deleteLearnedAbbreviation(db, 'gone');

		const kept = await exportAppOwned(db);

		expect(await orphans(db)).toEqual({
			shipments: [],
			learnedAbbreviations: [{ input: 'old', entry: 'command:removed' }],
		});
		expect(kept.shipments.map((left) => left.payment_id)).toEqual([10]);
		expect(kept.learned_abbreviations.map((learned) => learned.input)).toEqual([
			'ann',
			'old',
			'sy',
		]);
	});
});
