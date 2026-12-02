import { type Db, rebuildSearch, type Shipment, webLink } from './orders';
import { commands } from './palette';

/** A shipment as exported, with the order items it covers. */
export type ExportedShipment = Shipment & { payment_id: number; sale_item_ids: number[] };

/** What was typed into the palette, and the key of the palette entry then picked. */
export interface LearnedAbbreviation {
	input: string;
	entry: string;
}

/** Who a band's receipts and packing slips are from. A band without them prints with its own name. */
export interface SellerDetails {
	band_id: number;
	name: string;
	address: string;
	footer: string;
}

/** Every band's seller details that were saved, orphans included. */
export const sellerDetails = (db: Db) =>
	db.select<SellerDetails[]>(
		'SELECT band_id, name, address, footer FROM seller_details ORDER BY band_id',
	);

/** Sets a band's seller details, from Settings. */
export async function saveSellerDetails(db: Db, details: SellerDetails) {
	await db.execute(
		`INSERT INTO seller_details (band_id, name, address, footer) VALUES (?, ?, ?, ?)
		ON CONFLICT (band_id) DO UPDATE SET name = excluded.name, address = excluded.address, footer = excluded.footer`,
		[details.band_id, details.name, details.address, details.footer],
	);
}

/** Everything only Band M8 holds (ADR 0003), as Settings exports it. */
export interface AppOwned {
	version: 2;
	shipments: ExportedShipment[];
	learned_abbreviations: LearnedAbbreviation[];
	seller_details: SellerDetails[];
}

/** The shipments with their order items, oldest first. */
const shipmentsSql = `SELECT s.id, s.payment_id, json_group_array(si.sale_item_id ORDER BY si.sale_item_id) AS sale_item_ids,
	s.carrier, s.tracking_code, s.tracking_url, s.ship_date
	FROM shipments s JOIN shipment_items si ON si.shipment_id = s.id`;

async function listShipments(db: Db, where = '') {
	const rows = await db.select<
		(Omit<ExportedShipment, 'sale_item_ids'> & { id: number; sale_item_ids: string })[]
	>(`${shipmentsSql} ${where} GROUP BY s.id ORDER BY s.id`);

	return rows.map((row) => ({ ...row, sale_item_ids: JSON.parse(row.sale_item_ids) as number[] }));
}

/** All app-owned data, for Settings to save as JSON. Mirrored data is left out, since a sync fetches it again. */
export async function exportAppOwned(db: Db): Promise<AppOwned> {
	const learned = await db.select<LearnedAbbreviation[]>(
		'SELECT input, entry FROM learned_abbreviations ORDER BY input',
	);

	return {
		version: 2,
		shipments: (await listShipments(db)).map(({ id: _, ...shipment }) => shipment),
		learned_abbreviations: learned,
		seller_details: await sellerDetails(db),
	};
}

const isId = (value: unknown) => Number.isSafeInteger(value);
const isText = (value: unknown) => value === null || typeof value === 'string';
const day = /^\d{4}-\d{2}-\d{2}$/u;
const isDay = (value: unknown) => typeof value === 'string' && day.test(value);

/** Whether a shipment would show as one: a tracking URL becomes a link, so it must be a web link. */
const isShipment = (value: unknown) => {
	const shipment = (value ?? {}) as Partial<Record<keyof ExportedShipment, unknown>>;
	const { sale_item_ids: ids, tracking_url: url } = shipment;

	return (
		isId(shipment.payment_id) &&
		Array.isArray(ids) &&
		ids.length > 0 &&
		ids.every(isId) &&
		new Set(ids).size === ids.length &&
		isText(shipment.carrier) &&
		isText(shipment.tracking_code) &&
		(url === null || (typeof url === 'string' && webLink.test(url))) &&
		isDay(shipment.ship_date)
	);
};

const isAbbreviation = (value: unknown) => {
	const { input, entry } = (value ?? {}) as Partial<Record<keyof LearnedAbbreviation, unknown>>;

	return typeof input === 'string' && typeof entry === 'string';
};

const isSellerDetails = (value: unknown) => {
	const details = (value ?? {}) as Partial<Record<keyof SellerDetails, unknown>>;

	return (
		isId(details.band_id) &&
		typeof details.name === 'string' &&
		typeof details.address === 'string' &&
		typeof details.footer === 'string'
	);
};

/** An export as read for import. Version 1 came before seller details. */
type Imported = Omit<AppOwned, 'version' | 'seller_details'> & {
	version: 1 | 2;
	seller_details?: SellerDetails[];
};

/** Whether a file read for import is an export this version can read. */
function isAppOwned(data: unknown): data is Imported {
	const {
		version,
		shipments,
		learned_abbreviations,
		seller_details: details = [],
	} = (data ?? {}) as Partial<Record<keyof AppOwned, unknown>>;

	return (
		(version === 1 || version === 2) &&
		Array.isArray(shipments) &&
		shipments.every(isShipment) &&
		Array.isArray(learned_abbreviations) &&
		learned_abbreviations.every(isAbbreviation) &&
		Array.isArray(details) &&
		details.every(isSellerDetails)
	);
}

/** App-owned data whose mirrored counterpart Bandcamp no longer returns: shipments none of whose order items are
 * mirrored, learned abbreviations whose palette entry is gone, and seller details whose band is. None before a sync
 * filled the mirror, which a sync does for every band at once or not at all, so nothing turns orphan just because the
 * mirror was deleted. */
export async function orphans(db: Db) {
	const synced = await db.select<unknown[]>(
		'SELECT 1 FROM bands WHERE synced_at IS NOT NULL LIMIT 1',
	);

	if (synced.length === 0) {
		return { shipments: [], learnedAbbreviations: [], sellerDetails: [] };
	}

	const learnedAbbreviations = await db.select<LearnedAbbreviation[]>(
		`SELECT input, entry FROM learned_abbreviations WHERE entry NOT IN (
			SELECT 'order:' || payment_id FROM order_items
			UNION SELECT 'merch:' || package_id FROM merch
			UNION SELECT 'band:' || band_id FROM bands
			UNION SELECT 'command:' || value FROM json_each(?)
		) ORDER BY input`,
		[JSON.stringify(Object.keys(commands))],
	);

	return {
		shipments: await listShipments(
			db,
			'WHERE NOT EXISTS (SELECT 1 FROM shipment_items i JOIN order_items USING (sale_item_id) WHERE i.shipment_id = s.id)',
		),
		learnedAbbreviations,
		sellerDetails: await db.select<SellerDetails[]>(
			`SELECT band_id, name, address, footer FROM seller_details WHERE band_id NOT IN (SELECT band_id FROM bands)
			ORDER BY band_id`,
		),
	};
}

/** Deletes an orphan shipment from Settings. Its order items go along, though the foreign key would take them anyway. */
export async function deleteShipment(db: Db, id: number) {
	await db.execute('DELETE FROM shipment_items WHERE shipment_id = ?', [id]);
	await db.execute('DELETE FROM shipments WHERE id = ?', [id]);
}

/** Deletes an orphan learned abbreviation from Settings. */
export async function deleteLearnedAbbreviation(db: Db, input: string) {
	await db.execute('DELETE FROM learned_abbreviations WHERE input = ?', [input]);
}

/** Deletes an orphan band's seller details from Settings. */
export async function deleteSellerDetails(db: Db, bandId: number) {
	await db.execute('DELETE FROM seller_details WHERE band_id = ?', [bandId]);
}

/** A shipment's fields in a fixed order, so equal shipments compare equal. */
const same = ({
	payment_id,
	sale_item_ids,
	carrier,
	tracking_code,
	tracking_url,
	ship_date,
}: ExportedShipment) =>
	JSON.stringify([payment_id, sale_item_ids, carrier, tracking_code, tracking_url, ship_date]);

/** Adds an export's app-owned data to what's there, so importing the same file twice changes nothing. A learned
 * abbreviation already there keeps its entry, since it was learned later than an export of a backup, and a band's
 * seller details already there are kept the same way. A file that isn't a readable export is refused whole. */
export async function importAppOwned(db: Db, file: string) {
	let data: unknown;

	try {
		data = JSON.parse(file);
	} catch {
		// Refused below, with the same message as any other file that isn't an export
	}

	if (!isAppOwned(data)) {
		throw new Error("This file isn't a Band M8 export, or comes from a later version");
	}

	const existing = new Set((await listShipments(db)).map(same));

	// Added as they're seen, so a shipment that appears twice in the file is skipped the second time too
	const added = data.shipments.filter((shipment) => {
		const seen = existing.has(same(shipment));

		existing.add(same(shipment));

		return !seen;
	});

	for (const shipment of added) {
		const [{ id }] = await db.select<[{ id: number }]>(
			`INSERT INTO shipments (payment_id, carrier, tracking_code, tracking_url, ship_date) VALUES (?, ?, ?, ?, ?)
			RETURNING id`,
			[
				shipment.payment_id,
				shipment.carrier,
				shipment.tracking_code,
				shipment.tracking_url,
				shipment.ship_date,
			],
		);

		await db.execute(
			'INSERT INTO shipment_items (shipment_id, sale_item_id) SELECT ?, value FROM json_each(?)',
			[id, JSON.stringify(shipment.sale_item_ids)],
		);
	}

	await db.execute(
		`INSERT INTO learned_abbreviations (input, entry) SELECT value ->> 'input', value ->> 'entry' FROM json_each(?) WHERE true
		ON CONFLICT (input) DO NOTHING`,
		[JSON.stringify(data.learned_abbreviations)],
	);

	await db.execute(
		`INSERT INTO seller_details (band_id, name, address, footer)
		SELECT value ->> 'band_id', value ->> 'name', value ->> 'address', value ->> 'footer' FROM json_each(?) WHERE true
		ON CONFLICT (band_id) DO NOTHING`,
		[JSON.stringify(data.seller_details ?? [])],
	);

	await rebuildSearch(db);
}
