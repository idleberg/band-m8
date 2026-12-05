import { toJsonSchema } from '@valibot/to-json-schema';
import { describe, expect, it } from 'vitest';
import specification from '../../docs/sticker-template.md?raw';
import {
	deleteTemplate,
	importedTemplates,
	importTemplate,
	paginate,
	parseTemplate,
	slotPosition,
	templateFile,
	templates,
} from './stickers';
import { database } from './testing';

const exampleBlock = /```json\n(?<example>[\s\S]*?)```/u;

const file = {
	version: 1,
	id: 'herma-4508',
	name: 'Herma 4508 (DIN A4)',
	page: { width: 210, height: 297 },
	sticker: { width: 70, height: 36 },
	columns: 3,
	rows: 8,
	margin: { top: 4.5, left: 0 },
};

describe('sticker templates', () => {
	it.each(templates)('$name: every slot sits inside the page', (template) => {
		for (const slot of Array.from({ length: template.columns * template.rows }, (_, i) => i)) {
			const { left, top } = slotPosition(template, slot);

			expect(left).toBeGreaterThanOrEqual(0);
			expect(top).toBeGreaterThanOrEqual(0);
			expect(left + template.sticker.width).toBeLessThanOrEqual(template.page.width);
			expect(top + template.sticker.height).toBeLessThanOrEqual(template.page.height);
		}
	});

	it('Avery 3660 and 4782 share the first, default template: 8 stickers of 97 × 67.7 mm on A4, in 2 columns', () => {
		const [avery] = templates;

		expect(avery).toMatchObject({
			id: 'avery-3660',
			name: 'Avery 2x4 (97x67.7mm)',
			page: { width: 210, height: 297 },
			sticker: { width: 97, height: 67.7 },
			columns: 2,
		});
		expect((avery?.columns ?? 0) * (avery?.rows ?? 0)).toBe(8);
		expect(slotPosition(avery as (typeof templates)[number], 0)).toEqual({ left: 8, top: 13.1 });
		expect(slotPosition(avery as (typeof templates)[number], 1).left).toBe(105);
	});

	it.each([
		['avery-105x74', { left: 0, top: 0 }, { left: 105, top: 222.75 }],
		['avery-96x63-5', { left: 7.73, top: 21.53 }, { left: 106.27, top: 212.03 }],
		['avery-90x65', { left: 12.5, top: 11 }, { left: 107.5, top: 221 }],
	])(
		'%s: the first and the last sticker sit where Avery’s template has them',
		(id, first, last) => {
			const avery = templates.find((template) => template.id === id) as (typeof templates)[number];
			const slot = slotPosition(avery, 7);

			expect(slotPosition(avery, 0)).toEqual(first);
			expect(slot.left).toBeCloseTo(last.left);
			expect(slot.top).toBeCloseTo(last.top);
		},
	);

	it('slotPosition: an offset moves every slot by the same x and y', () => {
		const [avery] = templates as [(typeof templates)[number]];
		const shifted = { ...avery, offset: { x: 1.5, y: -2 } };

		expect(slotPosition(shifted, 0)).toEqual({ left: 9.5, top: 11.1 });
		expect(slotPosition(shifted, 7).left).toBe(106.5);
		expect(slotPosition(shifted, 7).top).toBeCloseTo(214.2);
	});

	it('parseTemplate: a file without gap, padding or offset gets 0, 6 and 0', () => {
		const { version: _, ...template } = file;

		expect(parseTemplate(JSON.stringify(file))).toEqual({
			...template,
			gap: { x: 0, y: 0 },
			padding: 6,
			offset: { x: 0, y: 0 },
		});
	});

	it('parseTemplate: a gap or offset with one axis gets 0 for the other', () => {
		const template = parseTemplate(JSON.stringify({ ...file, gap: { y: 0.5 }, offset: { y: -1 } }));

		expect(template.gap).toEqual({ x: 0, y: 0.5 });
		expect(template.offset).toEqual({ x: 0, y: -1 });
	});

	it.each([
		['a missing field', { rows: undefined }, '“rows” is missing'],
		['a missing size', { page: { width: 210 } }, '“page.height” is missing'],
		['a size of 0', { sticker: { width: 0, height: 36 } }, '“sticker.width” must be more than 0'],
		['a negative size', { page: { width: 210, height: -1 } }, '“page.height” must be more than 0'],
		['a fractional grid', { columns: 2.5 }, '“columns” must be a whole number'],
		['an empty grid', { rows: 0 }, '“rows” must be 1 or more'],
		['a negative margin', { margin: { top: -1, left: 0 } }, "“margin.top” can't be less than 0"],
		[
			'a size as text',
			{ sticker: { width: '70', height: 36 } },
			'“sticker.width” must be a number',
		],
		['an object as a number', { page: 210 }, '“page” must be an object'],
		['an unknown field', { paddng: 6 }, "“paddng” isn't a field of a sticker template"],
		['another version', { version: 2 }, '“version” must be 1'],
		[
			'an id with capitals',
			{ id: 'Herma' },
			'“id” may only hold lowercase letters, digits and hyphens',
		],
		[
			'stickers wider than the page',
			{ columns: 4 },
			"“columns”: 4 stickers across reach 280 mm, past the page's width (“page.width”) of 210 mm",
		],
		[
			'stickers taller than the page',
			{ rows: 9 },
			"“rows”: 9 stickers down reach 328.5 mm, past the page's height (“page.height”) of 297 mm",
		],
		[
			'an offset off the page',
			{ offset: { x: 0, y: -5 } },
			'“offset.y” moves the stickers past the top edge of the page',
		],
	])('parseTemplate: refuses %s', (_, change, message) => {
		expect(() => parseTemplate(JSON.stringify({ ...file, ...change }))).toThrow(message);
	});

	it('parseTemplate: refuses a file that is not JSON, or not an object', () => {
		expect(() => parseTemplate('{')).toThrow("This file isn't JSON");
		expect(() => parseTemplate('42')).toThrow("This file doesn't hold a sticker template");
	});

	it('parseTemplate: stickers that fill the page exactly fit', () => {
		expect(() =>
			parseTemplate(
				JSON.stringify({
					...file,
					margin: { top: 0, left: 0 },
					sticker: { width: 70, height: 37.125 },
				}),
			),
		).not.toThrow();
	});

	it("the specification's example passes both the JSON Schema and parseTemplate", async () => {
		const schema = toJsonSchema(templateFile, { target: 'draft-2020-12', typeMode: 'input' });
		const example = specification.match(exampleBlock)?.groups?.example ?? '';

		// Run `vitest -u` to rewrite the schema file after changing `templateFile`.
		await expect(`${JSON.stringify(schema, null, '\t')}\n`).toMatchFileSnapshot(
			'../../docs/sticker-template.schema.json',
		);
		expect(parseTemplate(example)).toMatchObject({ id: 'a4-21-up', columns: 3, rows: 7 });
	});

	it('paginate: nine stickers fill one sheet of eight, then start another', () => {
		const [avery] = templates as [(typeof templates)[number]];
		const nine = Array.from({ length: 9 }, (_, i) => i);

		expect(paginate(avery, nine).map((sheet) => sheet.length)).toEqual([8, 1]);
		expect(paginate(avery, nine.slice(0, 8))).toHaveLength(1);
		expect(paginate(avery, [])).toEqual([[]]);
	});

	it('paginate: starting at slot 3 leaves two blank slots, and what no longer fits moves to the next sheet', () => {
		const [avery] = templates as [(typeof templates)[number]];

		expect(paginate(avery, ['a'], 2)[0]?.slice(0, 3)).toEqual([null, null, 'a']);

		const sheets = paginate(avery, ['a', 'b', 'c'], 7);

		expect(sheets[0]?.[7]).toBe('a');
		expect(sheets[1]).toEqual(['b', 'c']);
	});
});

describe('imported sticker templates', () => {
	it('importTemplate: a valid file is listed with its defaults filled in', async () => {
		const db = database();

		await importTemplate(db, JSON.stringify(file));

		expect(await importedTemplates(db)).toEqual([parseTemplate(JSON.stringify(file))]);
	});

	it('importTemplate: a bad file is refused with the reason, and nothing is imported', async () => {
		const db = database();

		await expect(importTemplate(db, JSON.stringify({ ...file, rows: 0 }))).rejects.toThrow(
			'“rows” must be 1 or more',
		);
		expect(await importedTemplates(db)).toEqual([]);
	});

	it("importTemplate: a built-in template's id is refused", async () => {
		const db = database();

		await expect(importTemplate(db, JSON.stringify({ ...file, id: 'avery-3660' }))).rejects.toThrow(
			'“avery-3660” is the id of a built-in template',
		);
		expect(await importedTemplates(db)).toEqual([]);
	});

	it("importTemplate: an imported template's id replaces that template", async () => {
		const db = database();

		await importTemplate(db, JSON.stringify(file));
		await importTemplate(db, JSON.stringify({ ...file, name: 'Herma 4508 (calibrated)' }));

		expect((await importedTemplates(db)).map((template) => template.name)).toEqual([
			'Herma 4508 (calibrated)',
		]);
	});

	it('deleteTemplate: removes that template and keeps the others', async () => {
		const db = database();

		await importTemplate(db, JSON.stringify(file));
		await importTemplate(db, JSON.stringify({ ...file, id: 'herma-4509', name: 'Herma 4509' }));
		await deleteTemplate(db, 'herma-4508');

		expect((await importedTemplates(db)).map((template) => template.id)).toEqual(['herma-4509']);
	});
});
