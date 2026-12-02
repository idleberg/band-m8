import type Bandcamp from '@nutriot/bandcamp-api';
import { describe, expect, it } from 'vitest';
import {
	editSku,
	editStock,
	listMerch,
	type MerchFilters,
	type MerchItem,
	type MerchRow,
	type MerchSort,
	merchFilterOptions,
	syncMerch,
} from './merch';
import { type Call, deleteMirrored } from './orders';
import { database } from './testing';

let nextId = 1;

/** A merch item as `get_merch_details` returns it, at one shipping origin, with options of the given titles. */
function merchItem(fields: Partial<MerchItem> = {}, options: string[] = []): MerchItem {
	const id = nextId++;
	const optionList = options.map((title, i) => ({
		option_id: id * 100 + i,
		title,
		sku: `SKU-${id}-${title}`,
		quantity_available: 5,
		quantity_sold: 1,
	}));

	return {
		package_id: id,
		album_title: `Album ${id}`,
		title: `Item ${id}`,
		image_url: 'https://f4.bcbits.com/img/0_10.jpg',
		quantity_available: 10,
		quantity_sold: 2,
		price: 20,
		currency: 'EUR',
		subdomain: 'band',
		is_set_price: 1,
		begins_shipping_on: '',
		sku: `SKU-${id}`,
		options: options.length ? optionList : null,
		origin_quantities: [
			{
				origin_id: 1,
				quantity_available: 10,
				quantity_sold: 2,
				option_quantities: optionList.map(({ option_id, quantity_available, quantity_sold }) => ({
					option_id,
					quantity_available,
					quantity_sold,
				})),
			},
		],
		...fields,
	};
}

type MerchBody = Parameters<Bandcamp['getMerchDetails']>[1];
type Quantities = Parameters<Bandcamp['updateQuantities']>[1];
type Skus = Parameters<Bandcamp['updateSKU']>[1];

const origins = [
	{ origin_id: 1, band_id: 1, country_name: 'Germany', state_name: null, state_code: '' },
	{
		origin_id: 2,
		band_id: 3,
		country_name: 'United States',
		state_name: 'New York',
		state_code: 'NY',
	},
];

/** Bandcamp as far as merch needs it. `merch(body)` answers each `get_merch_details` request; updates are recorded,
 * and `fail` makes them reject. */
function bandcamp(merch: (body: MerchBody) => MerchItem[], { fail = '' } = {}) {
	const requests: MerchBody[] = [];
	const quantities: Quantities[] = [];
	const skus: Skus[] = [];

	const update = <T>(recorded: T[], items: T) =>
		Promise.try(() => {
			if (fail) {
				throw new Error(fail);
			}

			recorded.push(items);

			return { success: true };
		});

	const api = {
		getShippingOriginDetails: () => Promise.resolve({ success: true, shipping_origins: origins }),
		getMerchDetails: (_token: string, body: MerchBody) => {
			requests.push(body);

			return Promise.try(() => ({ success: true, items: merch(body) }));
		},
		updateQuantities: (_token: string, items: Quantities) => update(quantities, items),
		updateSKU: (_token: string, items: Skus) => update(skus, items),
	};

	const call = (<T>(request: (api: Bandcamp, token: string) => Promise<T>) =>
		request(api as unknown as Bandcamp, 'token')) as Call;

	return { call, requests, quantities, skus };
}

/** A label with a member band, and an artist, as an order sync leaves them. */
async function bands() {
	const db = database();

	await db.execute(
		`INSERT INTO bands (band_id, name, subdomain, label_id) VALUES
		(1, 'Label', 'label', NULL), (2, 'Member', 'member', 1), (3, 'Artist', 'artist', NULL)`,
	);

	return db;
}

describe('a merch sync', () => {
	it("fetches every band's merch in full, a member band's through its label", async () => {
		const db = await bands();
		const { call, requests } = bandcamp(() => []);

		await syncMerch(db, call);

		expect(requests).toEqual([
			{ band_id: 1, start_time: '2000-01-01 00:00:00' },
			{ band_id: 3, start_time: '2000-01-01 00:00:00' },
			{ band_id: 1, member_band_id: 2, start_time: '2000-01-01 00:00:00' },
		]);
	});

	it('lists one row per option at a shipping origin, or per merch item without options', async () => {
		const db = await bands();
		const record = merchItem({ title: 'LP', album_title: 'Album', sku: 'LP-1' });
		const shirt = merchItem({ title: 'Shirt', album_title: null }, ['S', 'M']);
		const { call } = bandcamp((body) => (body.band_id === 3 ? [record, shirt] : []));

		await syncMerch(db, call);

		expect(
			(await listMerch(db, {})).map((row) => [
				row.band,
				row.title,
				row.album_title,
				row.option,
				row.sku,
				row.origin,
				row.available,
				row.sold,
			]),
		).toEqual([
			['Artist', 'LP', 'Album', null, 'LP-1', 'Germany', 10, 2],
			['Artist', 'Shirt', null, 'S', `SKU-${shirt.package_id}-S`, 'Germany', 5, 1],
			['Artist', 'Shirt', null, 'M', `SKU-${shirt.package_id}-M`, 'Germany', 5, 1],
		]);
	});
});

describe('the merch table', () => {
	/** An LP from the label in Germany, a sold-out shirt option and an unlimited tape from the artist in New York. */
	async function synced() {
		const db = await bands();
		const lp = merchItem({ title: 'Debut LP', album_title: 'Debut', sku: 'DEB-LP' });
		const shirt = merchItem({ title: 'Logo Shirt', album_title: null }, ['S']);
		const tape = merchItem({
			title: 'Tape',
			album_title: 'Rehearsal',
			sku: 'REH-CS',
			quantity_available: null,
			origin_quantities: [
				{ origin_id: 2, quantity_available: 0, quantity_sold: 31, option_quantities: null },
			],
		});

		shirt.origin_quantities[0]?.option_quantities?.splice(0, 1, {
			option_id: shirt.options?.[0]?.option_id ?? 0,
			quantity_available: 0,
			quantity_sold: 9,
		});

		const { call } = bandcamp((body) => {
			if (body.band_id === 3) {
				return [shirt, tape];
			}

			return body.member_band_id ? [] : [lp];
		});

		await syncMerch(db, call);

		return db;
	}

	const titles = async (filters: MerchFilters, sort?: MerchSort) =>
		(await listMerch(await synced(), filters, sort)).map((row) => row.title);

	it('shows a merch item without a stock limit as unlimited', async () => {
		const rows = await listMerch(await synced(), {});

		expect(rows.find((row) => row.title === 'Tape')).toMatchObject({ available: null, sold: 31 });
	});

	it('names a shipping origin by its state and country', async () => {
		const rows = await listMerch(await synced(), {});

		expect(rows.find((row) => row.title === 'Tape')?.origin).toBe('New York, United States');
	});

	it('searches title, album and SKU, ignoring case', async () => {
		expect(await titles({ search: 'logo' })).toEqual(['Logo Shirt']);
		expect(await titles({ search: 'rehearsal' })).toEqual(['Tape']);
		expect(await titles({ search: 'deb-lp' })).toEqual(['Debut LP']);
		expect(await titles({ search: 's' })).toEqual(['Logo Shirt', 'Tape']);
		expect(await titles({ search: '%' })).toEqual([]);
	});

	it('filters by band, shipping origin and stock', async () => {
		expect(await titles({ bandId: 1 })).toEqual(['Debut LP']);
		expect(await titles({ originId: 2 })).toEqual(['Tape']);
		expect(await titles({ inStock: true })).toEqual(['Debut LP', 'Tape']);
		expect(await titles({ inStock: false })).toEqual(['Logo Shirt']);
	});

	it('sorts by a column, numbers as numbers', async () => {
		expect(await titles({}, { column: 'sold', ascending: false })).toEqual([
			'Tape',
			'Logo Shirt',
			'Debut LP',
		]);
		expect(await titles({}, { column: 'band', ascending: true })).toEqual([
			'Logo Shirt',
			'Tape',
			'Debut LP',
		]);
	});
});

describe('editing stock', () => {
	/** A shirt with options S and M from the artist, synced, and the row of its S. Its numbers on Bandcamp can change
	 * after, through `item`. */
	async function shirtS({ fail = '' } = {}) {
		const db = await bands();
		const item = merchItem({ title: 'Shirt' }, ['S', 'M']);
		const fake = bandcamp((body) => (body.band_id === 3 ? [item] : []), { fail });

		await syncMerch(db, fake.call);
		const [row] = await listMerch(db, {});

		return { db, item, row: row as MerchRow, ...fake };
	}

	it("re-syncs the band's merch, then sends the new stock with the sold count it started from", async () => {
		const { db, row, call, requests, quantities } = await shirtS();

		requests.length = 0;
		expect(await editStock(db, call, row, 12)).toBeNull();

		expect(requests).toEqual([{ band_id: 3, start_time: '2000-01-01 00:00:00' }]);
		expect(quantities).toEqual([
			[{ id: row.option_id, id_type: 'o', quantity_sold: 1, quantity_available: 12, origin_id: 1 }],
		]);
		expect((await listMerch(db, {}))[0]).toMatchObject({ option: 'S', available: 12, sold: 1 });
	});

	it('sends a merch item without options by its package ID', async () => {
		const db = await bands();
		const item = merchItem({ title: 'LP' });
		const { call, quantities } = bandcamp((body) => (body.band_id === 3 ? [item] : []));

		await syncMerch(db, call);
		const [row] = await listMerch(db, {});

		await editStock(db, call, row as MerchRow, 3);

		expect(quantities[0]).toEqual([
			{ id: item.package_id, id_type: 'p', quantity_sold: 2, quantity_available: 3, origin_id: 1 },
		]);
	});

	it('stops with the fresh numbers when a sale came in meanwhile, so a retry starts from them', async () => {
		const { db, item, row, call, quantities } = await shirtS();
		const sold = item.origin_quantities[0]?.option_quantities?.[0];

		Object.assign(sold ?? {}, { quantity_available: 4, quantity_sold: 2 });

		const fresh = await editStock(db, call, row, 12);

		expect(fresh).toMatchObject({ option: 'S', available: 4, sold: 2 });
		expect(quantities).toEqual([]);
		expect((await listMerch(db, {}))[0]).toMatchObject({ available: 4, sold: 2 });

		expect(await editStock(db, call, fresh as MerchRow, 12)).toBeNull();
		expect(quantities[0]?.[0]).toMatchObject({ quantity_sold: 2, quantity_available: 12 });
	});

	it("shows Bandcamp's message and changes nothing locally when Bandcamp fails", async () => {
		const { db, row, call } = await shirtS({ fail: 'Quantity sold is out of date' });

		await expect(editStock(db, call, row, 12)).rejects.toThrow('Quantity sold is out of date');

		expect((await listMerch(db, {}))[0]).toMatchObject({ available: 5, sold: 1 });
	});
});

describe('editing a SKU', () => {
	it("sends an option's SKU, then shows it at every shipping origin", async () => {
		const db = await bands();
		const item = merchItem({ title: 'Shirt' }, ['S']);
		const [origin] = item.origin_quantities;

		item.origin_quantities.push({
			...(origin as (typeof item.origin_quantities)[number]),
			origin_id: 2,
		});

		const { call, skus } = bandcamp((body) => (body.band_id === 3 ? [item] : []));

		await syncMerch(db, call);
		const [row] = await listMerch(db, {});

		await editSku(db, call, row as MerchRow, ' SH-S ');

		expect(skus).toEqual([[{ id: row?.option_id, id_type: 'o', sku: 'SH-S' }]]);
		expect((await listMerch(db, {})).map((shown) => shown.sku)).toEqual(['SH-S', 'SH-S']);
	});

	it('changes nothing locally when Bandcamp fails', async () => {
		const db = await bands();
		const item = merchItem({ title: 'LP', sku: 'LP-1' });
		const { call } = bandcamp((body) => (body.band_id === 3 ? [item] : []), { fail: 'No' });

		await syncMerch(db, call);
		const [row] = await listMerch(db, {});

		await expect(editSku(db, call, row as MerchRow, 'LP-2')).rejects.toThrow('No');

		expect((await listMerch(db, {}))[0]?.sku).toBe('LP-1');
	});
});

it('is dropped with the rest of the mirrored data', async () => {
	const db = await bands();
	const { call } = bandcamp((body) => (body.band_id === 3 ? [merchItem()] : []));

	await syncMerch(db, call);
	await deleteMirrored(db);

	expect(await listMerch(db, {})).toEqual([]);
	expect(await merchFilterOptions(db)).toEqual({ bands: [], origins: [] });
});

it('narrows to one merch item, as the palette opens it', async () => {
	const db = await bands();
	const shirt = merchItem({ title: 'Shirt' }, ['S', 'M']);
	const { call } = bandcamp((body) => (body.band_id === 3 ? [merchItem(), shirt] : []));

	await syncMerch(db, call);

	expect((await listMerch(db, { packageId: shirt.package_id })).map((row) => row.option)).toEqual([
		'S',
		'M',
	]);
});
