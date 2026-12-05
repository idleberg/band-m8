import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { SellerAddress } from '../appOwned';
import { templates } from '../stickers';
import StickerSheet from './StickerSheet.svelte';

const [template] = templates;

const sender: SellerAddress = {
	id: 1,
	label: 'Warehouse',
	name: 'Engine Records Ltd',
	address: '1 Analytical Row\nLondon',
	footer: '',
	fine_print: '',
	is_default: true,
	logo: null,
};

/** The seller's address, there to keep its space but not shown. */
const hiddenSender = /<address [^>]*style="visibility: hidden;"><strong>Engine Records Ltd/u;

const sticker = { address: 'Ada Lovelace\n12 Engine Lane', band: 'Difference Engine' };
const props = { template, stickers: [sticker] };

describe('sticker sheet', () => {
	it('puts the buyer and the seller on the first slot of an A4 sheet', () => {
		const { body } = render(StickerSheet, { props: { ...props, sender } });

		expect(body).toContain('width: 210mm; height: 297mm;');
		expect(body).toContain('left: 8mm; top: 13.1mm; width: 97mm; height: 67.7mm;');
		expect(body).toContain('Ada Lovelace\n12 Engine Lane');
		expect(body).toContain('Engine Records Ltd');
		expect(body).toContain('1 Analytical Row');
		expect(body).not.toContain('Warehouse');
		expect(body.match(/class="sticker /gu)).toHaveLength(1);
	});

	it("keeps the text inside the template's padding, 6mm without one", () => {
		expect(render(StickerSheet, { props }).body).toContain('height: 67.7mm; padding: 6mm;');
		expect(
			render(StickerSheet, { props: { ...props, template: { ...template, padding: 3.5 } } }).body,
		).toContain('height: 67.7mm; padding: 3.5mm;');
	});

	it("falls back to the band's name, and shows the logo only with one", () => {
		expect(render(StickerSheet, { props }).body).toContain('Difference Engine');
		expect(render(StickerSheet, { props }).body).not.toContain('<img');
		expect(render(StickerSheet, { props: { ...props, logo: 'asset://logo.png' } }).body).toContain(
			'<img src="asset://logo.png"',
		);
	});

	it('hides the seller without the return address, keeping its space and the logo', () => {
		const { body } = render(StickerSheet, {
			props: { ...props, sender, logo: 'asset://logo.png', returnAddress: false },
		});

		expect(body).toContain('Ada Lovelace');
		expect(body).toMatch(hiddenSender);
		expect(body).toContain('<img src="asset://logo.png"');
	});

	it('puts nine stickers on two sheets, the ninth alone on the second', () => {
		const stickers = Array.from({ length: 9 }, (_, i) => ({ ...sticker, address: `Buyer ${i}` }));
		const { body } = render(StickerSheet, { props: { template, stickers } });

		expect(body.match(/aria-label="Sticker sheet"/gu)).toHaveLength(2);
		expect(body.match(/class="sticker /gu)).toHaveLength(9);
		expect(body.indexOf('Buyer 7')).toBeLessThan(body.indexOf('Buyer 8'));
	});
});
