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
		id: 'avery-3660',
		name: 'Avery 3660 (DIN A4)',
		page: { width: 210, height: 297 },
		sticker: { width: 97, height: 67.7 },
		columns: 2,
		rows: 4,
		margin: { top: 13.1, left: 8 },
		gap: { x: 0, y: 0 },
	},
	{
		// Labelnation lists the same die-cut as 3660 (top 12.98 mm); 13.1 centres it on A4, like 3660.
		id: 'avery-4782',
		name: 'Avery 4782 (DIN A4)',
		page: { width: 210, height: 297 },
		sticker: { width: 97, height: 67.7 },
		columns: 2,
		rows: 4,
		margin: { top: 13.1, left: 8 },
		gap: { x: 0, y: 0 },
	},
];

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
