import { NucleoMatcher } from 'nucleo-matcher-wasm';
import type { Db } from './orders';

/** The commands, by name. What each one does is up to the palette's component. */
export const commands = {
	sync: 'Sync',
	fullResync: 'Full resync',
	orders: 'Go to Orders',
	merch: 'Go to Merch',
	settings: 'Go to Settings',
	appearance: 'Toggle appearance',
	exportOrders: 'Export orders',
} as const;

export type Command = keyof typeof commands;

/** One thing the palette can find. `key` stays the same across rebuilds, so a learned abbreviation can point to it.
 * `orphans` in appOwned.ts builds the same keys in SQL, so a new kind goes there too;
 * `text` is what's matched and shown. */
export type PaletteEntry = { key: string; text: string } & (
	| { kind: 'order'; paymentId: number; buyer: string }
	| { kind: 'merch'; packageId: number }
	| { kind: 'band'; bandId: number; subdomain: string }
	| { kind: 'command'; command: Command }
);

export type EntryKind = PaletteEntry['kind'];

export interface PaletteResult {
	entry: PaletteEntry;
	/** The positions of the matched characters in `entry.text`, counted in code points. */
	marks: number[];
	/** Whether the entry is listed for being run recently, above the rest. */
	recent: boolean;
}

/** How many commands the history keeps. */
const remembered = 10;

/** The history with `command` run last: newest first, each command once. */
export const ran = (history: Command[], command: Command) =>
	[command, ...history.filter((other) => other !== command)].slice(0, remembered);

/** The scope prefixes, and the kind of entry each one limits the palette to. */
const scopes: [string, EntryKind][] = [
	['>', 'command'],
	['o:', 'order'],
	['m:', 'merch'],
	['b:', 'band'],
];

/** Splits a scope prefix off the input. */
function scoped(input: string) {
	const lower = input.trimStart().toLowerCase();
	const [prefix, kind] = scopes.find(([start]) => lower.startsWith(start)) ?? ['', undefined];

	return { kind, pattern: input.trimStart().slice(prefix.length).trim() };
}

/** How a learned abbreviation stores what was typed. */
const normalized = (input: string) => input.trim().toLowerCase();

/** Fields joined into one text, skipping empty ones. */
const joined = (...fields: (string | null | undefined)[]) => fields.filter(Boolean).join(' · ');

/** At most this many results are shown, so the list stays short and marking them stays cheap. */
const shown = 50;

/** The palette's entries and learned abbreviations, matched by fuzzy search in the webview (ADR 0004). */
export class Palette {
	#entries: PaletteEntry[] = [];
	#learned = new Map<string, string>();

	/** Every entry's text, matched through the indexed API, so no strings cross back from WebAssembly. */
	#matcher = new NucleoMatcher([]);

	// ponytail: the indexed API returns no character positions, so the shown results are matched a second time for them.
	// Drop this once it does.
	#marker = new NucleoMatcher([]);

	/** Fills the palette from the database. Run again after anything that changes it, such as a sync. */
	async load(db: Db) {
		const [orders, merch, bands, learned] = await Promise.all([
			db.select<{ payment_id: number; buyer_name: string; email: string }[]>(
				`SELECT payment_id, buyer_name, data ->> 'buyer_email' AS email FROM order_items
				GROUP BY payment_id ORDER BY max(order_date) DESC`,
			),
			db.select<{ package_id: number; title: string; album_title: string | null; skus: string }[]>(
				`SELECT package_id, title, album_title, json_group_array(DISTINCT sku) FILTER (WHERE sku != '') AS skus
				FROM merch GROUP BY package_id ORDER BY title COLLATE NOCASE`,
			),
			db.select<{ band_id: number; name: string; subdomain: string }[]>(
				'SELECT band_id, name, subdomain FROM bands ORDER BY name COLLATE NOCASE',
			),
			db.select<{ input: string; entry: string }[]>(
				'SELECT input, entry FROM learned_abbreviations',
			),
		]);

		this.#entries = [
			...Object.entries(commands).map(([command, name]) => ({
				key: `command:${command}`,
				text: name,
				kind: 'command' as const,
				command: command as Command,
			})),
			...orders.map((order) => ({
				key: `order:${order.payment_id}`,
				text: joined(order.buyer_name, order.email, String(order.payment_id)),
				kind: 'order' as const,
				paymentId: order.payment_id,
				buyer: order.buyer_name,
			})),
			...merch.map((item) => ({
				key: `merch:${item.package_id}`,
				text: joined(item.title, item.album_title, ...JSON.parse(item.skus)),
				kind: 'merch' as const,
				packageId: item.package_id,
			})),
			...bands.map((band) => ({
				key: `band:${band.band_id}`,
				text: band.name,
				kind: 'band' as const,
				bandId: band.band_id,
				subdomain: band.subdomain,
			})),
		];
		this.#matcher.setItems(this.#entries.map((entry) => entry.text));
		this.#learned = new Map(learned.map((row) => [row.input, row.entry]));
	}

	/** The entries matching `input`, best first. A scope prefix limits them to one kind; without a pattern, they are the
	 * scope's entries, or the commands with the `history` of commands run first. Otherwise the entry last picked for the
	 * same input comes first. */
	search(input: string, history: Command[] = []): PaletteResult[] {
		const { kind, pattern } = scoped(input);
		const inScope = (entry: PaletteEntry) => entry.kind === (kind ?? entry.kind);
		let found: PaletteEntry[];
		let recent: PaletteEntry[] = [];

		if (pattern) {
			const { indices } = this.#matcher.matchPatternIndexed(pattern) as { indices: Uint32Array };

			found = [...indices].map((index) => this.#entries[index] as PaletteEntry).filter(inScope);
		} else {
			found = this.#entries.filter((entry) => entry.kind === (kind ?? 'command'));
		}

		const learned = this.#entries.find(
			(entry) => entry.key === this.#learned.get(normalized(input)),
		);

		if (learned && inScope(learned)) {
			found = [learned, ...found.filter((entry) => entry !== learned)];
		}

		if (!pattern && (kind ?? 'command') === 'command') {
			// A command no longer offered drops out of the history
			recent = history.flatMap((command) =>
				found.filter((entry) => entry.key === `command:${command}`),
			);
			found = [...recent, ...found.filter((entry) => !recent.includes(entry))];
		}

		found = found.slice(0, shown);

		return found.map((entry) => ({
			entry,
			marks: this.#marks(pattern, entry.text),
			recent: recent.includes(entry),
		}));
	}

	/** Remembers that `entry` was picked for `input`, as app-owned data. */
	async learn(db: Db, input: string, entry: PaletteEntry) {
		const typed = normalized(input);

		if (!typed) {
			return;
		}

		await db.execute(
			`INSERT INTO learned_abbreviations (input, entry) VALUES (?, ?)
			ON CONFLICT (input) DO UPDATE SET entry = excluded.entry`,
			[typed, entry.key],
		);
		this.#learned.set(typed, entry.key);
	}

	#marks(pattern: string, text: string): number[] {
		if (!pattern) {
			return [];
		}

		this.#marker.setItems([text]);
		const [match] = this.#marker.matchPatternIndices(pattern) as [string, number, number[]][];

		return match?.[2] ?? [];
	}
}
