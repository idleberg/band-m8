import type Bandcamp from '@nutriot/bandcamp-api';
import {
	array,
	boolean,
	description,
	type InferOutput,
	metadata,
	nullable,
	number,
	picklist,
	pipe,
	strictObject,
	string,
	title,
} from 'valibot';
import { flatten, type Session } from './bandcamp.svelte';

/** What the app needs of tauri-plugin-sql's `Database`, so tests can run the same SQL in Node. */
export interface Db {
	execute: (sql: string, params?: unknown[]) => Promise<unknown>;
	select: <T>(sql: string, params?: unknown[]) => Promise<T>;
}

export type Call = Session['call'];

type OrdersBody = Parameters<Bandcamp['getOrders']>[1];

/** Pins `getOrders` to its v4 overload, whose items are typed. */
const getOrders = (api: Bandcamp, token: string, body: OrdersBody) => api.getOrders(token, body);

// ponytail: the package doesn't export its OrderItem type, so it's inferred from the call
export type OrderItem = Extract<
	Awaited<ReturnType<typeof getOrders>>,
	{ items: unknown }
>['items'][number];

/** App-owned record of a parcel sent for order items of one order. Bandcamp gets the carrier and tracking code too,
 * but never returns them. */
export interface Shipment {
	carrier: string | null;
	tracking_code: string | null;
	tracking_url: string | null;
	/** `YYYY-MM-DD`. */
	ship_date: string;
}

/** An order item as the table shows it: dates in ISO 8601, the name of its band, and its latest shipment. One shipped
 * on bandcamp.com has a ship date but no shipment. A digital sale has neither, and nothing to ship. */
export type OrderRow = OrderItem & {
	band_id: number;
	band: string;
	shipment: Shipment | null;
	digital: boolean;
	/** How many physical order items its order has, counting those the filters leave out. */
	physical_items: number;
};

/** Earlier than any Bandcamp sale, so a band's first sync, and every sync's unshipped order items, reach back to its
 * first sale, whatever `get_orders` does without a start time. */
export const beginning = '2000-01-01 00:00:00';

/** How far back a later sync fetches every order item, shipped or not. */
const recentDays = 90;

/** The UTC `YYYY-MM-DD HH:MM:SS` Bandcamp takes. */
function bandcampTime(date: Date) {
	return date.toISOString().slice(0, 19).replace('T', ' ');
}

/** Bandcamp's `01 Nov 2026 10:12:00 GMT`. */
const bandcampDate =
	/^(?<day>\d{1,2}) (?<month>\w{3}) (?<year>\d{4}) (?<hours>\d\d):(?<minutes>\d\d):(?<seconds>\d\d) GMT$/u;

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Bandcamp's date as ISO 8601, which sorts and compares as text. Parsed by hand, since engines disagree on that
 * format. */
function isoTime(time: string | null) {
	if (!time) {
		return null;
	}

	const parts = bandcampDate.exec(time)?.groups ?? {};
	const month = months.indexOf(parts.month ?? '');

	if (month < 0) {
		throw new Error(`Unexpected date from Bandcamp: ${time}`);
	}

	const { day, year, hours, minutes, seconds } = parts;

	return new Date(
		Date.UTC(Number(year), month, Number(day), Number(hours), Number(minutes), Number(seconds)),
	).toISOString();
}

const day = 24 * 60 * 60 * 1000;

/** Fetched order items by sale item, so a member band's own request, which comes after its label's, decides the band. */
type FetchedItems = Map<number, OrderItem & { band_id: number }>;

/** Fetches a band's order items for each request body into `items`, with Bandcamp's dates as ISO 8601. A member band's
 * go through its label. */
async function fetchOrderItems(
	call: Call,
	band: { band_id: number; label_id?: number | null },
	bodies: Omit<OrdersBody, 'band_id'>[],
	items: FetchedItems,
) {
	const scope = band.label_id
		? { band_id: band.label_id, member_band_id: band.band_id }
		: { band_id: band.band_id };

	for (const body of bodies) {
		const { items: fetched } = await call((api, token) =>
			getOrders(api, token, { ...scope, ...body }),
		);

		for (const fetchedItem of fetched) {
			items.set(fetchedItem.sale_item_id, {
				...fetchedItem,
				order_date: isoTime(fetchedItem.order_date) as string,
				ship_date: isoTime(fetchedItem.ship_date),
				band_id: band.band_id,
			});
		}
	}
}

type ReportBody = Parameters<Bandcamp['getSalesReport']>[1];

/** Pins `getSalesReport` to its v4 overload, whose rows are typed. */
const getSalesReport = (api: Bandcamp, token: string, body: ReportBody) =>
	api.getSalesReport(token, body);

/** One row of a sales report: a digital sale, or a package row standing for an order item. */
export type ReportRow = Extract<
	Awaited<ReturnType<typeof getSalesReport>>,
	{ report: unknown }
>['report'][number];

/** Fetches a band's digital sales into `items`, shaped as order items, from its sales report since `start`. The
 * report's package rows are the order items `get_orders` returns, so they're left out. Paid, since the report has no
 * payment state: a refunded or pending digital sale looks paid. A label's report leaves out its member bands, and
 * theirs can't be fetched, so it's never asked for. */
async function fetchDigitalSales(call: Call, bandId: number, start: string, items: FetchedItems) {
	const { report } = await call((api, token) =>
		getSalesReport(api, token, { band_id: bandId, start_time: start }),
	);

	for (const row of report.filter((reported) => reported.item_type !== 'package')) {
		// ponytail: the report's empty shipping fields are null where an order item's are text. The address and the table
		// search skip nulls, and a digital sale offers no address. Map each field if something reads them as text.
		items.set(row.bandcamp_transaction_item_id, {
			...row,
			sale_item_id: row.bandcamp_transaction_item_id,
			payment_id: row.bandcamp_transaction_id,
			order_date: isoTime(row.date) as string,
			paypal_id: row.paypal_transaction_id,
			payment_state: 'paid',
			// Named like an order item, so the table splits off the artist
			item_name: `${row.item_name} by ${row.artist}`,
			tax: row.seller_tax ?? 0,
			order_total: row.item_total,
			band_id: bandId,
			digital: true,
		} as unknown as OrderItem & { band_id: number });
	}
}

/** Inserts the order items, or replaces what Bandcamp changed. */
async function writeOrderItems(db: Db, items: FetchedItems) {
	await db.execute(
		`INSERT INTO order_items (sale_item_id, band_id, data)
		SELECT value ->> 'sale_item_id', value ->> 'band_id', value FROM json_each(?) WHERE true
		ON CONFLICT (sale_item_id) DO UPDATE SET band_id = excluded.band_id, data = excluded.data`,
		[JSON.stringify([...items.values()])],
	);
}

/** Fetches the bands' orders, then writes them, so a sync that fails anywhere leaves the database as it was. A band's
 * first sync, or every band's with `full`, fetches its whole history; later ones fetch every unshipped order item and
 * the last 90 days. */
export async function sync(db: Db, call: Call, { full = false, now = new Date() } = {}) {
	const { bands: listed } = await call((api, token) => api.getMyBands(token));
	const bands = flatten(listed);
	const synced = new Set(
		(
			await db.select<{ band_id: number }[]>(
				'SELECT band_id FROM bands WHERE synced_at IS NOT NULL',
			)
		).map((band) => band.band_id),
	);
	const recent = bandcampTime(new Date(now.getTime() - recentDays * day));
	const items: FetchedItems = new Map();
	const fullySynced: number[] = [];

	for (const band of bands) {
		const whole = full || !synced.has(band.band_id);
		const bodies = whole
			? [{ start_time: beginning }]
			: [{ unshipped_only: true, start_time: beginning }, { start_time: recent }];

		await fetchOrderItems(call, band, bodies, items);

		if (!band.label_id) {
			await fetchDigitalSales(call, band.band_id, whole ? beginning : recent, items);
		}

		if (whole) {
			fullySynced.push(band.band_id);
		}
	}

	// `WHERE true` tells SQLite the ON CONFLICT belongs to the INSERT, not to a join
	await db.execute(
		`INSERT INTO bands (band_id, name, subdomain, label_id)
		SELECT value ->> 'band_id', value ->> 'name', value ->> 'subdomain', value ->> 'label_id' FROM json_each(?) WHERE true
		ON CONFLICT (band_id) DO UPDATE SET name = excluded.name, subdomain = excluded.subdomain, label_id = excluded.label_id`,
		[JSON.stringify(bands)],
	);

	await writeOrderItems(db, items);

	await db.execute(
		'UPDATE bands SET synced_at = ? WHERE band_id IN (SELECT value FROM json_each(?))',
		[now.toISOString(), JSON.stringify(fullySynced)],
	);

	await rebuildSearch(db);
}

/** An order check: fetches each synced band's orders from a day before its newest known one, so an order that turned
 * paid since is fetched again, and writes them. Returns the order items of each order that is paid now but wasn't
 * known as paid, grouped by order. Written before they're returned, so a crash can drop a notification but never
 * repeat one. A band never synced waits for the next sync, which notifies about nothing. Labels go first, so a member
 * band's own request decides the band, as in a sync. Digital sales wait for the next sync too, and count neither as
 * known orders nor as known paid, even when they share a cart. */
export async function check(db: Db, call: Call): Promise<OrderItem[][]> {
	const bands = await db.select<
		{ band_id: number; label_id: number | null; newest: string | null }[]
	>(
		`SELECT b.band_id, b.label_id, max(o.order_date) AS newest FROM bands b LEFT JOIN order_items o ON o.band_id = b.band_id AND NOT o.digital
		WHERE b.synced_at IS NOT NULL GROUP BY b.band_id ORDER BY b.label_id IS NOT NULL, b.band_id`,
	);
	const items: FetchedItems = new Map();

	for (const band of bands) {
		const start = band.newest ? bandcampTime(new Date(Date.parse(band.newest) - day)) : beginning;

		await fetchOrderItems(call, band, [{ start_time: start }], items);
	}

	const paid = [...items.values()].filter((fetched) => fetched.payment_state === 'paid');
	const knownPaid = new Set(
		(
			await db.select<{ payment_id: number }[]>(
				`SELECT DISTINCT payment_id FROM order_items
				WHERE payment_state = 'paid' AND NOT digital AND payment_id IN (SELECT value FROM json_each(?))`,
				[JSON.stringify(paid.map((fetched) => fetched.payment_id))],
			)
		).map((known) => known.payment_id),
	);

	await writeOrderItems(db, items);
	await rebuildSearch(db);

	return [
		...Map.groupBy(
			paid.filter((fetched) => !knownPaid.has(fetched.payment_id)),
			(fetched) => fetched.payment_id,
		).values(),
	];
}

/** More new orders than this in one check make one summary notification. */
const notifiedSingly = 3;

/** British English, like the rest of the app, so the list has no serial comma. */
const buyers = new Intl.ListFormat('en-GB');

/** What to notify about the new orders of a check: one notification per order, or one for all of them when there are
 * more than three. Only a single order's carries its `paymentId`, so a click can open it. */
export function notifications(orders: OrderItem[][]) {
	if (orders.length > notifiedSingly) {
		return [
			{
				title: `${orders.length} new orders`,
				body: `From ${buyers.format(orders.map((order) => order[0]?.buyer_name ?? ''))}`,
			},
		];
	}

	return orders.map((order) => ({
		title: `New order from ${order[0]?.buyer_name}`,
		body: order.map((orderItem) => `${orderItem.quantity} × ${orderItem.item_name}`).join(', '),
		paymentId: order[0]?.payment_id,
	}));
}

/** How many orders are open: paid, with a physical order item not yet shipped. The dock badge shows it. */
export async function openOrders(db: Db) {
	const [row] = await db.select<{ open: number }[]>(
		`SELECT count(DISTINCT payment_id) AS open FROM order_items
		WHERE payment_state = 'paid' AND NOT digital AND ship_date IS NULL`,
	);

	return row?.open ?? 0;
}

/** The intervals Settings offers for order checks, in minutes. 0 is off. */
export const checkIntervals = [0, 5, 15, 30, 60, 180, 360, 720];

/** Order checks are looked at once a minute, so one is due half a minute early rather than a whole minute late. */
const tickSlack = 30 * 1000;

/** Whether an order check is due, `minutes` after the last one (ISO 8601). */
export function checkDue(last: string | null, minutes: number, now = new Date()) {
	if (minutes === 0) {
		return false;
	}

	return last === null || now.getTime() - Date.parse(last) >= minutes * 60 * 1000 - tickSlack;
}

/** The fields the table search looks in, one per line, so a match can't run from one field into the next. */
const searched = [
	'buyer_name',
	'buyer_email',
	'item_name',
	'artist',
	'sku',
	'ship_to_name',
	'ship_to_street',
	'ship_to_street_2',
	'ship_to_city',
	'ship_to_state',
	'ship_to_zip',
	'ship_to_country',
	'buyer_note',
]
	.map((field) => `o.data ->> '${field}'`)
	.join(', ');

// ponytail: rebuilt whole after each sync, which takes milliseconds for thousands of order items. Triggers if it doesn't.
/** Fills the table search's index from the order items, their band's name, which the table leaves to the filter, and
 * their shipments' tracking codes. */
export async function rebuildSearch(db: Db) {
	await db.execute('DELETE FROM order_search');
	await db.execute(
		`INSERT INTO order_search (rowid, text)
		SELECT o.sale_item_id, concat_ws(char(10), ${searched}, (SELECT name FROM bands b WHERE b.band_id = o.band_id), (
			SELECT group_concat(s.tracking_code, char(10)) FROM shipment_items si JOIN shipments s ON s.id = si.shipment_id
			WHERE si.sale_item_id = o.sale_item_id
		))
		FROM order_items o`,
	);
}

/** "Delete all mirrored data" in Settings. App-owned data stays, and the next sync fetches every band's whole history. */
export async function deleteMirrored(db: Db) {
	for (const table of ['order_search', 'order_items', 'merch', 'shipping_origins', 'bands']) {
		await db.execute(`DELETE FROM ${table}`);
	}
}

/** An order item's shipping address, one line per part, as it goes on a parcel. `withName: false` leaves the recipient out.
 * A state of "Not available", which a checkout can fill in for a country without states, is left out. */
export const shippingAddress = (orderItem: OrderItem, withName = true) =>
	[
		withName && orderItem.ship_to_name,
		orderItem.ship_to_street,
		orderItem.ship_to_street_2,
		[orderItem.ship_to_zip, orderItem.ship_to_city].filter(Boolean).join(' '),
		orderItem.ship_to_state !== 'Not available' && orderItem.ship_to_state,
		orderItem.ship_to_country,
	]
		.filter(Boolean)
		.join('\n');

/** Bandcamp's "$release by $artist" item name as its title and artist. Split at the artist, so a title with " by " in
 * it stays whole; a name that doesn't end in the artist is all title. */
export function splitItemName(name: string, artist: string | null) {
	const ending = ` by ${artist}`;

	return artist && name.endsWith(ending) && name.length > ending.length
		? { title: name.slice(0, -ending.length), artist }
		: { title: name, artist: null };
}

/** One order's part of a "mark shipped": which of its order items, and their tracking. */
export interface ShipmentDraft {
	paymentId: number;
	/** Left out, every order item of the order. */
	saleItemIds?: number[];
	trackingCode?: string;
	trackingUrl?: string;
}

/** What every shipment of one "mark shipped" shares. */
export interface ShipmentDetails {
	carrier?: string;
	/** `YYYY-MM-DD`. */
	shipDate: string;
	/** Whether Bandcamp emails the buyer. */
	notify: boolean;
}

/** Blank text is left out, rather than stored or sent empty. */
const filled = (value?: string) => value?.trim() || null;

/** Only web links, since it becomes a link in the table. */
export const webLink = /^https?:\/\//iu;

/** What marking a whole order shipped covers: its unshipped order items, so a split shipment doesn't send the earlier
 * parcel's items again. Once all are shipped, all of them, so tracking can be added to an order shipped on
 * bandcamp.com. Never its digital sales, which have nothing to ship. */
async function orderItemsToShip(db: Db, paymentId: number) {
	const items = await db.select<{ sale_item_id: number; ship_date: string | null }[]>(
		'SELECT sale_item_id, ship_date FROM order_items WHERE payment_id = ? AND NOT digital ORDER BY sale_item_id',
		[paymentId],
	);
	const unshipped = items.filter((item) => item.ship_date === null);

	return (unshipped.length > 0 ? unshipped : items).map((item) => item.sale_item_id);
}

/** Marks order items shipped on Bandcamp, then records one shipment per order. A failed request records nothing. */
export async function markShipped(
	db: Db,
	call: Call,
	drafts: ShipmentDraft[],
	{ carrier, shipDate, notify }: ShipmentDetails,
) {
	const shipments: (Omit<Shipment, 'ship_date'> & {
		payment_id: number;
		sale_item_ids: number[];
	})[] = [];

	for (const draft of drafts) {
		const trackingUrl = filled(draft.trackingUrl);

		if (trackingUrl && !webLink.test(trackingUrl)) {
			throw new Error(`A tracking URL starts with http:// or https://, not ${trackingUrl}`);
		}

		shipments.push({
			payment_id: draft.paymentId,
			sale_item_ids: draft.saleItemIds ?? (await orderItemsToShip(db, draft.paymentId)),
			carrier: filled(carrier),
			tracking_code: filled(draft.trackingCode),
			tracking_url: trackingUrl,
		});
	}

	// Noon UTC falls on the chosen day in nearly every time zone
	const shippedAt = `${shipDate} 12:00:00`;

	await call((api, token) =>
		api.updateShipped(
			token,
			shipments.flatMap((shipment) =>
				shipment.sale_item_ids.map((id) => ({
					id,
					id_type: 's' as const,
					shipped: true,
					notification: notify,
					ship_date: shippedAt,
					carrier: shipment.carrier ?? undefined,
					tracking_code: shipment.tracking_code ?? undefined,
				})),
			),
		),
	);

	for (const shipment of shipments) {
		const [{ id }] = await db.select<[{ id: number }]>(
			`INSERT INTO shipments (payment_id, carrier, tracking_code, tracking_url, ship_date) VALUES (?, ?, ?, ?, ?)
			RETURNING id`,
			[
				shipment.payment_id,
				shipment.carrier,
				shipment.tracking_code,
				shipment.tracking_url,
				shipDate,
			],
		);

		await db.execute(
			'INSERT INTO shipment_items (shipment_id, sale_item_id) SELECT ?, value FROM json_each(?)',
			[id, JSON.stringify(shipment.sale_item_ids)],
		);
	}

	// Bandcamp's copy is shipped now, so the mirror says so until the next sync brings Bandcamp's own ship date
	await db.execute(
		"UPDATE order_items SET data = json_set(data, '$.ship_date', ?) WHERE sale_item_id IN (SELECT value FROM json_each(?))",
		[
			`${shipDate}T12:00:00.000Z`,
			JSON.stringify(shipments.flatMap((shipment) => shipment.sale_item_ids)),
		],
	);

	await rebuildSearch(db);
}

export type PaymentState = OrderItem['payment_state'];

/** The table's filters and search. Each one left out doesn't narrow. */
export interface Filters {
	search?: string;
	/** One order, as the palette opens it. */
	paymentId?: number;
	bandId?: number;
	paymentState?: PaymentState;
	/** Either way, it leaves out digital sales, which have nothing to ship. */
	shipped?: boolean;
	/** Physical order items from `get_orders`, or digital sales from the sales report. */
	type?: 'physical' | 'digital';
	/** A ship-to country code. */
	country?: string;
}

/** Trigrams can't match text shorter than three characters. */
const trigramLength = 3;

/** One `WHERE` condition per filter that is set, with its parameters in order. */
function where({ search = '', paymentId, bandId, paymentState, shipped, type, country }: Filters) {
	const conditions: string[] = [];
	const params: unknown[] = [];
	const text = search.trim();

	const add = (condition: string, ...values: unknown[]) => {
		conditions.push(condition);
		params.push(...values);
	};

	if (paymentId !== undefined) {
		add('o.payment_id = ?', paymentId);
	}

	if (bandId !== undefined) {
		add('o.band_id = ?', bandId);
	}

	if (paymentState) {
		add('o.payment_state = ?', paymentState);
	}

	if (shipped !== undefined) {
		add(`o.ship_date IS ${shipped ? 'NOT ' : ''}NULL AND NOT o.digital`);
	}

	if (type) {
		add(`${type === 'physical' ? 'NOT ' : ''}o.digital`);
	}

	if (country) {
		add('o.ship_to_country_code = ?', country);
	}

	// A quoted phrase finds the text anywhere; shorter text is a LIKE on the same table, with its wildcards escaped
	if (text.length >= trigramLength) {
		add(
			'o.sale_item_id IN (SELECT rowid FROM order_search WHERE order_search MATCH ?)',
			`"${text.replaceAll('"', '""')}"`,
		);
	} else if (text) {
		add(
			"o.sale_item_id IN (SELECT rowid FROM order_search WHERE text LIKE ? ESCAPE '\\')",
			`%${text.replaceAll(/[\\%_]/gu, '\\$&')}%`,
		);
	}

	return { sql: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', params };
}

/** What each sortable column sorts by. Text ignores case; amounts and quantities are numbers. */
const sortable = {
	date: 'o.order_date',
	buyer: 'o.buyer_name COLLATE NOCASE',
	item: 'o.item_name COLLATE NOCASE',
	quantity: 'o.quantity',
	amount: 'o.order_total',
	payment: 'o.payment_state',
	shipped: 'o.ship_date',
};

export type SortColumn = keyof typeof sortable;

export interface Sort {
	column: SortColumn;
	ascending: boolean;
}

export const defaultSort: Sort = { column: 'date', ascending: false };

/** The order items the table shows, matching `filters`. Ties fall back to the newest order first, so an order's items
 * stay together where they can. */
export async function listOrderItems(
	db: Db,
	filters: Filters,
	sort = defaultSort,
): Promise<OrderRow[]> {
	const { sql, params } = where(filters);
	const rows = await db.select<
		{
			data: string;
			band: string;
			shipment: string | null;
			digital: number;
			physical_items: number;
		}[]
	>(
		`SELECT o.data, o.digital, b.name AS band, (
			SELECT COUNT(*) FROM order_items p WHERE p.payment_id = o.payment_id AND NOT p.digital
		) AS physical_items, (
			SELECT json_object('carrier', s.carrier, 'tracking_code', s.tracking_code, 'tracking_url', s.tracking_url, 'ship_date', s.ship_date)
			FROM shipment_items si JOIN shipments s ON s.id = si.shipment_id
			WHERE si.sale_item_id = o.sale_item_id ORDER BY s.id DESC LIMIT 1
		) AS shipment
		FROM order_items o JOIN bands b USING (band_id) ${sql}
		ORDER BY ${sortable[sort.column]} ${sort.ascending ? 'ASC' : 'DESC'}, o.order_date DESC, o.payment_id, o.sale_item_id`,
		params,
	);

	return rows.map((row) => ({
		...JSON.parse(row.data),
		band: row.band,
		shipment: row.shipment ? JSON.parse(row.shipment) : null,
		digital: Boolean(row.digital),
		physical_items: row.physical_items,
	}));
}

const text = (about: string) => pipe(string(), description(about));
const maybeText = (about: string) => pipe(nullable(string()), description(about));
const figure = (about: string) => pipe(number(), description(about));

const shipmentExport = strictObject({
	carrier: maybeText('Who carries the parcel.'),
	tracking_code: maybeText("The carrier's tracking code."),
	tracking_url: maybeText('Where to track the parcel.'),
	ship_date: text('When it was sent, as YYYY-MM-DD.'),
});

/** An order item in an order export: the fields of `get_orders`, then the app's own. Null where a digital sale has
 * nothing. */
const orderExportItem = strictObject({
	order_date: text('When it was ordered, in ISO 8601.'),
	sale_item_id: figure("Bandcamp's id of the order item."),
	payment_id: figure("Bandcamp's id of the order, which its order items share."),
	paypal_id: text("PayPal's id of the payment."),
	payment_state: pipe(
		picklist(['pending', 'paid', 'failed', 'refunded']),
		description('Whether it was paid. A digital sale is always paid.'),
	),
	sku: maybeText('The stock keeping unit.'),
	item_name: text('What was bought. A digital sale names its artist, as in "Album by Artist".'),
	item_url: text('Its page on Bandcamp.'),
	artist: text('Who it is by.'),
	option: maybeText('The option chosen, such as a size.'),
	quantity: figure('How many were bought.'),
	discount_code: maybeText('The discount code used.'),
	sub_total: figure('The price of all of them, without tax and shipping.'),
	tax: figure('The tax.'),
	shipping: pipe(nullable(number()), description('The shipping cost.')),
	order_total: figure('What the buyer paid for it, in `currency`.'),
	currency: text('The ISO 4217 code of the currency.'),
	ship_from_country_name: maybeText('The country it ships from.'),
	buyer_name: text("The buyer's name."),
	buyer_email: text("The buyer's email address."),
	buyer_phone: maybeText("The buyer's phone number."),
	buyer_note: maybeText('What the buyer wrote to the seller.'),
	ship_notes: maybeText('Notes on shipping.'),
	ship_to_name: maybeText('Who it ships to.'),
	ship_to_street: maybeText('The street it ships to.'),
	ship_to_street_2: maybeText("The street address's second line."),
	ship_to_city: maybeText('The city it ships to.'),
	ship_to_state: maybeText('The state or region it ships to.'),
	ship_to_zip: maybeText('The postcode it ships to.'),
	ship_to_country: maybeText('The country it ships to.'),
	ship_to_country_code: maybeText('The ISO 3166-1 alpha-2 code of the country it ships to.'),
	ship_to_phone: maybeText('The phone number to ship with.'),
	ship_date: maybeText('When Bandcamp has it as shipped, in ISO 8601. Null while unshipped.'),
	begins_shipping_on: maybeText('When a preorder starts shipping, as Bandcamp gives it.'),
	band_id: figure("Bandcamp's id of the band it was sold by."),
	band: text('The name of the band it was sold by.'),
	digital: pipe(boolean(), description('Whether it is a digital sale, with nothing to ship.')),
	shipment: pipe(
		nullable(shipmentExport),
		description(
			'The latest parcel Band M8 recorded for it. Null if none was, such as for one shipped on bandcamp.com.',
		),
	),
});

const orderExportSchema =
	'https://raw.githubusercontent.com/idleberg/band-m8/main/docs/order-export.schema.json';

/** An order export file. The JSON Schema in `docs/` is generated from this, by a test. */
export const orderExportFile = pipe(
	strictObject({
		$schema: text('Where the JSON Schema is, for editors.'),
		order_items: pipe(array(orderExportItem), description('The order items.')),
	}),
	title('Band M8 order export'),
	metadata({ $id: orderExportSchema }),
);

export type OrderExport = InferOutput<typeof orderExportFile>;

type OrderExportItem = OrderExport['order_items'][number];

/** An order export: every order item of `type`, or every one, whatever the table's filters, with all its fields, its
 * band and its latest shipment. Not the physical-item count, which only the table uses. A digital sale is cut to the
 * fields of an order item, so every order item has the same ones. */
export async function orderExport(db: Db, type?: Filters['type']): Promise<OrderExport> {
	const rows = await listOrderItems(db, { type });

	return {
		$schema: orderExportSchema,
		order_items: rows.map(({ physical_items, ...row }) =>
			row.digital ? digitalExportItem(row) : row,
		),
	};
}

/** A digital sale as an order item: without the sales report's own fields, and null for the order item fields the
 * report lacks. */
function digitalExportItem(row: Record<string, unknown>) {
	const fields = Object.keys(orderExportItem.entries).map((key) => [key, row[key] ?? null]);

	return Object.fromEntries(fields) as OrderExportItem;
}

export type Separator = ',' | ';';

/** The columns of a CSV order export: the schema's fields, in its order, with the shipment's own as `shipment_<field>`
 * in its place. */
const csvColumns = (Object.keys(orderExportItem.entries) as (keyof OrderExportItem)[]).flatMap<{
	name: string;
	value: (item: OrderExportItem) => unknown;
}>((key) =>
	key === 'shipment'
		? (Object.keys(shipmentExport.entries) as (keyof Shipment)[]).map((field) => ({
				name: `shipment_${field}`,
				value: (item: OrderExportItem) => item.shipment?.[field],
			}))
		: [{ name: key, value: (item: OrderExportItem) => item[key] }],
);

/** Starts a text cell a spreadsheet would run as a formula. */
const formulaLike = /^[=+\-@\t\r]/u;

const needsQuotes = /["\r\n]/u;

/** A cell per RFC 4180. With `;`, as where the decimal mark is a comma, numbers take a decimal comma, so a spreadsheet
 * reads them as numbers. Formula-like text gets a leading `'`, so a buyer's note can't run as one. */
function csvCell(value: unknown, separator: Separator) {
	let cell = String(value ?? '');

	if (typeof value === 'number' && separator === ';') {
		cell = cell.replace('.', ',');
	} else if (typeof value === 'string' && formulaLike.test(cell)) {
		cell = `'${cell}`;
	}

	if (cell.includes(separator) || needsQuotes.test(cell)) {
		return `"${cell.replaceAll('"', '""')}"`;
	}

	return cell;
}

/** An order export as CSV: a header row of the column names, then a row per order item. Every line ends in CRLF. */
export function orderExportCsv(items: OrderExportItem[], separator: Separator) {
	const header = csvColumns.map((column) => column.name);
	const rows = items.map((item) => csvColumns.map((column) => column.value(item)));

	return [header, ...rows]
		.map((row) => `${row.map((value) => csvCell(value, separator)).join(separator)}\r\n`)
		.join('');
}

export type Encoding = 'unicode' | 'western';

/** Each character of Windows-1252 at its byte, as the platform's decoder reads all 256. */
const windows1252 = new Map(
	Array.from(
		new TextDecoder('windows-1252').decode(Uint8Array.from({ length: 256 }, (_, byte) => byte)),
		(char, byte) => [char, byte],
	),
);

/** A CSV order export as a file's bytes. Unicode is UTF-8 with a BOM, so Excel shows umlauts; Western is
 * Windows-1252, for tools that can't read Unicode, with `?` for a character it can't hold. */
export function csvBytes(csv: string, encoding: Encoding) {
	if (encoding === 'unicode') {
		return new TextEncoder().encode(`\uFEFF${csv}`);
	}

	return Uint8Array.from(csv, (char) => windows1252.get(char) ?? 0x3f);
}

/** An order as its page shows it: its order items, digital sales included, its shipments, oldest first, and what its
 * order items add up to, in the order's one currency. Null once Bandcamp no longer returns it. */
export async function loadOrder(db: Db, paymentId: number) {
	const items = await listOrderItems(db, { paymentId });

	if (items.length === 0) {
		return null;
	}

	const shipments = await db.select<Shipment[]>(
		'SELECT carrier, tracking_code, tracking_url, ship_date FROM shipments WHERE payment_id = ? ORDER BY ship_date, id',
		[paymentId],
	);

	// A digital sale has no shipping
	const sum = (amount: (row: OrderRow) => number | null) =>
		items.reduce((total, row) => total + (amount(row) ?? 0), 0);

	return {
		items,
		shipments,
		amounts: {
			subtotal: sum((row) => row.sub_total),
			shipping: sum((row) => row.shipping),
			tax: sum((row) => row.tax),
			total: sum((row) => row.order_total),
			discountCodes: [...new Set(items.map((row) => row.discount_code).filter(Boolean))],
		},
	};
}

export type Order = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;

/** Sorted rows split by the year their date shows, in the system's time zone, keeping their order within each year.
 * Newest year first, unless sorted by date ascending. */
export function byYear<Row extends { order_date: string }>(rows: Row[], sort: Sort) {
	const years = [...Map.groupBy(rows, (row) => new Date(row.order_date).getFullYear())];
	const ascending = sort.column === 'date' && sort.ascending;

	return years.sort(([a], [b]) => (ascending ? a - b : b - a));
}

/** What the rows' amounts add up to, one sum per currency, since bands can sell in different ones. By currency code. */
export const totals = (rows: Pick<OrderItem, 'order_total' | 'currency'>[]) =>
	[...Map.groupBy(rows, (row) => row.currency)]
		.map(([currency, group]) => ({
			currency,
			amount: group.reduce((sum, row) => sum + row.order_total, 0),
		}))
		.sort((a, b) => a.currency.localeCompare(b.currency));

/** What the band and ship-to country filters offer, by name. */
export async function filterOptions(db: Db) {
	const [bands, countries] = await Promise.all([
		db.select<{ band_id: number; name: string }[]>(
			'SELECT band_id, name FROM bands ORDER BY name COLLATE NOCASE',
		),
		db.select<{ code: string; name: string }[]>(
			`SELECT DISTINCT ship_to_country_code AS code, ship_to_country AS name FROM order_items
			WHERE code != '' ORDER BY name COLLATE NOCASE`,
		),
	]);

	return { bands, countries };
}
