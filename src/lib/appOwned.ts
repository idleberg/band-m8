import { type Db, rebuildSearch, type Shipment, webLink } from './orders';
import { commands } from './palette';
import { importedTemplates, parseImportableTemplate, type StickerTemplate } from './stickers';

/** A shipment as exported, with the order items it covers. */
export type ExportedShipment = Shipment & { payment_id: number; sale_item_ids: number[] };

/** What was typed into the palette, and the key of the palette entry then picked. */
export interface LearnedAbbreviation {
	input: string;
	entry: string;
}

/** Who receipts are from, shared by all bands. The label tells them apart and isn't printed. */
export interface SellerAddress {
	id: number;
	label: string;
	name: string;
	address: string;
	footer: string;
	/** Printed small at the foot of a receipt. */
	fine_print: string;
	is_default: boolean;
	/** The path of the logo's file in the app's data folder, if it has one. */
	logo: string | null;
}

/** A seller address as exported, without its ID, and without its logo, whose file stays on this machine. */
export type ExportedSellerAddress = Omit<SellerAddress, 'id' | 'logo'>;

/** Everything only Band M8 holds (ADR 0003), as Settings exports it. */
export interface AppOwned {
	version: 3;
	shipments: ExportedShipment[];
	learned_abbreviations: LearnedAbbreviation[];
	seller_addresses: ExportedSellerAddress[];
	/** The sticker templates imported in Settings, each as its file reads, without the version. */
	sticker_templates: StickerTemplate[];
}

/** The seller addresses, the default first, then by label. */
export async function sellerAddresses(db: Db): Promise<SellerAddress[]> {
	const rows = await db.select<(Omit<SellerAddress, 'is_default'> & { is_default: number })[]>(
		'SELECT id, label, name, address, footer, fine_print, is_default, logo FROM seller_addresses ORDER BY is_default DESC, label',
	);

	return rows.map((row) => ({ ...row, is_default: row.is_default === 1 }));
}

/** Makes one seller address the default when none is, so there's always one while any exist: the one labelled
 * `preferred`, if any, or else the first by label. */
const keepDefault = (db: Db, preferred = '') =>
	db.execute(
		`UPDATE seller_addresses SET is_default = true
		WHERE id = (SELECT id FROM seller_addresses ORDER BY label = ? DESC, label LIMIT 1)
		AND NOT EXISTS (SELECT 1 FROM seller_addresses WHERE is_default)`,
		[preferred],
	);

/** Adds a seller address from Settings, or changes the one with `id`. The first one added becomes the default. Its
 * label is trimmed, and refused when empty or another one's already, in any case. A change leaves the logo as it is
 * unless `logo` is given: a path, or `null` to remove it. */
export async function saveSellerAddress(
	db: Db,
	{
		id,
		...fields
	}: Omit<ExportedSellerAddress, 'is_default'> & { id?: number; logo?: string | null },
) {
	const label = fields.label.trim();

	if (!label) {
		throw new Error('A seller address needs a label');
	}

	const taken = await db.select<unknown[]>(
		'SELECT 1 FROM seller_addresses WHERE label = ? AND id IS NOT ?',
		[label, id ?? null],
	);

	if (taken.length > 0) {
		throw new Error(`There's already a seller address labelled “${label}”`);
	}

	const values = [label, fields.name, fields.address, fields.footer, fields.fine_print];

	if (id === undefined) {
		await db.execute(
			'INSERT INTO seller_addresses (label, name, address, footer, fine_print, logo) VALUES (?, ?, ?, ?, ?, ?)',
			[...values, fields.logo ?? null],
		);
	} else {
		await db.execute(
			`UPDATE seller_addresses SET label = ?, name = ?, address = ?, footer = ?, fine_print = ?,
			logo = CASE WHEN ? THEN ? ELSE logo END WHERE id = ?`,
			[...values, fields.logo === undefined ? 0 : 1, fields.logo ?? null, id],
		);
	}

	await keepDefault(db);
}

/** Makes a seller address the default instead of the one that was. */
export async function makeDefaultAddress(db: Db, id: number) {
	await db.execute(
		'UPDATE seller_addresses SET is_default = (id = ?) WHERE EXISTS (SELECT 1 FROM seller_addresses WHERE id = ?)',
		[id, id],
	);
}

/** Deletes a seller address from Settings. When it was the default, the first left by label becomes it. */
export async function deleteSellerAddress(db: Db, id: number) {
	await db.execute('DELETE FROM seller_addresses WHERE id = ?', [id]);
	await keepDefault(db);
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
		version: 3,
		shipments: (await listShipments(db)).map(({ id: _, ...shipment }) => shipment),
		learned_abbreviations: learned,
		seller_addresses: (await sellerAddresses(db)).map(({ id: _, logo: __, ...address }) => address),
		sticker_templates: await importedTemplates(db),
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

const isSellerAddress = (value: unknown) => {
	const address = (value ?? {}) as Partial<Record<keyof ExportedSellerAddress, unknown>>;

	return (
		typeof address.label === 'string' &&
		address.label.trim() !== '' &&
		typeof address.name === 'string' &&
		typeof address.address === 'string' &&
		typeof address.footer === 'string' &&
		// Exports from before fine print have none
		(address.fine_print === undefined || typeof address.fine_print === 'string') &&
		typeof address.is_default === 'boolean'
	);
};

/** Reads a sticker template as an export holds it, as its file would be read. Throws for one
 * `parseImportableTemplate` refuses. */
const readExportedTemplate = (value: unknown) =>
	parseImportableTemplate(JSON.stringify({ ...(value as object), version: 1 }));

const isStickerTemplate = (value: unknown) => {
	try {
		readExportedTemplate(value);

		return true;
	} catch {
		return false;
	}
};

/** An export as read for import. Version 1 came before seller addresses, version 2 before sticker templates. */
type Imported = Omit<AppOwned, 'version' | 'seller_addresses' | 'sticker_templates'> & {
	version: 1 | 2 | 3;
	seller_addresses?: ExportedSellerAddress[];
	sticker_templates?: unknown[];
};

/** Whether a file read for import is an export this version can read. */
function isAppOwned(data: unknown): data is Imported {
	const {
		version,
		shipments,
		learned_abbreviations,
		seller_addresses: addresses = [],
		sticker_templates: stickerTemplates = [],
	} = (data ?? {}) as Partial<Record<keyof AppOwned, unknown>>;

	return (
		(version === 1 || version === 2 || version === 3) &&
		Array.isArray(stickerTemplates) &&
		stickerTemplates.every(isStickerTemplate) &&
		Array.isArray(shipments) &&
		shipments.every(isShipment) &&
		Array.isArray(learned_abbreviations) &&
		learned_abbreviations.every(isAbbreviation) &&
		Array.isArray(addresses) &&
		addresses.every(isSellerAddress) &&
		// Labels are unique in any case, as in the database
		new Set(addresses.map((address) => address.label.trim().toLowerCase())).size ===
			addresses.length
	);
}

/** App-owned data whose mirrored counterpart Bandcamp no longer returns: shipments none of whose order items are
 * mirrored, and learned abbreviations whose palette entry is gone. None before a sync filled the mirror, which a sync
 * does for every band at once or not at all, so nothing turns orphan just because the mirror was deleted. */
export async function orphans(db: Db) {
	const synced = await db.select<unknown[]>(
		'SELECT 1 FROM bands WHERE synced_at IS NOT NULL LIMIT 1',
	);

	if (synced.length === 0) {
		return { shipments: [], learnedAbbreviations: [] };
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
 * abbreviation already there keeps its entry, since it was learned later than an export of a backup, and a seller
 * address already there by its label is kept the same way, along with the default, as is a sticker template already
 * there by its id. A file that isn't a readable export is refused whole. */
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

	const addresses = data.seller_addresses ?? [];

	await db.execute(
		`INSERT INTO seller_addresses (label, name, address, footer, fine_print)
		SELECT trim(value ->> 'label'), value ->> 'name', value ->> 'address', value ->> 'footer',
		coalesce(value ->> 'fine_print', '') FROM json_each(?) WHERE true
		ON CONFLICT (label) DO NOTHING`,
		[JSON.stringify(addresses)],
	);
	await keepDefault(db, addresses.find((address) => address.is_default)?.label.trim());

	// Read again, so one left without its defaults gets them, as from its file
	const stickerTemplates = (data.sticker_templates ?? []).map(readExportedTemplate);

	await db.execute(
		`INSERT INTO sticker_templates (id, template) SELECT value ->> 'id', value FROM json_each(?) WHERE true
		ON CONFLICT (id) DO NOTHING`,
		[JSON.stringify(stickerTemplates)],
	);

	await rebuildSearch(db);
}
