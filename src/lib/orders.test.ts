import type Bandcamp from '@nutriot/bandcamp-api';
import { describe, expect, it } from 'vitest';
import {
	byYear,
	check,
	checkDue,
	csvBytes,
	deleteMirrored,
	type Filters,
	filterOptions,
	listOrderItems,
	loadOrder,
	markShipped,
	notifications,
	type OrderExport,
	type OrderItem,
	openOrders,
	orderExport,
	orderExportCsv,
	type ReportRow,
	shippingAddress,
	splitItemName,
	sync,
	totals,
} from './orders';
import { database } from './testing';

let nextId = 1;

const byNumber = (a: number, b: number) => a - b;

/** An order item as `get_orders` returns it. */
function item(fields: Partial<OrderItem> = {}): OrderItem {
	const id = nextId++;

	return {
		order_date: '01 Nov 2026 10:12:00 GMT',
		sale_item_id: id,
		payment_id: id,
		paypal_id: 'PAYPAL',
		payment_state: 'paid',
		sku: `SKU-${id}`,
		item_name: `Item ${id}`,
		item_url: 'https://example.bandcamp.com/merch/item',
		artist: 'Artist',
		option: null,
		quantity: 1,
		discount_code: null,
		sub_total: 20,
		tax: 0,
		shipping: 5,
		order_total: 25,
		currency: 'EUR',
		ship_from_country_name: 'Germany',
		buyer_name: `Buyer ${id}`,
		buyer_email: `buyer${id}@example.com`,
		buyer_phone: null,
		buyer_note: '',
		ship_notes: '',
		ship_to_name: `Buyer ${id}`,
		ship_to_street: '1 Example Street',
		ship_to_street_2: null,
		ship_to_city: 'Exampletown',
		ship_to_state: '',
		ship_to_zip: '00000',
		ship_to_country: 'Germany',
		ship_to_country_code: 'DE',
		ship_to_phone: '',
		ship_date: null,
		begins_shipping_on: '',
		...fields,
	};
}

type Body = Parameters<Bandcamp['getOrders']>[1];

type ReportBody = Parameters<Bandcamp['getSalesReport']>[1];

/** A sales report row: a digital album unless `fields` say otherwise. */
function reportRow(fields: Partial<ReportRow> = {}): ReportRow {
	const id = nextId++;

	return {
		bandcamp_transaction_id: id,
		bandcamp_transaction_item_id: id,
		bandcamp_related_transaction_id: null,
		date: '01 Nov 2026 10:12:00 GMT',
		paid_to: 'PayPal',
		item_type: 'album',
		item_name: `Album ${id}`,
		artist: 'Artist',
		currency: 'EUR',
		item_price: 7,
		quantity: 1,
		discount_code: null,
		sub_total: 7,
		additional_fan_contribution: null,
		seller_tax: null,
		marketplace_tax: null,
		tax_rate: null,
		collection_society_share: null,
		shipping: null,
		ship_from_country_name: null,
		transaction_fee: 0.35,
		fee_type: 'paypal',
		item_total: 7,
		amount_you_received: 6.65,
		paypal_transaction_id: 'PAYPAL',
		net_amount: 6.65,
		package: '',
		option: null,
		item_url: 'https://example.bandcamp.com/album/album',
		catalog_number: null,
		upc: '',
		isrc: '',
		buyer_name: `Buyer ${id}`,
		buyer_email: `buyer${id}@example.com`,
		buyer_phone: null,
		buyer_note: null,
		ship_to_name: null,
		ship_to_street: '',
		ship_to_street_2: '',
		ship_to_city: null,
		ship_to_state: null,
		ship_to_zip: null,
		ship_to_country: null,
		ship_to_country_code: null,
		ship_date: null,
		ship_notes: null,
		country: 'Japan',
		country_code: 'JP',
		region_or_state: '',
		city: null,
		referer: 'bandcamp',
		referer_url: null,
		sku: null,
		...fields,
	};
}

const myBands = {
	bands: [
		{
			band_id: 1,
			name: 'Label',
			subdomain: 'label',
			member_bands: [{ band_id: 2, name: 'Member', subdomain: 'member' }],
		},
		{ band_id: 3, name: 'Artist', subdomain: 'artist' },
	],
};

type ShippedItems = Parameters<Bandcamp['updateShipped']>[1];

/** Bandcamp as far as a sync and shipping need it. `orders(body)` answers each `get_orders` request, `ship(items)`
 * each `update_shipped` one, and `report(body)` each `sales_report` one; all are recorded. */
function bandcamp(
	orders: (body: Body) => OrderItem[],
	ship: (items: ShippedItems) => void = () => undefined,
	report: (body: ReportBody) => ReportRow[] = () => [],
) {
	const requests: Body[] = [];
	const shipped: ShippedItems[] = [];
	const reports: ReportBody[] = [];
	const api = {
		getMyBands: () => Promise.resolve(myBands),
		getSalesReport: (_token: string, body: ReportBody) => {
			reports.push(body);

			return Promise.try(() => ({ report: report(body) }));
		},
		getOrders: (_token: string, body: Body) => {
			requests.push(body);

			// A throwing `orders` rejects, as a failed request would
			return Promise.try(() => ({ success: true, items: orders(body) }));
		},
		updateShipped: (_token: string, items: ShippedItems) => {
			shipped.push(items);

			return Promise.try(() => {
				ship(items);

				return { success: true };
			});
		},
	};

	// Shaped like `Session.call`, which unwraps the package's failures
	const call = (<T>(request: (api: Bandcamp, token: string) => Promise<T>) =>
		request(api as unknown as Bandcamp, 'token')) as Parameters<typeof sync>[1];

	return { call, requests, shipped, reports };
}

const now = new Date('2026-12-01T12:00:00Z');

describe('the first sync', () => {
	it("fetches every band's whole history, one band after another", async () => {
		const db = database();
		const { call, requests } = bandcamp(() => []);

		await sync(db, call, { now });

		expect(requests).toEqual([
			{ band_id: 1, start_time: '2000-01-01 00:00:00' },
			{ band_id: 1, member_band_id: 2, start_time: '2000-01-01 00:00:00' },
			{ band_id: 3, start_time: '2000-01-01 00:00:00' },
		]);
	});

	it("lists each order item with its band, a member band's under the member", async () => {
		const db = database();
		const labelOwn = item();
		const members = item();
		const artists = item();
		const { call } = bandcamp((body) => {
			if (body.band_id === 3) {
				return [artists];
			}

			return body.member_band_id ? [members] : [labelOwn, members];
		});

		await sync(db, call, { now });
		const rows = await listOrderItems(db, {});

		expect(rows.map((row) => [row.sale_item_id, row.band])).toEqual(
			expect.arrayContaining([
				[labelOwn.sale_item_id, 'Label'],
				[members.sale_item_id, 'Member'],
				[artists.sale_item_id, 'Artist'],
			]),
		);
		expect(rows).toHaveLength(3);
	});
});

describe('a later sync', () => {
	it('fetches every unshipped order item plus the last 90 days', async () => {
		const db = database();
		const { call, requests } = bandcamp(() => []);

		await sync(db, call, { now });
		requests.length = 0;
		await sync(db, call, { now });

		expect(requests.filter((body) => body.band_id === 3)).toEqual([
			{ band_id: 3, unshipped_only: true, start_time: '2000-01-01 00:00:00' },
			{ band_id: 3, start_time: '2026-09-02 12:00:00' },
		]);
	});

	it('keeps what it fetched before and updates what changed', async () => {
		const db = database();
		const old = item({ order_date: '01 Jan 2020 10:00:00 GMT' });
		const recent = item();
		const before = bandcamp((body) => (body.band_id === 3 ? [old, recent] : []));
		// The unshipped request gives the recent order item, now shipped
		const after = bandcamp((body) =>
			body.band_id === 3 ? [{ ...recent, ship_date: '02 Nov 2026 09:00:00 GMT' }] : [],
		);

		await sync(db, before.call, { now });
		await sync(db, after.call, { now });
		const rows = await listOrderItems(db, {});

		expect(rows.map((row) => [row.sale_item_id, row.ship_date])).toEqual(
			expect.arrayContaining([
				[old.sale_item_id, null],
				[recent.sale_item_id, '2026-11-02T09:00:00.000Z'],
			]),
		);
	});

	it('fetches the whole history again when full', async () => {
		const db = database();
		const { call, requests } = bandcamp(() => []);

		await sync(db, call, { now });
		requests.length = 0;
		await sync(db, call, { now, full: true });

		expect(requests).toHaveLength(3);
		expect(requests.every((body) => body.start_time === '2000-01-01 00:00:00')).toBe(true);
	});

	it("fetches a band's whole history the first time it shows up", async () => {
		const db = database();
		const { call, requests } = bandcamp(() => []);

		await sync(db, call, { now });
		await db.execute('UPDATE bands SET synced_at = NULL WHERE band_id = 3');
		requests.length = 0;
		await sync(db, call, { now });

		expect(requests.filter((body) => body.band_id === 3)).toEqual([
			{ band_id: 3, start_time: '2000-01-01 00:00:00' },
		]);
	});
});

describe('digital sales', () => {
	it("are written from each band's sales report, without its package rows", async () => {
		const db = database();
		const physical = item();
		const album = reportRow({ item_type: 'album', item_name: 'Night Moves' });
		const track = reportRow({ item_type: 'track', date: '28 Oct 2026 18:40:00 GMT' });
		const shippedPackage = reportRow({
			item_type: 'package',
			bandcamp_transaction_id: physical.payment_id,
			bandcamp_transaction_item_id: physical.sale_item_id,
		});
		const { call } = bandcamp(
			(body) => (body.band_id === 3 ? [physical] : []),
			undefined,
			(body) => (body.band_id === 3 ? [album, track, shippedPackage] : []),
		);

		await sync(db, call, { now });
		const rows = await listOrderItems(db, {});

		expect(rows).toHaveLength(3);
		expect(rows.find((row) => row.sale_item_id === physical.sale_item_id)).toMatchObject({
			digital: false,
		});
		expect(
			rows.find((row) => row.sale_item_id === album.bandcamp_transaction_item_id),
		).toMatchObject({
			payment_id: album.bandcamp_transaction_id,
			order_date: '2026-11-01T10:12:00.000Z',
			item_name: 'Night Moves by Artist',
			payment_state: 'paid',
			order_total: 7,
			ship_date: null,
			band: 'Artist',
			digital: true,
		});
		expect(
			rows.find((row) => row.sale_item_id === track.bandcamp_transaction_item_id),
		).toMatchObject({ order_date: '2026-10-28T18:40:00.000Z', digital: true });
	});

	it('are fetched for bands without a label, over the same span as their orders', async () => {
		const db = database();
		const { call, reports } = bandcamp(() => []);

		await sync(db, call, { now });
		await sync(db, call, { now });
		await sync(db, call, { now, full: true });

		expect(reports).toEqual([
			{ band_id: 1, start_time: '2000-01-01 00:00:00' },
			{ band_id: 3, start_time: '2000-01-01 00:00:00' },
			{ band_id: 1, start_time: '2026-09-02 12:00:00' },
			{ band_id: 3, start_time: '2026-09-02 12:00:00' },
			{ band_id: 1, start_time: '2000-01-01 00:00:00' },
			{ band_id: 3, start_time: '2000-01-01 00:00:00' },
		]);
	});

	/** A physical order item, a digital sale in the same cart, and one on its own, synced. */
	async function mixed() {
		const db = database();
		const physical = item({ buyer_name: 'Ada Lovelace', order_date: '01 Nov 2026 12:00:00 GMT' });
		const sameCart = reportRow({
			buyer_name: 'Ada Lovelace',
			bandcamp_transaction_id: physical.payment_id,
			date: physical.order_date,
		});
		const alone = reportRow({ item_name: 'Analytical Engine', date: '01 Oct 2026 12:00:00 GMT' });
		const bc = bandcamp(
			(body) => (body.band_id === 3 ? [physical] : []),
			undefined,
			(body) => (body.band_id === 3 ? [sameCart, alone] : []),
		);

		await sync(db, bc.call, { now });

		const ids = async (filters: Filters) =>
			(await listOrderItems(db, filters)).map((row) => row.sale_item_id).sort(byNumber);

		return {
			db,
			...bc,
			ids,
			physical: physical.sale_item_id,
			sameCart: sameCart.bandcamp_transaction_item_id,
			alone: alone.bandcamp_transaction_item_id,
			paymentId: physical.payment_id,
		};
	}

	it('share an order with the physical order items of the same cart', async () => {
		const { db, physical, sameCart, alone, paymentId } = await mixed();
		const rows = await listOrderItems(db, {});

		expect(rows.map((row) => [row.sale_item_id, row.payment_id])).toEqual([
			[Math.min(physical, sameCart), paymentId],
			[Math.max(physical, sameCart), paymentId],
			[alone, expect.any(Number)],
		]);
		expect(rows.find((row) => row.sale_item_id === physical)).toMatchObject({ physical_items: 1 });
	});

	it('are never sent to Bandcamp as shipped with the rest of their order', async () => {
		const { db, call, shipped, physical, paymentId } = await mixed();

		await markShipped(db, call, [{ paymentId }], {
			shipDate: '2026-11-30',
			notify: false,
		});
		await markShipped(db, call, [{ paymentId }], {
			shipDate: '2026-11-30',
			notify: false,
		});

		expect(shipped.map((sent) => sent.map((one) => one.id))).toEqual([[physical], [physical]]);
	});

	it('are left out of Unshipped and Shipped', async () => {
		const { ids, physical } = await mixed();

		expect(await ids({ shipped: false })).toEqual([physical]);
		expect(await ids({ shipped: true })).toEqual([]);
	});

	it('narrow by type, with the other filters and the table search', async () => {
		const { ids, physical, sameCart, alone } = await mixed();

		expect(await ids({})).toEqual([physical, sameCart, alone].sort(byNumber));
		expect(await ids({ type: 'physical' })).toEqual([physical]);
		expect(await ids({ type: 'digital' })).toEqual([sameCart, alone].sort(byNumber));
		expect(await ids({ type: 'digital', search: 'lovelace' })).toEqual([sameCart]);
		expect(await ids({ type: 'digital', search: 'analytical' })).toEqual([alone]);
		expect(await ids({ type: 'physical', search: 'analytical' })).toEqual([]);
	});

	it('go into an order export of all or digital order items, with their band and shipment', async () => {
		const { db, call, physical, sameCart, alone, paymentId } = await mixed();

		await markShipped(db, call, [{ paymentId, trackingCode: 'JJD01' }], {
			carrier: 'DHL',
			shipDate: '2026-11-30',
			notify: false,
		});

		const exported = async (type?: 'physical' | 'digital') =>
			(await orderExport(db, type)).order_items.map((listed) => listed.sale_item_id).sort(byNumber);

		expect(await exported()).toEqual([physical, sameCart, alone].sort(byNumber));
		expect(await exported('physical')).toEqual([physical]);
		expect(await exported('digital')).toEqual([sameCart, alone].sort(byNumber));

		const [row] = (await orderExport(db, 'physical')).order_items;

		expect(row).toMatchObject({
			buyer_name: 'Ada Lovelace',
			band_id: 3,
			band: 'Artist',
			digital: false,
			shipment: {
				carrier: 'DHL',
				tracking_code: 'JJD01',
				tracking_url: null,
				ship_date: '2026-11-30',
			},
		});
		expect(row).not.toHaveProperty('physical_items');
	});
});

describe('a CSV order export', () => {
	/** An order item as an order export has it, shipped with DHL unless `fields` say otherwise. */
	const exported = (fields: Partial<OrderExport['order_items'][number]> = {}) => ({
		...item(),
		order_date: '2026-11-01T10:12:00.000Z',
		band_id: 3,
		band: 'Artist',
		digital: false,
		shipment: {
			carrier: 'DHL',
			tracking_code: 'JJD01',
			tracking_url: null,
			ship_date: '2026-11-30',
		},
		...fields,
	});

	const lines = (csv: string) => csv.split('\r\n');

	it('has a header row of field names in the schema order, with the shipment in columns of its own', () => {
		const header = lines(orderExportCsv([], ','))[0].split(',');

		expect(header).toHaveLength(41);
		expect(header.slice(0, 5)).toEqual([
			'order_date',
			'sale_item_id',
			'payment_id',
			'paypal_id',
			'payment_state',
		]);
		expect(header.slice(-9)).toEqual([
			'ship_date',
			'begins_shipping_on',
			'band_id',
			'band',
			'digital',
			'shipment_carrier',
			'shipment_tracking_code',
			'shipment_tracking_url',
			'shipment_ship_date',
		]);
	});

	it('writes empty fields and a missing shipment as empty cells', () => {
		const [, shipped, unshipped] = lines(
			orderExportCsv([exported({ ship_to_street_2: null }), exported({ shipment: null })], ','),
		);

		expect(shipped).toContain(',1 Example Street,,Exampletown,');
		expect(shipped.split(',').slice(-6)).toEqual([
			'Artist',
			'false',
			'DHL',
			'JJD01',
			'',
			'2026-11-30',
		]);
		expect(unshipped.split(',').slice(-6)).toEqual(['Artist', 'false', '', '', '', '']);
	});

	it('ends every line with CRLF', () => {
		const csv = orderExportCsv([exported(), exported()], ',');

		expect(csv.endsWith('\r\n')).toBe(true);
		expect(lines(csv)).toHaveLength(4);
		expect(csv.replaceAll('\r\n', '')).not.toContain('\n');
		expect(csv.replaceAll('\r\n', '')).not.toContain('\r');
	});

	it('quotes cells holding the separator, quotes or line breaks, and doubles the quotes', () => {
		const note = 'Say "hi"; then\nbye, please';
		const [, comma] = lines(
			orderExportCsv([exported({ buyer_note: note, ship_notes: 'a;b' })], ','),
		);
		const [, semicolon] = lines(
			orderExportCsv([exported({ buyer_note: note, ship_notes: 'a,b' })], ';'),
		);

		expect(comma).toContain(',"Say ""hi""; then\nbye, please",a;b,');
		expect(semicolon).toContain(';"Say ""hi""; then\nbye, please";a,b;');
	});

	it('writes amounts with a decimal comma when separated by semicolons', () => {
		const amounts = { sub_total: 1234.5, tax: -0.25, shipping: 4.9, order_total: 1239.15 };

		expect(lines(orderExportCsv([exported(amounts)], ';'))[1]).toContain(
			';1234,5;-0,25;4,9;1239,15;EUR;',
		);
		expect(lines(orderExportCsv([exported(amounts)], ','))[1]).toContain(
			',1234.5,-0.25,4.9,1239.15,EUR,',
		);
	});

	it('guards text cells that a spreadsheet would run as a formula, but not negative numbers', () => {
		const [, row] = lines(
			orderExportCsv(
				[
					exported({
						buyer_note: '=HYPERLINK("https://example.com")',
						ship_notes: '@SUM(A1)',
						ship_to_phone: '+49 30 1234',
						ship_to_state: '-x',
						option: '\tsize',
						discount_code: 'A=B',
						tax: -2,
					}),
				],
				',',
			),
		);

		expect(row).toContain(`,"'=HYPERLINK(""https://example.com"")",'@SUM(A1),`);
		expect(row).toContain(",'+49 30 1234,");
		expect(row).toContain(",'-x,");
		expect(row).toContain(",'\tsize,");
		expect(row).toContain(',A=B,');
		expect(row).toContain(',-2,');
	});

	it('guards a text cell starting with a carriage return, and quotes it', () => {
		expect(orderExportCsv([exported({ buyer_note: '\r=1' })], ',')).toContain(`,"'\r=1",`);
	});

	it('is UTF-8 with a BOM in Unicode', () => {
		expect(Array.from(csvBytes('ü€\r\n', 'unicode'))).toEqual([
			0xef, 0xbb, 0xbf, 0xc3, 0xbc, 0xe2, 0x82, 0xac, 0x0d, 0x0a,
		]);
	});

	it('is Windows-1252 without a BOM in Western, with a character it lacks as ?', () => {
		expect(Array.from(csvBytes('a€ü→🎸\r\n', 'western'))).toEqual([
			0x61, 0x80, 0xfc, 0x3f, 0x3f, 0x0d, 0x0a,
		]);
	});
});

describe('an order check', () => {
	it("fetches each band's orders from a day before its newest known one", async () => {
		const db = database();
		const { call, requests } = bandcamp((body) =>
			body.band_id === 3 && body.start_time === '2000-01-01 00:00:00'
				? [item({ order_date: '20 Nov 2026 08:30:00 GMT' })]
				: [],
		);

		await sync(db, call, { now });
		requests.length = 0;
		await check(db, call);

		expect(requests).toEqual([
			{ band_id: 1, start_time: '2000-01-01 00:00:00' },
			{ band_id: 3, start_time: '2026-11-19 08:30:00' },
			{ band_id: 1, member_band_id: 2, start_time: '2000-01-01 00:00:00' },
		]);
	});

	it('leaves a band that was never synced to the next sync', async () => {
		const db = database();
		const { call, requests } = bandcamp(() => []);

		await sync(db, call, { now });
		await db.execute('UPDATE bands SET synced_at = NULL WHERE band_id = 3');
		requests.length = 0;
		await check(db, call);

		expect(requests.map((body) => body.band_id)).not.toContain(3);
	});

	it('reports each order that is new and paid, or turns paid, once', async () => {
		const db = database();
		const knownPaid = item();
		const turnsPaid = item({ payment_state: 'pending' });
		const newPaid = item();
		const newPending = item({ payment_state: 'pending' });
		const synced = bandcamp((body) => (body.band_id === 3 ? [knownPaid, turnsPaid] : []));
		const checked = bandcamp((body) =>
			body.band_id === 3
				? [knownPaid, { ...turnsPaid, payment_state: 'paid' as const }, newPaid, newPending]
				: [],
		);

		await sync(db, synced.call, { now });
		const first = await check(db, checked.call);
		const second = await check(db, checked.call);

		expect(first.map((order) => order[0]?.payment_id).sort(byNumber)).toEqual([
			turnsPaid.payment_id,
			newPaid.payment_id,
		]);
		expect(second).toEqual([]);
	});

	it("fetches orders only, from a day before the band's newest physical order", async () => {
		const db = database();
		const { call, requests, reports } = bandcamp(
			(body) =>
				body.band_id === 3 && body.start_time === '2000-01-01 00:00:00'
					? [item({ order_date: '20 Nov 2026 08:30:00 GMT' })]
					: [],
			undefined,
			(body) => (body.band_id === 3 ? [reportRow({ date: '30 Nov 2026 08:30:00 GMT' })] : []),
		);

		await sync(db, call, { now });
		requests.length = 0;
		reports.length = 0;
		await check(db, call);

		expect(requests.find((body) => body.band_id === 3)).toEqual({
			band_id: 3,
			start_time: '2026-11-19 08:30:00',
		});
		expect(reports).toEqual([]);
	});

	it('reports a cart whose physical order items turn paid, though its digital sales read paid', async () => {
		const db = database();
		const pending = item({ payment_state: 'pending' });
		const digital = reportRow({ bandcamp_transaction_id: pending.payment_id });
		const synced = bandcamp(
			(body) => (body.band_id === 3 ? [pending] : []),
			undefined,
			(body) => (body.band_id === 3 ? [digital] : []),
		);
		const checked = bandcamp((body) =>
			body.band_id === 3 ? [{ ...pending, payment_state: 'paid' as const }] : [],
		);

		await sync(db, synced.call, { now });

		expect(
			(await check(db, checked.call)).map((order) => order.map((one) => one.sale_item_id)),
		).toEqual([[pending.sale_item_id]]);
	});

	it('writes what it fetched, so the table shows it', async () => {
		const db = database();
		const newPaid = item();

		await sync(db, bandcamp(() => []).call, { now });
		await check(db, bandcamp((body) => (body.band_id === 3 ? [newPaid] : [])).call);

		expect((await listOrderItems(db, {})).map((row) => [row.sale_item_id, row.band])).toEqual([
			[newPaid.sale_item_id, 'Artist'],
		]);
	});
});

describe('notifications', () => {
	it('name the buyer and order items of each new order', () => {
		const first = item({ buyer_name: 'Ada', item_name: 'LP', quantity: 2, payment_id: 11 });
		const second = item({ ...first, sale_item_id: 1000, item_name: 'Shirt', quantity: 1 });
		const other = item({ buyer_name: 'Grace', item_name: 'Tape', payment_id: 12 });

		expect(notifications([[first, second], [other]])).toEqual([
			{ title: 'New order from Ada', body: '2 × LP, 1 × Shirt', paymentId: 11 },
			{ title: 'New order from Grace', body: '1 × Tape', paymentId: 12 },
		]);
	});

	it('sum up more than three new orders in one', () => {
		const orders = ['Ada', 'Grace', 'Alan', 'Edsger'].map((buyer_name) => [item({ buyer_name })]);

		expect(notifications(orders.slice(0, 3))).toHaveLength(3);
		expect(notifications(orders)).toStrictEqual([
			{ title: '4 new orders', body: 'From Ada, Grace, Alan and Edsger' },
		]);
	});
});

describe('order checks', () => {
	const at = (time: string) => new Date(`2026-12-01T${time}Z`);

	it('are due once the interval has passed since the last one', () => {
		expect(checkDue('2026-12-01T12:00:00.000Z', 30, at('12:29:00'))).toBe(false);
		expect(checkDue('2026-12-01T12:00:00.000Z', 30, at('12:30:00'))).toBe(true);
		expect(checkDue('2026-12-01T12:00:00.000Z', 30, at('18:00:00'))).toBe(true);
	});

	it('are due at once without a last one, and never when off', () => {
		expect(checkDue(null, 30, at('12:00:00'))).toBe(true);
		expect(checkDue(null, 0, at('12:00:00'))).toBe(false);
	});
});

describe('a failed sync', () => {
	it('keeps the previous data, and writes nothing it fetched', async () => {
		const db = database();
		const before = item();
		const fetchedFirst = item();
		const working = bandcamp((body) =>
			body.band_id === 1 && !body.member_band_id ? [before] : [],
		);
		const failing = bandcamp((body) => {
			if (body.band_id === 3) {
				throw new Error('Too many requests');
			}

			return body.band_id === 1 && !body.member_band_id ? [before, fetchedFirst] : [];
		});

		await sync(db, working.call, { now });

		await expect(sync(db, failing.call, { now })).rejects.toThrow('Too many requests');
		expect((await listOrderItems(db, {})).map((row) => row.sale_item_id)).toEqual([
			before.sale_item_id,
		]);
	});
});

describe('app-owned data', () => {
	it('survives a sync, a full resync and deleting all mirrored data', async () => {
		const db = database();
		const sold = item();
		const { call } = bandcamp((body) => (body.band_id === 3 ? [sold] : []));
		const shipments = () =>
			db.select('SELECT * FROM shipments JOIN shipment_items ON shipment_id = id');

		await db.execute(
			"INSERT INTO shipments (id, payment_id, carrier, tracking_code, tracking_url, ship_date) VALUES (1, ?, 'DHL', 'TRACK1', NULL, '2026-11-02')",
			[sold.payment_id],
		);
		await db.execute('INSERT INTO shipment_items VALUES (1, ?)', [sold.sale_item_id]);
		const recorded = await shipments();

		await sync(db, call, { now });
		await sync(db, call, { now, full: true });
		await deleteMirrored(db);

		expect(await shipments()).toEqual(recorded);
		expect(await listOrderItems(db, {})).toEqual([]);
	});
});

describe('open orders', () => {
	it('counts paid orders with an unshipped physical item, once each', async () => {
		const db = database();
		const several = item();
		const bc = bandcamp(
			(body) =>
				body.band_id === 3
					? [
							several,
							item({ payment_id: several.payment_id }),
							item({ ship_date: '01 Nov 2026 10:12:00 GMT' }),
							item({ payment_state: 'pending' }),
						]
					: [],
			undefined,
			(body) => (body.band_id === 3 ? [reportRow()] : []),
		);

		await sync(db, bc.call, { now });

		expect(await openOrders(db)).toBe(1);

		await markShipped(db, bc.call, [{ paymentId: several.payment_id }], {
			shipDate: '2026-11-30',
			notify: false,
		});

		expect(await openOrders(db)).toBe(0);
	});
});

describe('marking shipped', () => {
	/** An order of two order items and another of one, synced. */
	async function shippable(ship?: (items: ShippedItems) => void) {
		const db = database();
		const first = item();
		const second = item({ payment_id: first.payment_id });
		const other = item();
		const bc = bandcamp((body) => (body.band_id === 3 ? [first, second, other] : []), ship);

		await sync(db, bc.call, { now });

		const row = async (id: number) =>
			(await listOrderItems(db, {})).find((listed) => listed.sale_item_id === id);

		return { db, ...bc, first, second, other, row };
	}

	const details = { carrier: 'DHL', shipDate: '2026-11-30', notify: true };

	it('sends every order item of an order to Bandcamp, and shows the shipment on each', async () => {
		const { db, call, shipped, first, second, row } = await shippable();

		await markShipped(
			db,
			call,
			[
				{
					paymentId: first.payment_id,
					trackingCode: 'JJD01',
					trackingUrl: 'https://track.example/JJD01',
				},
			],
			details,
		);

		const sent = {
			id_type: 's',
			shipped: true,
			notification: true,
			ship_date: '2026-11-30 12:00:00',
			carrier: 'DHL',
			tracking_code: 'JJD01',
		};

		expect(shipped).toEqual([
			[
				{ id: first.sale_item_id, ...sent },
				{ id: second.sale_item_id, ...sent },
			],
		]);

		for (const id of [first.sale_item_id, second.sale_item_id]) {
			expect(await row(id)).toMatchObject({
				ship_date: '2026-11-30T12:00:00.000Z',
				shipment: {
					carrier: 'DHL',
					tracking_code: 'JJD01',
					tracking_url: 'https://track.example/JJD01',
				},
			});
		}
	});

	it("records nothing when Bandcamp refuses, and passes on Bandcamp's message", async () => {
		const { db, call, first, row } = await shippable(() => {
			throw new Error('Invalid sale item');
		});

		await expect(
			markShipped(db, call, [{ paymentId: first.payment_id, trackingCode: 'JJD01' }], details),
		).rejects.toThrow('Invalid sale item');
		expect(await row(first.sale_item_id)).toMatchObject({ ship_date: null, shipment: null });
		expect(await listOrderItems(db, { search: 'JJD01' })).toEqual([]);
	});

	it('makes one shipment per order, of only the order items chosen, with the same carrier', async () => {
		const { db, call, shipped, first, second, other, row } = await shippable();

		await markShipped(
			db,
			call,
			[
				{ paymentId: first.payment_id, saleItemIds: [first.sale_item_id], trackingCode: 'A1' },
				{ paymentId: other.payment_id, saleItemIds: [other.sale_item_id], trackingCode: 'B2' },
			],
			{ ...details, carrier: 'UPS', notify: false },
		);

		expect(shipped[0]?.map((sent) => [sent.id, sent.carrier, sent.tracking_code])).toEqual([
			[first.sale_item_id, 'UPS', 'A1'],
			[other.sale_item_id, 'UPS', 'B2'],
		]);
		expect(await row(first.sale_item_id)).toMatchObject({ shipment: { tracking_code: 'A1' } });
		expect(await row(other.sale_item_id)).toMatchObject({ shipment: { tracking_code: 'B2' } });
		expect(await row(second.sale_item_id)).toMatchObject({ ship_date: null, shipment: null });
		expect(await listOrderItems(db, { shipped: false })).toHaveLength(1);
	});

	it("counts an order's physical order items on each, including those filtered out", async () => {
		const { db, first, other, row } = await shippable();
		const [filtered] = await listOrderItems(db, { search: first.item_name });

		expect(await row(first.sale_item_id)).toMatchObject({ physical_items: 2 });
		expect(await row(other.sale_item_id)).toMatchObject({ physical_items: 1 });
		expect(filtered).toMatchObject({ sale_item_id: first.sale_item_id, physical_items: 2 });
	});

	it("ships only an order's unshipped order items, or all of them once none are left", async () => {
		const { db, call, shipped, first, second } = await shippable();
		const order = [{ paymentId: first.payment_id }];

		await markShipped(db, call, [{ ...order[0], saleItemIds: [first.sale_item_id] }], details);
		await markShipped(db, call, order, details);
		await markShipped(db, call, order, details);

		expect(shipped.map((sent) => sent.map((one) => one.id))).toEqual([
			[first.sale_item_id],
			[second.sale_item_id],
			[first.sale_item_id, second.sale_item_id],
		]);
	});

	it('makes the tracking code findable by table search', async () => {
		const { db, call, first } = await shippable();

		await markShipped(
			db,
			call,
			[{ paymentId: first.payment_id, trackingCode: 'JJD0099887766' }],
			details,
		);

		expect(
			(await listOrderItems(db, { search: '99887766' })).map((found) => found.payment_id),
		).toEqual([first.payment_id, first.payment_id]);
	});

	it('takes only web links as tracking URLs, before asking Bandcamp', async () => {
		const { db, call, shipped, first } = await shippable();

		await expect(
			markShipped(
				db,
				call,
				[{ paymentId: first.payment_id, trackingUrl: 'javascript:alert(1)' }],
				details,
			),
		).rejects.toThrow('http');
		expect(shipped).toEqual([]);
	});

	it('keeps showing shipments after a full resync and deleting all mirrored data', async () => {
		const { db, call, first } = await shippable();

		await markShipped(db, call, [{ paymentId: first.payment_id, trackingCode: 'JJD01' }], details);
		await deleteMirrored(db);
		await sync(db, call, { now, full: true });

		expect(
			(await listOrderItems(db, { search: 'JJD01' })).map((found) => found.shipment?.tracking_code),
		).toEqual(['JJD01', 'JJD01']);
	});
});

describe('an order', () => {
	it('has its order items, digital sales included, and every shipment, oldest first', async () => {
		const db = database();
		const first = item({ sub_total: 20, shipping: 5, tax: 2, order_total: 27 });
		const second = item({
			payment_id: first.payment_id,
			sub_total: 10,
			shipping: 3,
			tax: 1,
			order_total: 14,
			discount_code: 'FRIENDS',
		});
		const other = item();
		const album = reportRow({
			bandcamp_transaction_id: first.payment_id,
			sub_total: 7,
			item_total: 7,
		});
		const { call } = bandcamp(
			(body) => (body.band_id === 3 ? [first, second, other] : []),
			undefined,
			(body) => (body.band_id === 3 ? [album] : []),
		);

		await sync(db, call, { now });
		await markShipped(
			db,
			call,
			[{ paymentId: first.payment_id, saleItemIds: [first.sale_item_id], trackingCode: 'JJD01' }],
			{ carrier: 'DHL', shipDate: '2026-11-20', notify: false },
		);
		await markShipped(
			db,
			call,
			[{ paymentId: first.payment_id, saleItemIds: [second.sale_item_id] }],
			{ carrier: 'UPS', shipDate: '2026-11-30', notify: false },
		);

		const order = await loadOrder(db, first.payment_id);

		expect(order?.items.map((orderItem) => orderItem.sale_item_id).sort(byNumber)).toEqual(
			[first.sale_item_id, second.sale_item_id, album.bandcamp_transaction_item_id].sort(byNumber),
		);
		expect(order?.shipments).toEqual([
			{ carrier: 'DHL', tracking_code: 'JJD01', tracking_url: null, ship_date: '2026-11-20' },
			{ carrier: 'UPS', tracking_code: null, tracking_url: null, ship_date: '2026-11-30' },
		]);
		expect(order?.amounts).toEqual({
			subtotal: 37,
			shipping: 8,
			tax: 3,
			total: 48,
			discountCodes: ['FRIENDS'],
		});
	});

	it("isn't there once Bandcamp no longer returns it", async () => {
		expect(await loadOrder(database(), 1)).toBeNull();
	});
});

describe('order dates', () => {
	it("are stored in ISO 8601, from Bandcamp's format", async () => {
		const db = database();
		const sold = item({ order_date: '28 Oct 2026 18:40:00 GMT' });
		const { call } = bandcamp((body) => (body.band_id === 3 ? [sold] : []));

		await sync(db, call, { now });
		const [row] = await listOrderItems(db, {});

		expect(row?.order_date).toBe('2026-10-28T18:40:00.000Z');
	});
});

describe('table search', () => {
	/** Two order items of different buyers, the first with a shipment, synced. */
	async function searchable() {
		const db = database();
		const found = item({
			buyer_name: 'Ada Lovelace',
			buyer_email: 'ada@example.org',
			item_name: 'Analytical LP',
			sku: 'AE-LP-01',
			ship_to_city: 'Marylebone',
			buyer_note: 'Gift, no invoice please',
		});
		const other = item();
		const { call } = bandcamp((body) => (body.band_id === 3 ? [found, other] : []));

		await db.execute(
			"INSERT INTO shipments (id, payment_id, carrier, tracking_code, ship_date) VALUES (1, ?, 'DHL', 'JJD0099887766', '2026-11-02')",
			[found.payment_id],
		);
		await db.execute('INSERT INTO shipment_items VALUES (1, ?)', [found.sale_item_id]);
		await sync(db, call, { now });

		const search = async (text: string) =>
			(await listOrderItems(db, { search: text })).map((row) => row.sale_item_id);

		return { search, found: found.sale_item_id, other: other.sale_item_id };
	}

	it.each([
		['buyer name', 'lovelace'],
		['buyer email', 'ada@example.o'],
		['item name', 'analytical'],
		['artist', 'Artist'],
		['SKU', 'ae-lp'],
		['address', 'marylebone'],
		['buyer note', 'no invoice'],
		['tracking code', '99887766'],
	])('finds an order item by part of its %s, ignoring case', async (_field, text) => {
		const { search, found } = await searchable();

		expect(await search(text)).toContain(found);
	});

	it("finds an order item by its band's name, which the table doesn't show", async () => {
		const db = database();
		const labelled = item();
		const other = item();
		const { call } = bandcamp((body) => {
			if (body.band_id === 3) {
				return [other];
			}

			return body.band_id === 1 && body.member_band_id === undefined ? [labelled] : [];
		});

		await sync(db, call, { now });

		const rows = await listOrderItems(db, { search: 'label' });

		expect(rows.map((row) => row.sale_item_id)).toEqual([labelled.sale_item_id]);
	});

	it('leaves out order items without the text', async () => {
		const { search, found } = await searchable();

		expect(await search('Lovelace')).toEqual([found]);
	});

	it('works for text shorter than three characters', async () => {
		const { search, found } = await searchable();

		expect(await search('Ad')).toEqual([found]);
	});

	it('takes what was typed literally', async () => {
		const { search } = await searchable();

		expect(await search('"%_')).toEqual([]);
		expect(await search('%')).toEqual([]);
	});
});

describe('filters', () => {
	/** One order item per filter value, synced. Dates are at noon UTC, so they fall on the same day in any time zone. */
	async function filterable() {
		const db = database();
		const member = item({ order_date: '15 Oct 2026 12:00:00 GMT' });
		const refunded = item({ payment_state: 'refunded', order_date: '30 Sep 2026 12:00:00 GMT' });
		const shipped = item({
			ship_date: '20 Oct 2026 12:00:00 GMT',
			order_date: '31 Oct 2026 12:00:00 GMT',
		});
		const american = item({ ship_to_country: 'United States', ship_to_country_code: 'US' });
		const { call } = bandcamp((body) => {
			if (body.member_band_id) {
				return [member];
			}

			return body.band_id === 3 ? [refunded, shipped, american] : [];
		});

		await sync(db, call, { now });

		const ids = async (filters: Filters) =>
			(await listOrderItems(db, filters)).map((row) => row.sale_item_id).sort(byNumber);

		return {
			db,
			ids,
			member: member.sale_item_id,
			refunded: refunded.sale_item_id,
			shipped: shipped.sale_item_id,
			american: american.sale_item_id,
		};
	}

	it('narrows to a band', async () => {
		const { ids, member } = await filterable();

		expect(await ids({ bandId: 2 })).toEqual([member]);
	});

	it('narrows to one order, as the palette opens it', async () => {
		const { db, ids, american } = await filterable();
		const [row] = await listOrderItems(db, { search: 'United States' });

		expect(await ids({ paymentId: row?.payment_id })).toEqual([american]);
	});

	it('narrows to a payment state', async () => {
		const { ids, refunded } = await filterable();

		expect(await ids({ paymentState: 'refunded' })).toEqual([refunded]);
	});

	it('narrows to shipped or unshipped order items', async () => {
		const { ids, member, refunded, shipped, american } = await filterable();

		expect(await ids({ shipped: true })).toEqual([shipped]);
		expect(await ids({ shipped: false })).toEqual([member, refunded, american].sort(byNumber));
	});

	it('narrows to a ship-to country', async () => {
		const { ids, american } = await filterable();

		expect(await ids({ country: 'US' })).toEqual([american]);
	});

	it('offers every band and each ship-to country there is, by name', async () => {
		const { db } = await filterable();

		expect(await filterOptions(db)).toEqual({
			bands: [
				{ band_id: 3, name: 'Artist' },
				{ band_id: 1, name: 'Label' },
				{ band_id: 2, name: 'Member' },
			],
			countries: [
				{ code: 'DE', name: 'Germany' },
				{ code: 'US', name: 'United States' },
			],
		});
	});
});

describe('sorting', () => {
	it('sorts amounts by number, not as text', async () => {
		const db = database();
		const totals = [100, 9.5, 25].map((order_total) => item({ order_total }));
		const { call } = bandcamp((body) => (body.band_id === 3 ? totals : []));

		await sync(db, call, { now });
		const sorted = async (ascending: boolean) =>
			(await listOrderItems(db, {}, { column: 'amount', ascending })).map((row) => row.order_total);

		expect(await sorted(true)).toEqual([9.5, 25, 100]);
		expect(await sorted(false)).toEqual([100, 25, 9.5]);
	});

	it("lists the newest order first by default, keeping an order's items together", async () => {
		const db = database();
		const older = item({ order_date: '01 Oct 2026 12:00:00 GMT' });
		const first = item({ order_date: '01 Nov 2026 12:00:00 GMT' });
		const second = item({ order_date: first.order_date, payment_id: first.payment_id });
		const { call } = bandcamp((body) => (body.band_id === 3 ? [second, older, first] : []));

		await sync(db, call, { now });
		const rows = await listOrderItems(db, {});

		expect(rows.map((row) => row.sale_item_id)).toEqual([
			first.sale_item_id,
			second.sale_item_id,
			older.sale_item_id,
		]);
	});

	it('sorts by any one column', async () => {
		const db = database();
		const items = ['Zed', 'alpha', 'Mike'].map((buyer_name) => item({ buyer_name }));
		const { call } = bandcamp((body) => (body.band_id === 3 ? items : []));

		await sync(db, call, { now });
		const rows = await listOrderItems(db, {}, { column: 'buyer', ascending: true });

		expect(rows.map((row) => row.buyer_name)).toEqual(['alpha', 'Mike', 'Zed']);
	});
});

describe('item names', () => {
	it('splits "$release by $artist" into the title and the artist', () => {
		expect(splitItemName('Night Moves by The Band', 'The Band')).toEqual({
			title: 'Night Moves',
			artist: 'The Band',
		});
	});

	it('keeps " by " inside the title', () => {
		expect(splitItemName('Stand by Me by The Band', 'The Band')).toEqual({
			title: 'Stand by Me',
			artist: 'The Band',
		});
	});

	it('keeps " by " inside the artist', () => {
		expect(splitItemName('Night Moves by Stand by Me', 'Stand by Me')).toEqual({
			title: 'Night Moves',
			artist: 'Stand by Me',
		});
	});

	it.each([
		{ name: 'Tote bag', artist: 'The Band' },
		{ name: 'Night Moves by Someone Else', artist: 'The Band' },
		{ name: 'Night Moves by The Band', artist: '' },
	])('keeps $name whole when it doesn\'t end in " by $artist"', ({ name, artist }) => {
		expect(splitItemName(name, artist)).toEqual({ title: name, artist: null });
	});
});

describe('shipping addresses', () => {
	it('keep the state', () => {
		expect(shippingAddress(item({ ship_to_state: 'NY' }))).toContain('\nNY\n');
	});

	it('leave out a state of "Not available"', () => {
		expect(shippingAddress(item({ ship_to_state: 'Not available' }))).not.toContain(
			'Not available',
		);
	});
});

describe('years', () => {
	// Midsummer, so the year is the same in every time zone
	const row = (year: number, name: string) => ({ order_date: `${year}-06-15T12:00:00.000Z`, name });
	const names = (years: ReturnType<typeof byYear<{ order_date: string; name: string }>>) =>
		years.map(([year, rows]) => [year, rows.map((r) => r.name)]);

	it('puts the newest year first when sorted by date descending', () => {
		const rows = [row(2026, 'a'), row(2026, 'b'), row(2025, 'c')];

		expect(names(byYear(rows, { column: 'date', ascending: false }))).toEqual([
			[2026, ['a', 'b']],
			[2025, ['c']],
		]);
	});

	it('puts the oldest year first when sorted by date ascending', () => {
		const rows = [row(2025, 'c'), row(2026, 'a'), row(2026, 'b')];

		expect(names(byYear(rows, { column: 'date', ascending: true }))).toEqual([
			[2025, ['c']],
			[2026, ['a', 'b']],
		]);
	});

	it("keeps the newest year first under another column's sort, sorting within each year", () => {
		const rows = [row(2024, 'a'), row(2026, 'b'), row(2024, 'c'), row(2026, 'd')];

		expect(names(byYear(rows, { column: 'buyer', ascending: true }))).toEqual([
			[2026, ['b', 'd']],
			[2024, ['a', 'c']],
		]);
	});

	it('totals the amounts per currency', () => {
		const rows = [
			{ order_total: 20, currency: 'USD' },
			{ order_total: 7.5, currency: 'EUR' },
			{ order_total: 5, currency: 'USD' },
		];

		expect(totals(rows)).toEqual([
			{ currency: 'EUR', amount: 7.5 },
			{ currency: 'USD', amount: 25 },
		]);
	});

	it('has no years without rows', () => {
		expect(byYear([], { column: 'date', ascending: false })).toEqual([]);
	});
});
