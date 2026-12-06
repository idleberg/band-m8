import { describe, expect, it } from 'vitest';
import type { Db } from './orders';
import { type Command, Palette, type PaletteEntry, ran } from './palette';
import { database } from './testing';

/** Two orders, a merch item with two options, and two bands, as syncs leave them. */
async function synced(): Promise<Db> {
	const db = database();

	await db.execute(
		`INSERT INTO bands (band_id, name, subdomain) VALUES (1, 'The Standins', 'standins'), (2, 'Mock Orchestra', 'mock')`,
	);

	const orderItems = [
		[1, 1, 101, 'Nina Miller', 'nina@example.com', '2026-11-01T10:00:00.000Z'],
		[2, 1, 101, 'Nina Miller', 'nina@example.com', '2026-11-01T10:00:00.000Z'],
		[3, 2, 202, 'Oskar Berg', 'oskar@example.net', '2026-11-20T10:00:00.000Z'],
	];

	for (const [saleItemId, bandId, paymentId, buyer, email, date] of orderItems) {
		await db.execute('INSERT INTO order_items (sale_item_id, band_id, data) VALUES (?, ?, ?)', [
			saleItemId,
			bandId,
			JSON.stringify({
				sale_item_id: saleItemId,
				payment_id: paymentId,
				buyer_name: buyer,
				buyer_email: email,
				order_date: date,
			}),
		]);
	}

	await db.execute(
		`INSERT INTO merch (band_id, package_id, option_id, origin_id, title, album_title, option, sku, available, sold) VALUES
		(1, 7, 71, 1, 'Logo Shirt', NULL, 'S', 'SH-S', 1, 0),
		(1, 7, 72, 1, 'Logo Shirt', NULL, 'M', 'SH-M', 1, 0),
		(2, 8, NULL, 1, 'Debut LP', 'Debut', NULL, 'DEB-LP', 1, 0)`,
	);

	return db;
}

async function palette(db?: Db) {
	const loaded = new Palette();

	await loaded.load(db ?? (await synced()));

	return loaded;
}

const keys = (results: { entry: PaletteEntry }[]) => results.map((result) => result.entry.key);

describe('the palette', () => {
	it('finds orders by buyer name, email and payment ID', async () => {
		const found = await palette();

		expect(keys(found.search('nina miller'))).toEqual(['order:101']);
		expect(keys(found.search('oskar@example'))).toEqual(['order:202']);
		expect(keys(found.search('202'))).toEqual(['order:202']);
	});

	it('finds an order of digital sales only', async () => {
		const db = await synced();

		await db.execute('INSERT INTO order_items (sale_item_id, band_id, data) VALUES (?, ?, ?)', [
			4,
			1,
			JSON.stringify({
				sale_item_id: 4,
				payment_id: 303,
				buyer_name: 'Ida Digital',
				digital: true,
			}),
		]);

		expect(keys((await palette(db)).search('ida digital'))).toEqual(['order:303']);
	});

	it('finds merch items by title, album and SKU, one entry per merch item', async () => {
		const found = await palette();

		expect(keys(found.search('logo shirt'))).toEqual(['merch:7']);
		expect(keys(found.search('debut'))).toEqual(['merch:8']);
		expect(keys(found.search('SH-M'))).toEqual(['merch:7']);
	});

	it('finds bands and commands by name', async () => {
		const found = await palette();

		expect(keys(found.search('mock orch'))).toEqual(['band:2']);
		expect(keys(found.search('full resync'))).toEqual(['command:fullResync']);
	});
});

describe('scope prefixes', () => {
	it('limit the entries to one kind', async () => {
		const found = await palette();

		// "o" alone matches entries of every kind
		expect(new Set(found.search('o').map((result) => result.entry.kind))).toEqual(
			new Set(['order', 'merch', 'band', 'command']),
		);
		expect(new Set(found.search('o:o').map((result) => result.entry.kind))).toEqual(
			new Set(['order']),
		);
		expect(new Set(found.search('m:o').map((result) => result.entry.kind))).toEqual(
			new Set(['merch']),
		);
		expect(new Set(found.search('B: o').map((result) => result.entry.kind))).toEqual(
			new Set(['band']),
		);
		expect(new Set(found.search('>o').map((result) => result.entry.kind))).toEqual(
			new Set(['command']),
		);
	});

	it('list every entry of their kind without a pattern, newest order first, and the commands without either', async () => {
		const found = await palette();

		expect(keys(found.search('o:'))).toEqual(['order:202', 'order:101']);
		expect(keys(found.search(''))).toEqual([
			'command:sync',
			'command:fullResync',
			'command:orders',
			'command:merch',
			'command:settings',
			'command:appearance',
			'command:exportOrders',
		]);
	});
});

describe('the command history', () => {
	it('keeps the last ten commands run, newest first, each once', () => {
		const run = (commands: string[], before: Command[] = []) =>
			(commands as Command[]).reduce(ran, before);
		const history = run(['sync', 'merch', 'orders', 'sync', 'settings']);

		expect(history).toEqual(['settings', 'sync', 'orders', 'merch']);
		expect(run(Array(12).fill('sync'), history)).toHaveLength(4);
		expect(run(Array.from({ length: 12 }, (_, i) => `c${i}`))).toHaveLength(10);
	});

	it('lists its commands first without a pattern, then the rest once each', async () => {
		const found = await palette();
		const history: Command[] = ['settings', 'sync'];

		for (const input of ['', '>']) {
			const results = found.search(input, history);

			expect(keys(results)).toEqual([
				'command:settings',
				'command:sync',
				'command:fullResync',
				'command:orders',
				'command:merch',
				'command:appearance',
				'command:exportOrders',
			]);
			expect(results.map((result) => result.recent)).toEqual([
				true,
				true,
				false,
				false,
				false,
				false,
				false,
			]);
		}
	});

	it('is left out once a pattern or another scope is typed', async () => {
		const found = await palette();
		const history: Command[] = ['settings'];

		expect(found.search('>sync', history).some((result) => result.recent)).toBe(false);
		expect(keys(found.search('o:', history))).toEqual(['order:202', 'order:101']);
	});
});

describe('matched characters', () => {
	it('are the positions in the entry text to mark', async () => {
		const [result] = (await palette()).search('ber 202');
		const characters = Array.from(result?.entry.text ?? '');

		expect(result?.entry.text).toBe('Oskar Berg · oskar@example.net · 202');
		expect(result?.marks.map((position) => characters[position]).join('')).toBe('Ber202');
	});

	it('are none without a pattern', async () => {
		const [result] = (await palette()).search('>');

		expect(result?.marks).toEqual([]);
	});
});

describe('learned abbreviations', () => {
	it('rank the entry picked for the same input first, after a rebuild too', async () => {
		const db = await synced();
		const found = await palette(db);
		const before = keys(found.search('m'));
		const last = found.search('m').at(-1)?.entry as PaletteEntry;

		expect(before.at(-1)).toBe(last.key);

		await found.learn(db, ' M ', last);

		expect(keys(found.search('m'))[0]).toBe(last.key);
		expect(keys((await palette(db)).search('M'))[0]).toBe(last.key);
	});

	it('only count for the same input', async () => {
		const db = await synced();
		const found = await palette(db);
		const band = found.search('b:mock')[0]?.entry as PaletteEntry;

		await found.learn(db, 'mo', band);

		expect(keys(found.search('mock'))).toEqual(['band:2']);
		expect(keys(found.search('m'))[0]).not.toBe('band:2');
	});

	it('stay within the scope typed', async () => {
		const db = await synced();
		const found = await palette(db);
		const command = found.search('>sync')[0]?.entry as PaletteEntry;

		await found.learn(db, 'o:', command);

		expect(keys(found.search('o:'))).toEqual(['order:202', 'order:101']);
	});
});
