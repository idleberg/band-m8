import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { SellerAddress } from '../appOwned';
import { formatMoney } from '../format';
import type { Order, OrderRow } from '../orders';
import Receipt from './Receipt.svelte';
import { order, row } from './testOrder';

const sender: SellerAddress = {
	id: 1,
	label: 'Warehouse',
	name: 'Engine Records Ltd',
	address: '1 Analytical Row\nLondon',
	footer: 'VAT exempt. Thank you!',
	fine_print: '',
	is_default: true,
	logo: null,
};

/** Opens with the seller address, then the title. */
const fromSender = /^Engine Records Ltd 1 Analytical Row London Receipt /u;

/** Closes with the seller address's footer. */
const endsWithFooter = /VAT exempt\. Thank you!$/u;

/** Anything calling it an invoice. */
const invoice = /invoice/iu;

/** Opens with the band's name alone. */
const fromBand = /^Difference Engine Receipt /u;

/** Opens with the band's name at the seller address. */
const fromBandAtSenderAddress = /^Difference Engine 1 Analytical Row London Receipt /u;

/** The seller address, there to keep its space but not shown. */
const hiddenSender = /<address [^>]*style="visibility: hidden;"><strong>Engine Records Ltd/u;

/** Opens with the title, then the buyer. */
const fromNobody = /^Receipt Buyer Ada Lovelace /u;

/** Closes with the total, in any locale's format. */
const endsWithTotal = /Total \S+ ?68[.,]75 ?\S*$/u;

/** The receipt's text, without markup or runs of whitespace. */
function receiptText(printed: Order, from?: SellerAddress) {
	return text(render(Receipt, { props: { order: printed, sender: from } }).body);
}

function text(body: string) {
	return body
		.replaceAll(/<[^>]*>/gu, ' ')
		.replaceAll(/\s+/gu, ' ')
		.trim();
}

describe('receipt', () => {
	it('shows the seller, buyer, address, date, payment ID and footer', () => {
		const text = receiptText(order([row()]), sender);

		expect(text).toMatch(fromSender);
		expect(text).toContain('Ada Lovelace 12 Engine Lane NW1 London United Kingdom');
		expect(text).toContain('2026/11/01');
		expect(text).toContain('4242');
		expect(text).toMatch(endsWithFooter);
		expect(text).not.toContain('Warehouse');
		expect(text).not.toMatch(invoice);
	});

	it('lists every order item, digital sales included, with option, quantity and price', () => {
		const text = receiptText(
			order([
				row(),
				row({
					sale_item_id: 2,
					item_name: 'Analytical Download by Ada',
					option: null,
					quantity: 1,
					sub_total: 9,
					digital: true,
				}),
			]),
		);

		expect(text).toContain(`Analytical LP (Black vinyl) Ada 3 ${formatMoney(61.5, 'EUR')}`);
		expect(text).toContain(`Analytical Download Ada 1 ${formatMoney(9, 'EUR')}`);
	});

	it('shows subtotal, shipping, tax, discount code and total in the order currency', () => {
		const text = receiptText(
			order([row({ currency: 'USD' })], { tax: 4.1, discountCodes: ['ENGINE10'], total: 72.85 }),
		);

		expect(text).toContain(
			[
				`Subtotal ${formatMoney(61.5, 'USD')}`,
				`Shipping ${formatMoney(7.25, 'USD')}`,
				`Tax ${formatMoney(4.1, 'USD')}`,
				'Discount code ENGINE10',
				`Total ${formatMoney(72.85, 'USD')}`,
			].join(' '),
		);
	});

	it('prints for an order with only digital sales, without an address or shipping', () => {
		const digital = row({
			item_name: 'Analytical Download by Ada',
			option: null,
			digital: true,
			ship_to_name: null,
			ship_to_street: null,
			ship_to_zip: null,
			ship_to_city: null,
			ship_to_country: null,
		} as unknown as Partial<OrderRow>);
		const text = receiptText(order([digital], { shipping: 0 }));

		expect(text).toContain('Receipt Buyer Ada Lovelace Ordered');
		expect(text).not.toContain('Ship to');
		expect(text).not.toContain('Shipping');
	});

	it("shows the band's name without a seller address, or for an empty name, and no footer without one", () => {
		expect(receiptText(order([row()]))).toMatch(fromBand);
		expect(receiptText(order([row()]), { ...sender, name: '' })).toMatch(fromBandAtSenderAddress);
		expect(receiptText(order([row()]), { ...sender, footer: '' })).toMatch(endsWithTotal);
	});

	it('closes with the fine print, and leaves it out with it turned off', () => {
		const props = {
			order: order([row()]),
			sender: { ...sender, fine_print: 'Registered in England No. 1815' },
		};

		expect(text(render(Receipt, { props }).body)).toMatch(
			/Thank you! Registered in England No\. 1815$/u,
		);
		expect(text(render(Receipt, { props: { ...props, finePrint: false } }).body)).toMatch(
			endsWithFooter,
		);
	});

	it('leaves out the footer with it turned off', () => {
		const { body } = render(Receipt, { props: { order: order([row()]), sender, footer: false } });

		expect(text(body)).toMatch(fromSender);
		expect(text(body)).toMatch(endsWithTotal);
	});

	it('leaves out the seller without the sender address, and hides it beside a logo, keeping its space', () => {
		const props = { order: order([row()]), sender, senderAddress: false };
		const { body } = render(Receipt, { props: { ...props, logo: 'asset://logo.png' } });

		expect(text(render(Receipt, { props }).body)).toMatch(fromNobody);
		expect(text(render(Receipt, { props }).body)).toMatch(endsWithFooter);
		expect(body).toMatch(hiddenSender);
		expect(body).toContain('<img src="asset://logo.png"');
	});

	it('prints the logo beside the seller address, and nothing without one', () => {
		const props = { order: order([row()]), sender };
		const { body } = render(Receipt, { props: { ...props, logo: 'asset://logo.png' } });

		expect(body).toMatch(/<img src="asset:\/\/logo\.png"/u);
		expect(render(Receipt, { props }).body).not.toContain('<img');
	});
});
