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
	is_default: true,
	logo: null,
};

const props = { template, address: 'Ada Lovelace\n12 Engine Lane', band: 'Difference Engine' };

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

	it("falls back to the band's name, and shows the logo only with one", () => {
		expect(render(StickerSheet, { props }).body).toContain('Difference Engine');
		expect(render(StickerSheet, { props }).body).not.toContain('<img');
		expect(render(StickerSheet, { props: { ...props, logo: 'asset://logo.png' } }).body).toContain(
			'<img src="asset://logo.png"',
		);
	});
});
