import type Bandcamp from '@nutriot/bandcamp-api';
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

/** An order item as the table shows it: dates in ISO 8601, and the name of its band. */
export type OrderRow = OrderItem & { band_id: number; band: string };

/** Earlier than any Bandcamp sale, so a band's first sync, and every sync's unshipped order items, reach back to its
 * first sale, whatever `get_orders` does without a start time. */
const beginning = '2000-01-01 00:00:00';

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
	const recent = bandcampTime(new Date(now.getTime() - recentDays * 24 * 60 * 60 * 1000));

	// By sale item, so a member band's own request, which comes after its label's, decides the band
	const items = new Map<number, OrderItem & { band_id: number }>();
	const fullySynced: number[] = [];

	for (const band of bands) {
		const scope = band.label_id
			? { band_id: band.label_id, member_band_id: band.band_id }
			: { band_id: band.band_id };
		const whole = full || !synced.has(band.band_id);
		const bodies = whole
			? [{ ...scope, start_time: beginning }]
			: [
					{ ...scope, unshipped_only: true, start_time: beginning },
					{ ...scope, start_time: recent },
				];

		for (const body of bodies) {
			const { items: fetched } = await call((api, token) => getOrders(api, token, body));

			for (const fetchedItem of fetched) {
				items.set(fetchedItem.sale_item_id, {
					...fetchedItem,
					order_date: isoTime(fetchedItem.order_date) as string,
					ship_date: isoTime(fetchedItem.ship_date),
					band_id: band.band_id,
				});
			}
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

	await db.execute(
		`INSERT INTO order_items (sale_item_id, band_id, data)
		SELECT value ->> 'sale_item_id', value ->> 'band_id', value FROM json_each(?) WHERE true
		ON CONFLICT (sale_item_id) DO UPDATE SET band_id = excluded.band_id, data = excluded.data`,
		[JSON.stringify([...items.values()])],
	);

	await db.execute(
		'UPDATE bands SET synced_at = ? WHERE band_id IN (SELECT value FROM json_each(?))',
		[now.toISOString(), JSON.stringify(fullySynced)],
	);

	await rebuildSearch(db);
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
/** Fills the table search's index from the order items and their shipments' tracking codes. */
async function rebuildSearch(db: Db) {
	await db.execute('DELETE FROM order_search');
	await db.execute(
		`INSERT INTO order_search (rowid, text)
		SELECT o.sale_item_id, concat_ws(char(10), ${searched}, (
			SELECT group_concat(s.tracking_code, char(10)) FROM shipment_items si JOIN shipments s ON s.id = si.shipment_id
			WHERE si.sale_item_id = o.sale_item_id
		))
		FROM order_items o`,
	);
}

/** "Delete all mirrored data" in Settings. App-owned data stays, and the next sync fetches every band's whole history. */
export async function deleteMirrored(db: Db) {
	for (const table of ['order_search', 'order_items', 'bands']) {
		await db.execute(`DELETE FROM ${table}`);
	}
}

export type PaymentState = OrderItem['payment_state'];

/** The table's filters and search. Each one left out doesn't narrow. */
export interface Filters {
	search?: string;
	bandId?: number;
	paymentState?: PaymentState;
	shipped?: boolean;
	/** Order dates as `YYYY-MM-DD` in the system's time zone, both days included. */
	from?: string;
	to?: string;
	/** A ship-to country code. */
	country?: string;
}

/** The start of a `YYYY-MM-DD` day in the system's time zone, `days` later, in ISO 8601. */
function startOfDay(date: string, days = 0) {
	const start = new Date(`${date}T00:00`);

	start.setDate(start.getDate() + days);

	return start.toISOString();
}

/** Trigrams can't match text shorter than three characters. */
const trigramLength = 3;

/** One `WHERE` condition per filter that is set, with its parameters in order. */
function where({ search = '', bandId, paymentState, shipped, from, to, country }: Filters) {
	const conditions: string[] = [];
	const params: unknown[] = [];
	const text = search.trim();

	const add = (condition: string, ...values: unknown[]) => {
		conditions.push(condition);
		params.push(...values);
	};

	if (bandId !== undefined) {
		add('o.band_id = ?', bandId);
	}

	if (paymentState) {
		add('o.payment_state = ?', paymentState);
	}

	if (shipped !== undefined) {
		add(`o.ship_date IS ${shipped ? 'NOT ' : ''}NULL`);
	}

	if (from) {
		add('o.order_date >= ?', startOfDay(from));
	}

	if (to) {
		add('o.order_date < ?', startOfDay(to, 1));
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
	band: 'b.name COLLATE NOCASE',
	buyer: 'o.buyer_name COLLATE NOCASE',
	item: 'o.item_name COLLATE NOCASE',
	quantity: 'o.quantity',
	amount: 'o.order_total',
	payment: 'o.payment_state',
	country: 'o.ship_to_country COLLATE NOCASE',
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
	const rows = await db.select<{ data: string; band: string }[]>(
		`SELECT o.data, b.name AS band FROM order_items o JOIN bands b USING (band_id) ${sql}
		ORDER BY ${sortable[sort.column]} ${sort.ascending ? 'ASC' : 'DESC'}, o.order_date DESC, o.payment_id, o.sale_item_id`,
		params,
	);

	return rows.map((row) => ({ ...JSON.parse(row.data), band: row.band }));
}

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
