import {
	type GenericSchema,
	getDotPath,
	gtValue,
	integer,
	literal,
	metadata,
	minValue,
	nonEmpty,
	number,
	optional,
	pipe,
	regex,
	safeParse,
	strictObject,
	string,
	title,
} from 'valibot';
import type { Db } from './orders';

/** A sheet of address stickers: its page, the stickers' size, and where they sit on it. All in millimetres. */
export interface StickerTemplate {
	id: string;
	name: string;
	page: { width: number; height: number };
	sticker: { width: number; height: number };
	columns: number;
	rows: number;
	/** Where the first sticker starts, from the page's top left edge. */
	margin: { top: number; left: number };
	/** The space between one sticker and the next. */
	gap: { x: number; y: number };
	/** The space inside each sticker that text keeps clear of. 6 if left out. */
	padding?: number;
	/** Moves every sticker by x and y, for a printer that prints off. Nothing if left out. */
	offset?: { x: number; y: number };
}

/** The sheets Band M8 prints on. The first is the default. */
export const templates: StickerTemplate[] = [
	{
		// Avery 3660 and 4782 share this die-cut. The id stays, so a remembered pick still finds it; a remembered
		// 'avery-4782' falls back to the first template, which is this one.
		id: 'avery-3660',
		name: 'Avery 2x4 (97x67.7mm)',
		page: { width: 210, height: 297 },
		sticker: { width: 97, height: 67.7 },
		columns: 2,
		rows: 4,
		margin: { top: 13.1, left: 8 },
		gap: { x: 0, y: 0 },
	},
	{
		id: 'avery-105x74',
		name: 'Avery 2x4 (105x74mm)',
		page: { width: 210, height: 297 },
		// 297 / 4, so the last row ends at the page's bottom edge.
		sticker: { width: 105, height: 74.25 },
		columns: 2,
		rows: 4,
		margin: { top: 0, left: 0 },
		gap: { x: 0, y: 0 },
	},
	{
		id: 'avery-96x63-5',
		name: 'Avery 2x4 (96x63.5mm)',
		page: { width: 210, height: 297 },
		sticker: { width: 96, height: 63.5 },
		columns: 2,
		rows: 4,
		margin: { top: 21.53, left: 7.73 },
		gap: { x: 2.54, y: 0 },
	},
	{
		id: 'avery-90x65',
		name: 'Avery 2x4 (90x65mm)',
		page: { width: 210, height: 297 },
		sticker: { width: 90, height: 65 },
		columns: 2,
		rows: 4,
		margin: { top: 11, left: 12.5 },
		gap: { x: 5, y: 5 },
	},
];

/** The space inside each sticker that text keeps clear of, for a template that leaves it out. */
export const defaultPadding = 6;

const numeric = number('must be a number');
const positive = pipe(numeric, gtValue(0, 'must be more than 0'));
const distance = pipe(numeric, minValue(0, "can't be less than 0"));
const count = pipe(numeric, integer('must be a whole number'), minValue(1, 'must be 1 or more'));
const notAnObject = 'must be an object';

/** An x and a y, each 0 if left out. */
const axes = <Axis extends GenericSchema<unknown, number>>(axis: Axis) =>
	optional(strictObject({ x: optional(axis, 0), y: optional(axis, 0) }, notAnObject), {
		x: 0,
		y: 0,
	});

/**
 * A sticker template file, as `docs/sticker-template.md` specifies it. The JSON Schema next to the specification is
 * generated from this, by a test. Whether the stickers fit the page is checked by `parseTemplate` alone.
 */
export const templateFile = pipe(
	strictObject(
		{
			$schema: optional(string('must be text')),
			version: literal(1, 'must be 1'),
			id: pipe(
				string('must be text'),
				// biome-ignore lint/style/useUnicodeRegex: a JSON Schema pattern takes no flags, and an ASCII class needs none
				regex(/^[a-z0-9-]+$/, 'may only hold lowercase letters, digits and hyphens'),
			),
			name: pipe(string('must be text'), nonEmpty("can't be empty")),
			page: strictObject({ width: positive, height: positive }, notAnObject),
			sticker: strictObject({ width: positive, height: positive }, notAnObject),
			columns: count,
			rows: count,
			margin: strictObject({ top: distance, left: distance }, notAnObject),
			gap: axes(distance),
			padding: optional(distance, defaultPadding),
			offset: axes(numeric),
		},
		notAnObject,
	),
	title('Band M8 sticker template'),
	metadata({
		$id: 'https://raw.githubusercontent.com/idleberg/band-m8/main/docs/sticker-template.schema.json',
	}),
);

/** Rounding slack, so a sheet the stickers fill exactly isn't refused for a sum like 297.00000000000006. */
const tolerance = 0.001;

/** Reads a sticker template file, filling in its defaults. Throws, naming the field in plain words, for one it refuses. */
export function parseTemplate(text: string): StickerTemplate {
	let json: unknown;

	try {
		json = JSON.parse(text);
	} catch (error) {
		throw new Error("This file isn't JSON", { cause: error });
	}

	const result = safeParse(templateFile, json);

	if (!result.success) {
		const [issue] = result.issues;
		const path = getDotPath(issue);

		if (!path) {
			throw new Error("This file doesn't hold a sticker template");
		}

		if (issue.path?.at(-1)?.origin === 'key') {
			throw new Error(
				issue.expected === 'never'
					? `“${path}” isn't a field of a sticker template`
					: `“${path}” is missing`,
			);
		}

		throw new Error(`“${path}” ${issue.message}`);
	}

	const { $schema: _, version: __, ...template } = result.output;
	const first = slotPosition(template, 0);
	const last = slotPosition(template, template.columns * template.rows - 1);
	const right = last.left + template.sticker.width;
	const bottom = last.top + template.sticker.height;

	if (first.left < 0) {
		throw new Error('“offset.x” moves the stickers past the left edge of the page');
	}

	if (first.top < 0) {
		throw new Error('“offset.y” moves the stickers past the top edge of the page');
	}

	if (right > template.page.width + tolerance) {
		throw new Error(
			`“columns”: ${template.columns} stickers across reach ${mm(right)}, past the page's width (“page.width”) of ${mm(template.page.width)}`,
		);
	}

	if (bottom > template.page.height + tolerance) {
		throw new Error(
			`“rows”: ${template.rows} stickers down reach ${mm(bottom)}, past the page's height (“page.height”) of ${mm(template.page.height)}`,
		);
	}

	return template;
}

/** The templates imported in Settings, by name. */
export async function importedTemplates(db: Db): Promise<StickerTemplate[]> {
	const rows = await db.select<{ template: string }[]>(
		"SELECT template FROM sticker_templates ORDER BY template ->> 'name', id",
	);

	return rows.map((row) => JSON.parse(row.template) as StickerTemplate);
}

/** Reads a template file to import, refused as `parseTemplate` refuses it, or when it takes a built-in template's id. */
export function parseImportableTemplate(text: string) {
	const template = parseTemplate(text);

	if (templates.some((builtIn) => builtIn.id === template.id)) {
		throw new Error(`“${template.id}” is the id of a built-in template, so “id” needs another`);
	}

	return template;
}

/** Imports a template file, refused as `parseImportableTemplate` refuses it, and returns its id. One with an imported
 * template's id replaces it, so a changed file is imported again. */
export async function importTemplate(db: Db, text: string) {
	const template = parseImportableTemplate(text);

	await db.execute('INSERT OR REPLACE INTO sticker_templates (id, template) VALUES (?, ?)', [
		template.id,
		JSON.stringify(template),
	]);

	return template.id;
}

/** Deletes an imported template from Settings. A sticker preview set to it falls back to the first template. */
export async function deleteTemplate(db: Db, id: string) {
	await db.execute('DELETE FROM sticker_templates WHERE id = ?', [id]);
}

function mm(value: number) {
	return `${Number(value.toFixed(2))} mm`;
}

/** Where a sticker's top left corner sits on the page, counting slots left to right, then down. */
export function slotPosition(template: StickerTemplate, slot: number) {
	const column = slot % template.columns;
	const row = Math.floor(slot / template.columns);
	const offset = template.offset ?? { x: 0, y: 0 };

	return {
		left: template.margin.left + offset.x + column * (template.sticker.width + template.gap.x),
		top: template.margin.top + offset.y + row * (template.sticker.height + template.gap.y),
	};
}

/** Splits stickers into sheets of as many as the template holds, the first `start` slots left blank (null). An empty list still has one sheet. */
export function paginate<T>(template: StickerTemplate, stickers: T[], start = 0) {
	const size = template.columns * template.rows;
	const slots: (T | null)[] =
		stickers.length > 0 ? [...Array<null>(start).fill(null), ...stickers] : [];
	const sheets: (T | null)[][] = [];

	for (let i = 0; i < slots.length; i += size) {
		sheets.push(slots.slice(i, i + size));
	}

	return sheets.length > 0 ? sheets : [[]];
}
