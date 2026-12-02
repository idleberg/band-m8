import type Bandcamp from '@nutriot/bandcamp-api';
import { beginning, type Call, type Db } from './orders';

// ponytail: the package doesn't export its MerchItem type, so it's inferred from the call
export type MerchItem = Extract<
	Awaited<ReturnType<Bandcamp['getMerchDetails']>>,
	{ items: unknown }
>['items'][number];

/** A row of the table: an option at a shipping origin, or a merch item at one when it has no options. */
export interface MerchRow {
	band_id: number;
	band: string;
	package_id: number;
	option_id: number | null;
	origin_id: number;
	/** The shipping origin's name. */
	origin: string;
	title: string;
	album_title: string | null;
	option: string | null;
	sku: string | null;
	/** `null` is unlimited. */
	available: number | null;
	sold: number;
}

type FetchedRow = Omit<MerchRow, 'band' | 'origin'>;

/** A merch item's rows: one per option at each shipping origin, or one per origin without options. */
function rowsOf(item: MerchItem, bandId: number): FetchedRow[] {
	const unlimited = item.quantity_available === null;

	return item.origin_quantities.flatMap((origin): FetchedRow[] => {
		const shared = {
			band_id: bandId,
			package_id: item.package_id,
			origin_id: origin.origin_id,
			title: item.title,
			album_title: item.album_title,
		};

		if (origin.option_quantities.length === 0) {
			return [
				{
					...shared,
					option_id: null,
					option: null,
					sku: item.sku,
					available: unlimited ? null : origin.quantity_available,
					sold: origin.quantity_sold,
				},
			];
		}

		return origin.option_quantities.map((quantities) => {
			const option = item.options?.find((known) => known.option_id === quantities.option_id);

			return {
				...shared,
				option_id: quantities.option_id,
				option: option?.title ?? null,
				sku: option?.sku ?? null,
				available: unlimited ? null : quantities.quantity_available,
				sold: quantities.quantity_sold,
			};
		});
	});
}

/** "New York, United States", or just the country. */
const originName = (origin: { country_name: string; state_name: string | null }) =>
	[origin.state_name, origin.country_name].filter(Boolean).join(', ');

/** Fetches the merch of every band an order sync left, or of one band and its member bands, in full, then replaces
 * theirs, so a sync that fails anywhere leaves the database as it was. Labels go first, so a member band's own request
 * decides the band, as in an order sync. */
export async function syncMerch(db: Db, call: Call, bandId?: number) {
	const bands = await db.select<{ band_id: number; label_id: number | null }[]>(
		`SELECT band_id, label_id FROM bands ${bandId === undefined ? '' : 'WHERE ? IN (band_id, label_id)'}
		ORDER BY label_id IS NOT NULL, band_id`,
		bandId === undefined ? [] : [bandId],
	);
	const { shipping_origins: origins } = await call((api, token) =>
		api.getShippingOriginDetails(token),
	);
	const items = new Map<number, { item: MerchItem; owner: number }>();

	for (const band of bands) {
		const scope = band.label_id
			? { band_id: band.label_id, member_band_id: band.band_id }
			: { band_id: band.band_id };
		const { items: fetched } = await call((api, token) =>
			api.getMerchDetails(token, { ...scope, start_time: beginning }),
		);

		for (const item of fetched) {
			items.set(item.package_id, { item, owner: band.band_id });
		}
	}

	await db.execute('DELETE FROM shipping_origins');
	await db.execute(
		`INSERT INTO shipping_origins (origin_id, band_id, name)
		SELECT value ->> 'origin_id', value ->> 'band_id', value ->> 'name' FROM json_each(?)`,
		[JSON.stringify(origins.map((origin) => ({ ...origin, name: originName(origin) })))],
	);

	await db.execute('DELETE FROM merch WHERE band_id IN (SELECT value FROM json_each(?))', [
		JSON.stringify(bands.map((band) => band.band_id)),
	]);
	await db.execute(
		`INSERT INTO merch (band_id, package_id, option_id, origin_id, title, album_title, option, sku, available, sold)
		SELECT value ->> 'band_id', value ->> 'package_id', value ->> 'option_id', value ->> 'origin_id', value ->> 'title',
			value ->> 'album_title', value ->> 'option', value ->> 'sku', value ->> 'available', value ->> 'sold'
		FROM json_each(?)`,
		[JSON.stringify([...items.values()].flatMap(({ item, owner }) => rowsOf(item, owner)))],
	);
}

/** The table's filters and search. Each one left out doesn't narrow. */
export interface MerchFilters {
	search?: string;
	/** One merch item, as the palette opens it. */
	packageId?: number;
	bandId?: number;
	originId?: number;
	/** In stock, unlimited included, or sold out. */
	inStock?: boolean;
}

/** One `WHERE` condition per filter that is set, with its parameters in order. */
function where({ search = '', packageId, bandId, originId, inStock }: MerchFilters) {
	const conditions: string[] = [];
	const params: unknown[] = [];
	const text = search.trim();

	const add = (condition: string, ...values: unknown[]) => {
		conditions.push(condition);
		params.push(...values);
	};

	if (packageId !== undefined) {
		add('m.package_id = ?', packageId);
	}

	if (bandId !== undefined) {
		add('m.band_id = ?', bandId);
	}

	if (originId !== undefined) {
		add('m.origin_id = ?', originId);
	}

	if (inStock !== undefined) {
		add(inStock ? '(m.available IS NULL OR m.available > 0)' : 'm.available <= 0');
	}

	// ponytail: a LIKE scan, fine for a few thousand rows. An FTS table like the orders' if it isn't.
	if (text) {
		add(
			"concat_ws(char(10), m.title, m.album_title, m.sku) LIKE ? ESCAPE '\\'",
			`%${text.replaceAll(/[\\%_]/gu, '\\$&')}%`,
		);
	}

	return { sql: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', params };
}

/** What each sortable column sorts by. Text ignores case; unlimited stock sorts above any number. */
const sortable = {
	band: 'b.name COLLATE NOCASE',
	title: 'm.title COLLATE NOCASE',
	album: 'm.album_title COLLATE NOCASE',
	option: 'm.option COLLATE NOCASE',
	sku: 'm.sku COLLATE NOCASE',
	origin: 'origin COLLATE NOCASE',
	available: 'coalesce(m.available, 9e999)',
	sold: 'm.sold',
};

export type MerchColumn = keyof typeof sortable;

export interface MerchSort {
	column: MerchColumn;
	ascending: boolean;
}

export const defaultMerchSort: MerchSort = { column: 'title', ascending: true };

/** The rows the table shows, matching `filters`. Ties keep a merch item's rows together, its options in Bandcamp's
 * order. */
export function listMerch(
	db: Db,
	filters: MerchFilters,
	sort = defaultMerchSort,
): Promise<MerchRow[]> {
	const { sql, params } = where(filters);

	return db.select<MerchRow[]>(
		`SELECT m.band_id, b.name AS band, m.package_id, m.option_id, m.origin_id, coalesce(o.name, '') AS origin, m.title,
			m.album_title, m.option, m.sku, m.available, m.sold
		FROM merch m JOIN bands b USING (band_id) LEFT JOIN shipping_origins o USING (origin_id) ${sql}
		ORDER BY ${sortable[sort.column]} ${sort.ascending ? 'ASC' : 'DESC'}, m.title COLLATE NOCASE, m.package_id, origin,
			m.rowid`,
		params,
	);
}

/** What the band and shipping origin filters offer, by name. */
export async function merchFilterOptions(db: Db) {
	const [bands, origins] = await Promise.all([
		db.select<{ band_id: number; name: string }[]>(
			'SELECT band_id, name FROM bands ORDER BY name COLLATE NOCASE',
		),
		db.select<{ origin_id: number; name: string }[]>(
			'SELECT origin_id, name FROM shipping_origins ORDER BY name COLLATE NOCASE',
		),
	]);

	return { bands, origins };
}

/** How Bandcamp names what a row edits: its option, or its merch item when it has none. */
const target = (row: MerchRow) =>
	row.option_id === null
		? { id: row.package_id, id_type: 'p' as const }
		: { id: row.option_id, id_type: 'o' as const };

/** Sets a row's stock. Re-syncs its band's merch first; when Bandcamp's numbers changed since the row was shown, such
 * as by a sale, nothing is sent and the fresh row comes back, for a retry to start from. Otherwise Bandcamp gets the
 * new stock with the sold count it started from, which it checks, and returns null. A failed request changes nothing
 * locally. */
export async function editStock(
	db: Db,
	call: Call,
	row: MerchRow,
	available: number,
): Promise<MerchRow | null> {
	await syncMerch(db, call, row.band_id);

	const fresh = (await listMerch(db, { bandId: row.band_id })).find(
		(shown) =>
			shown.package_id === row.package_id &&
			shown.option_id === row.option_id &&
			shown.origin_id === row.origin_id,
	);

	if (!fresh) {
		throw new Error(`${row.title} is no longer on Bandcamp`);
	}

	if (fresh.available !== row.available || fresh.sold !== row.sold) {
		return fresh;
	}

	await call((api, token) =>
		api.updateQuantities(token, [
			{
				...target(row),
				quantity_sold: row.sold,
				quantity_available: available,
				origin_id: row.origin_id,
			},
		]),
	);

	await db.execute(
		'UPDATE merch SET available = ? WHERE package_id = ? AND option_id IS ? AND origin_id = ?',
		[available, row.package_id, row.option_id, row.origin_id],
	);

	return null;
}

/** Sets the SKU of a row's option, or of its merch item, at every shipping origin. Bandcamp first: a failed request
 * changes nothing locally. */
export async function editSku(db: Db, call: Call, row: MerchRow, sku: string) {
	const trimmed = sku.trim();

	await call((api, token) => api.updateSKU(token, [{ ...target(row), sku: trimmed }]));

	await db.execute('UPDATE merch SET sku = ? WHERE package_id = ? AND option_id IS ?', [
		trimmed,
		row.package_id,
		row.option_id,
	]);
}
