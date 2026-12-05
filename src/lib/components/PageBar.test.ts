import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import PageBar, { printoutCrumbs } from './PageBar.svelte';
import { order, row } from './testOrder';

/** The breadcrumb navigation's markup alone. */
function breadcrumbs(crumbs: { label: string; href?: string }[]) {
	const { body } = render(PageBar, { props: { crumbs } });

	return body.match(/<nav aria-label="Breadcrumb">.*<\/nav>/su)?.[0] ?? '';
}

describe('page bar', () => {
	it('links every crumb but the last, starting at Orders, and marks the last as the current page', () => {
		const nav = breadcrumbs([
			{ label: 'Order from Jane Doe', href: '/order?id=1' },
			{ label: 'Sticker' },
		]);
		const links = [...nav.matchAll(/<a href="([^"]*)"[^>]*>([^<]*)<\/a>/gu)].map(
			([, href, label]) => [href, label],
		);

		expect(links).toEqual([
			['/', 'Overview'],
			['/order?id=1', 'Order from Jane Doe'],
		]);
		expect(nav).toMatch(/<span aria-current="page"[^>]*>Sticker<\/span>/u);
	});

	it("doesn't link the last crumb, even with an address", () => {
		const nav = breadcrumbs([{ label: 'Order from Jane Doe', href: '/order?id=1' }]);

		expect(nav).not.toContain('/order?id=1');
		expect(nav).toMatch(/aria-current="page"[^>]*>Order from Jane Doe</u);
	});
});

describe('printout crumbs', () => {
	it("lead through one order's page, named for its buyer", () => {
		const loaded = order([row({ buyer_name: 'Jane Doe' })]);

		expect(printoutCrumbs('Sticker', [4242], [loaded])).toEqual([
			{ label: 'Order from Jane Doe', href: '/order?id=4242' },
			{ label: 'Sticker' },
		]);
		expect(printoutCrumbs('Receipt', [4242], [loaded]).at(-1)).toEqual({ label: 'Receipt' });
	});

	it("name the order without its buyer while it loads or once it's gone", () => {
		expect(printoutCrumbs('Receipt', [4242])[0]).toEqual({
			label: 'Order',
			href: '/order?id=4242',
		});
		expect(printoutCrumbs('Receipt', [4242], [null])[0]).toEqual({
			label: 'Order',
			href: '/order?id=4242',
		});
	});

	it('count several orders', () => {
		expect(printoutCrumbs('Sticker', [1, 2, 3])).toEqual([{ label: 'Stickers (3)' }]);
		expect(printoutCrumbs('Receipt', [1, 2, 3])).toEqual([{ label: 'Receipts (3)' }]);
	});
});
