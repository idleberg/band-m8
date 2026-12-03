import { describe, expect, it } from 'vitest';
import { paginate, slotPosition, templates } from './stickers';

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

	it('Avery Zweckform 3660: 8 stickers of 97 × 67.7 mm on A4, in 2 columns', () => {
		const [avery] = templates;

		expect(avery).toMatchObject({
			page: { width: 210, height: 297 },
			sticker: { width: 97, height: 67.7 },
			columns: 2,
		});
		expect((avery?.columns ?? 0) * (avery?.rows ?? 0)).toBe(8);
		expect(slotPosition(avery as (typeof templates)[number], 0)).toEqual({ left: 8, top: 13.1 });
		expect(slotPosition(avery as (typeof templates)[number], 1).left).toBe(105);
	});

	it('Avery Zweckform 4782: listed after 3660, 8 stickers of 97 × 67.7 mm on A4, in 2 columns', () => {
		expect(templates[1]).toMatchObject({
			id: 'avery-4782',
			name: 'Avery 4782 (DIN A4)',
			page: { width: 210, height: 297 },
			sticker: { width: 97, height: 67.7 },
			columns: 2,
			rows: 4,
			margin: { top: 13.1, left: 8 },
			gap: { x: 0, y: 0 },
		});
	});

	it('slotPosition: an offset moves every slot by the same x and y', () => {
		const [avery] = templates as [(typeof templates)[number]];
		const shifted = { ...avery, offset: { x: 1.5, y: -2 } };

		expect(slotPosition(shifted, 0)).toEqual({ left: 9.5, top: 11.1 });
		expect(slotPosition(shifted, 7).left).toBe(106.5);
		expect(slotPosition(shifted, 7).top).toBeCloseTo(214.2);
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
