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
}

/** The sheets Band M8 prints on. The first is the default. */
export const templates: StickerTemplate[] = [
	{
		id: 'avery-3660',
		name: 'Avery Zweckform 3660',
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

	return {
		left: template.margin.left + column * (template.sticker.width + template.gap.x),
		top: template.margin.top + row * (template.sticker.height + template.gap.y),
	};
}

/** Splits stickers into sheets of as many as the template holds. An empty list still has one sheet. */
export function paginate<T>(template: StickerTemplate, stickers: T[]) {
	const size = template.columns * template.rows;
	const sheets: T[][] = [];

	for (let i = 0; i < stickers.length; i += size) {
		sheets.push(stickers.slice(i, i + size));
	}

	return sheets.length > 0 ? sheets : [[]];
}
