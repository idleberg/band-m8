<script lang="ts">
	import { tick } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { copy } from '#lib/clipboard';
	import Flyout from '#lib/components/Flyout.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import ShipmentDialog, { type ShippingOrder } from '#lib/components/ShipmentDialog.svelte';
	import Table, { type TableColumn } from '#lib/components/Table.svelte';
	import { db } from '#lib/db';
	import { errors } from '#lib/errors.svelte';
	import { formatDate, formatMoney, formatNumber } from '#lib/format';
	import {
		byYear,
		defaultSort,
		type Filters,
		filterOptions,
		listOrderItems,
		type OrderRow,
		type PaymentState,
		type SortColumn,
		shippingAddress,
		splitItemName,
		totals,
	} from '#lib/orders';
	import { syncing } from '#lib/syncing.svelte';
	import { goto, snapshot } from '$app/navigation';
	import { page } from '$app/state';

	const columns: TableColumn<SortColumn>[] = [
		{ key: 'date', label: 'Date', hint: 'Date of the order', grouped: true },
		{ key: 'buyer', label: 'Buyer', hint: 'Who placed the order', grouped: true },
		{ key: 'item', label: 'Item', hint: 'Merch item', grow: true },
		{ key: 'quantity', label: 'Qty', hint: 'Quantity ordered', numeric: true },
		{ key: 'amount', label: 'Amount', hint: 'Amount paid for the item', numeric: true },
		{ key: 'payment', label: 'Payment', hint: 'How the order was paid', grouped: true },
		{ key: 'shipped', label: 'Shipped', hint: 'Date the item was shipped' },
	];

	const paymentStates: PaymentState[] = ['pending', 'paid', 'failed', 'refunded'];

	/** Opens on every order item, or on the band the palette opened. The open orders table shows the work to do. */
	function opened(params: Pick<URLSearchParams, 'get'>): Filters {
		const band = params.get('band');

		return band ? { bandId: Number(band) } : {};
	}

	let filters = $state<Filters>(opened(page.url.searchParams));

	// The palette opens another band on this same page, which doesn't mount it again
	$effect(() => {
		filters = opened(page.url.searchParams);
	});

	let sort = $state(defaultSort);
	let rows = $state<OrderRow[]>([]);

	/** Where <main> was scrolled to when an order page was opened, until the rows are back to scroll to it. */
	let restoredScroll: number | undefined;

	// Going back from an order page shows the table as it was left
	snapshot({
		capture: () => ({
			filters: $state.snapshot(filters),
			sort: $state.snapshot(sort),
			scroll: pinned?.closest('main')?.scrollTop ?? 0,
			ticked: [...selected],
		}),
		restore: ({ filters: left, sort: leftSort, scroll, ticked }) => {
			filters = left;
			sort = leftSort;
			selected.clear();

			for (const id of ticked) {
				selected.add(id);
			}

			restoredScroll = scroll;
		},
	});

	/** Physical order items still to ship, in a table of their own above the years, which show the rest. */
	const isOpen = (row: OrderRow) => !(row.digital || row.ship_date);
	const open = $derived(rows.filter(isOpen));

	/** Each year's total of the order items shown, its open ones included, which sit in the open orders table instead. */
	const yearTotals = $derived(
		new Map(
			byYear(rows, sort).map(([year, yearRows]) => [
				year,
				{ amounts: totals(yearRows), quantity: yearRows.reduce((sum, row) => sum + row.quantity, 0) },
			]),
		),
	);

	/** The open orders table, if there are any, then one table per year with its total. Named by their headings. */
	const sections = $derived([
		...(open.length > 0 ? [{ name: 'Open', label: 'Open orders', rows: open, total: undefined }] : []),
		...byYear(
			rows.filter((row) => !isOpen(row)),
			sort,
		).map(([year, yearRows]) => ({
			name: String(year),
			label: `Orders ${year}`,
			rows: yearRows,
			total: yearTotals.get(year),
		})),
	]);
	let options = $state<Awaited<ReturnType<typeof filterOptions>>>({ bands: [], countries: [] });

	/** Ticked order items, by sale item ID. Only those shown are shipped in bulk. */
	const selected = new SvelteSet<string | number>();
	const selectedRows = $derived(rows.filter((row) => selected.has(row.sale_item_id)));

	/** The ticked ones still to ship: shipped ones stay tickable for stickers, but marking them again would overwrite
	 * their shipment and notify the buyer twice. */
	const unshippedRows = $derived(selectedRows.filter((row) => !row.ship_date));

	/** The orders the shipment dialog is open for. */
	let shipping = $state<ShippingOrder[] | null>(null);

	/** Names an order item for its checkbox and the shipment dialog. */
	const itemName = (row: OrderRow) => `${row.buyer_name}: ${row.item_name}`;

	/** Opens a sticker or receipt page with one per ticked order, in the order the tables show them. */
	function printTicked(path: '/sticker' | '/receipts') {
		const ticked = sections.flatMap((section) => section.rows).filter((row) => selected.has(row.sale_item_id));
		const ids = new Set(ticked.map((row) => row.payment_id));

		goto(`${path}?ids=${[...ids].join(',')}`);
	}

	/** One shipment per order, of its ticked order items still to ship. */
	function shipSelected() {
		shipping = [...Map.groupBy(unshippedRows, (row) => row.payment_id)].map(([paymentId, items]) => ({
			paymentId,
			saleItemIds: items.map((item) => item.sale_item_id),
			name: `${items[0]?.buyer_name}: ${items.map((item) => item.item_name).join(', ')}`,
		}));
	}

	/** Counts queries, so an answer that arrives after a newer query's is dropped. */
	let latest = 0;

	$effect(() => {
		const query: Filters = $state.snapshot(filters);
		const order = $state.snapshot(sort);
		latest += 1;
		const current = latest;

		// biome-ignore lint/suspicious/noUnusedExpressions: read so the rows reload after each sync
		syncing.version;

		listOrderItems(db, query, order)
			.then(async (loaded) => {
				if (current !== latest) {
					return;
				}

				rows = loaded;

				if (restoredScroll !== undefined) {
					const scroll = restoredScroll;

					restoredScroll = undefined;
					await tick();
					pinned?.closest('main')?.scrollTo({ top: scroll });
				}
			})
			.catch(errors.report);
	});

	$effect(() => {
		// biome-ignore lint/suspicious/noUnusedExpressions: read so the choices reload after each sync
		syncing.version;

		filterOptions(db)
			.then((loaded) => {
				options = loaded;
			})
			.catch(errors.report);
	});

	/** The pinned block, whose bottom edge is where the headings stick at the top. */
	let pinned = $state<HTMLElement>();
	let pinnedHeight = $state(0);

	/** The headings' height, all the same, which the tables' heading rows stick below. */
	let headingHeight = $state(0);

	/** The names of the headings nearest out of view above and below. Every heading sticks at the top or the bottom once
	 * it's scrolled past; these two are painted over the others stuck there. */
	let above = $state<string>();
	let below = $state<string>();

	/** Sticky headings show where they're stuck, so each one's place in the flow is read off the top of its table. */
	function locate() {
		const main = pinned?.closest('main');

		if (!(main && pinned)) {
			return;
		}

		const top = pinned.getBoundingClientRect().bottom;
		const end = main.getBoundingClientRect().bottom - Number.parseFloat(getComputedStyle(main).paddingBottom);
		let nearestAbove: HTMLElement | undefined;
		let nearestAboveTop = 0;
		/** The heading stuck at the top before nearestAbove, which that one pushes out as it comes in */
		let outgoing: HTMLElement | undefined;
		let nearestBelow: string | undefined;

		for (const heading of main.querySelectorAll<HTMLElement>('h2[data-section]')) {
			const flowBottom = heading.nextElementSibling?.getBoundingClientRect().top ?? 0;
			const flowTop = flowBottom - heading.offsetHeight;

			heading.style.transform = '';
			heading.style.clipPath = '';

			// Once it reaches the heading stuck at the top it slides over it. A pixel's slack, since a jump can land a fraction short.
			if (flowTop < top + heading.offsetHeight - 1) {
				outgoing = nearestAbove;
				nearestAbove = heading;
				nearestAboveTop = flowTop;
			} else if (flowBottom > end) {
				nearestBelow ??= heading.dataset.section;
			}
		}

		// While the new heading slides into place, the old one rides up on top of it and is cut off at the pinned block's
		// edge, so it looks pushed out under the filters instead of covered
		const overlap = nearestAbove ? top + nearestAbove.offsetHeight - nearestAboveTop : 0;

		if (outgoing && nearestAbove && overlap < nearestAbove.offsetHeight) {
			outgoing.style.transform = `translateY(${-overlap}px)`;
			outgoing.style.clipPath = `inset(${overlap}px 0 0)`;
		}

		above = nearestAbove?.dataset.section;
		below = nearestBelow;
	}

	/** Scrolls a table's heading to just below the one stuck at the top, and focuses it, so Tab goes on into its table. */
	function jump(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		const heading = event.currentTarget.parentElement;
		const main = heading?.closest('main');
		const table = heading?.nextElementSibling;

		if (!(((main && pinned ) && heading ) && table)) {
			return;
		}

		const flowTop = table.getBoundingClientRect().top - heading.offsetHeight;

		// The heading stuck at the top is as tall as this one
		main.scrollBy({
			top: flowTop - pinned.getBoundingClientRect().bottom - heading.offsetHeight,
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
		});
		event.currentTarget.focus({ preventScroll: true });
	}

	/** Each table sizes its columns to its own rows, so a longer name in one year would shift its columns. This widens
	 * every column to its widest across the tables, so they line up down the page. The item column takes what's left.
	 * The widths only hold in fixed layout: in auto layout, the item column's 100% shrinks the others to their content. */
	function align() {
		const main = pinned?.closest('main');

		if (!main) {
			return;
		}

		const tables = [...main.querySelectorAll('table')];
		const headings = tables.flatMap((table) => [...(table.tHead?.rows[0]?.cells ?? [])]);
		const heads = tables.map((table) =>
			[...(table.tHead?.rows[0]?.cells ?? [])].filter((cell) => !cell.classList.contains('grow')),
		);

		// Back to each table's own widths first, so the widest is measured afresh after the rows change
		for (const table of tables) {
			table.style.tableLayout = '';
		}

		for (const cell of headings) {
			cell.style.width = '';
		}

		const widths: number[] = [];

		for (const cells of heads) {
			for (const [i, cell] of cells.entries()) {
				widths[i] = Math.max(widths[i] ?? 0, Number.parseFloat(getComputedStyle(cell).width));
			}
		}

		for (const cells of heads) {
			for (const [i, cell] of cells.entries()) {
				cell.style.width = `${widths[i]}px`;
			}
		}

		// In fixed layout, the item column takes what's left without a width of its own
		for (const cell of headings) {
			if (cell.classList.contains('grow')) {
				cell.style.width = 'auto';
			}
		}

		for (const table of tables) {
			table.style.tableLayout = 'fixed';
		}
	}

	$effect(() => {
		const main = pinned?.closest('main');

		main?.addEventListener('scroll', locate, { passive: true });

		return () => main?.removeEventListener('scroll', locate);
	});

	// Again whenever the tables change, since their widths and the headings move with them
	$effect(() => {
		// biome-ignore lint/suspicious/noUnusedExpressions: read so the columns and headings follow the tables
		sections;
		align();
		locate();
	});
</script>

<svelte:window onresize={locate} />

<!-- The active tab shows the name already -->
<h1 class="visually-hidden">Orders</h1>

<!-- Pinned above the table while it scrolls -->
<div class="pinned" bind:this={pinned} bind:offsetHeight={pinnedHeight}>
	<search class="filters">
		<input type="search" spellcheck="false" aria-label="Search orders" placeholder="Search orders" bind:value={filters.search} />
		<div class="selects">
			<label>
				Band
				<select bind:value={filters.bandId}>
					<option value={undefined}>All</option>
					{#each options.bands as band (band.band_id)}
						<option value={band.band_id}>{band.name}</option>
					{/each}
				</select>
			</label>
			<label>
				Payment
				<select bind:value={filters.paymentState}>
					<option value={undefined}>All</option>
					{#each paymentStates as state (state)}
						<option value={state}>{state}</option>
					{/each}
				</select>
			</label>
			<label>
				Shipped
				<select bind:value={filters.shipped}>
					<option value={undefined}>All</option>
					<option value={false}>Unshipped</option>
					<option value={true}>Shipped</option>
				</select>
			</label>
			<label>
				Type
				<select bind:value={filters.type}>
					<option value={undefined}>All</option>
					<option value="physical">Physical</option>
					<option value="digital">Digital</option>
				</select>
			</label>
			<label>
				Ship to
				<select bind:value={filters.country}>
					<option value={undefined}>All</option>
					{#each options.countries as country (country.code)}
						<option value={country.code}>{country.name}</option>
					{/each}
				</select>
			</label>
		</div>
	</search>

	<div class="count">
		<p role="status">
			{formatNumber(rows.length)} order {rows.length === 1 ? 'item' : 'items'}{#if selectedRows.length > 0}, {formatNumber(selectedRows.length)} selected{/if}
		</p>
		<div class="buttons">
			{#if selectedRows.length > 0}
				<!-- WebKit doesn't focus buttons on click, so it focuses itself for the dialog to give focus back to -->
				<!-- Large, the shipping one primary, like the order page's -->
				<button type="button" class="large primary" disabled={unshippedRows.length === 0} title={unshippedRows.length === 0 ? 'Every selected order item is shipped' : undefined} onclick={(event) => {
					event.currentTarget.focus();
					shipSelected();
				}}><Icon name="check-square" /> Mark selected shipped</button>
				<button type="button" class="large" onclick={() => printTicked('/sticker')}><Icon name="printer" /> Print stickers</button>
				<button type="button" class="large" onclick={() => printTicked('/receipts')}><Icon name="printer" /> Print receipts</button>
			{/if}
		</div>
	</div>
</div>

{#snippet cell(row: OrderRow, column: SortColumn)}
	{#if column === 'date'}
		{formatDate(row.order_date)}
	{:else if column === 'buyer'}
		<div class="line">{row.buyer_name}</div>
		<!-- Empty for an order with nothing to ship -->
		{#if row.ship_to_country}
			<div class="line muted">{row.ship_to_country}</div>
		{/if}
	{:else if column === 'item'}
		{@const name = splitItemName(row.item_name, row.artist)}
		<!-- The keyboard's way to the order page, which a click anywhere in the row opens too -->
		<div class="line"><a href="/order?id={row.payment_id}">{name.title}</a>{#if row.option}<span class="muted"> ({row.option})</span>{/if}</div>
		{#if name.artist}
			<div class="line muted">{name.artist}</div>
		{/if}
	{:else if column === 'quantity'}
		{formatNumber(row.quantity)}
	{:else if column === 'amount'}
		{formatMoney(row.order_total, row.currency)}
	{:else if column === 'payment'}
		{row.payment_state}
	{:else if column === 'shipped'}
		{#if row.digital}
			—
		{:else if !row.ship_date}
			no
		{:else}
			{formatDate(row.ship_date)}
			<!-- Shipped on bandcamp.com, it has no shipment -->
			{#if row.shipment}
				{row.shipment.carrier}
				{#if row.shipment.tracking_url}
					<a href={row.shipment.tracking_url} target="_blank" rel="noreferrer">{row.shipment.tracking_code ?? 'tracking'}</a>
				{:else}
					{row.shipment.tracking_code}
				{/if}
			{/if}
		{/if}
	{/if}
{/snippet}

{#snippet actions(row: OrderRow)}
	<!-- A digital sale has nothing to ship, so nothing here can send it to Bandcamp as shipped -->
	<Flyout>
		<!-- A shipped item of a multi-item order may still have unshipped siblings, which the order covers -->
		{#if !row.digital && !(row.ship_date && row.physical_items === 1)}
			<button type="button" role="menuitem" onclick={() => {
				shipping = [{ paymentId: row.payment_id, name: `${row.buyer_name}'s order` }];
			}}><Icon name="check-square" /> Mark order shipped</button>
			<!-- With one order item, the order is the item -->
			{#if row.physical_items > 1 && !row.ship_date}
				<button type="button" role="menuitem" onclick={() => {
					shipping = [{ paymentId: row.payment_id, saleItemIds: [row.sale_item_id], name: itemName(row) }];
				}}><Icon name="check-square" /> Mark item shipped</button>
			{/if}
		{/if}
		<button type="button" role="menuitem" onclick={() => copy(row.buyer_email, 'Buyer email')}><Icon name="copy" /> Copy buyer email</button>
		{#if !row.digital}
			<button type="button" role="menuitem" onclick={() => copy(shippingAddress(row), 'Address')}><Icon name="copy" /> Copy address</button>
			<button type="button" role="menuitem" onclick={() => goto(`/sticker?ids=${row.payment_id}`)}><Icon name="printer" /> Print sticker</button>
		{/if}
	</Flyout>
{/snippet}

<!-- Open orders, then one table per year, sharing one sort -->
{#if open.length === 0}
	<p class="none">No open orders</p>
{/if}
{#each sections as section (section.name)}
	<!-- Amounts one line per currency -->
	{#snippet foot(column: SortColumn)}
		{#if column === 'date'}
			Total
		{:else if column === 'quantity'}
			{formatNumber(section.total?.quantity ?? 0)}
		{:else if column === 'amount'}
			{#each section.total?.amounts ?? [] as total (total.currency)}
				<div>{formatMoney(total.amount, total.currency)}</div>
			{/each}
		{/if}
	{/snippet}
	<h2 data-section={section.name} class={{ above: section.name === above, below: section.name === below }} style:top="calc({pinnedHeight}px - var(--gutter))" bind:offsetHeight={headingHeight}>
		<button type="button" class="plain" onclick={jump}>{section.name}</button>
	</h2>
	<Table
		label={section.label}
		{columns}
		rows={section.rows}
		key={(row) => row.sale_item_id}
		group={(row) => row.payment_id}
		{selected}
		selectable={(row) => !row.digital}
		rowName={itemName}
		bind:sort
		{cell}
		foot={section.total ? foot : undefined}
		{actions}
		onopen={(row) => goto(`/order?id=${row.payment_id}`)}
		headTop="calc({pinnedHeight + headingHeight}px - var(--gutter))"
	/>
{/each}

{#if shipping}
	<ShipmentDialog orders={shipping} onclose={(shipped) => {
		shipping = null;

		if (shipped) {
			selected.clear();
		}
	}} />
{/if}

<style>
	/* Over <main>'s padding, so it sits flush with the top and covers the rows right up to the edges as they scroll under.
	   Sticky offsets count from inside that padding, hence the negative top. Above the tables' heading rows, at 2, which
	   come later and would otherwise slide over it as their table scrolls away. */
	.pinned {
		position: sticky;
		top: calc(-1 * var(--gutter));
		z-index: 3;
		margin: calc(-1 * var(--gutter)) calc(-1 * var(--gutter)) 0;
		padding: var(--gutter) var(--gutter) 0.5rem;
		background: var(--paper);
	}

	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 2ch;
		margin: 0 0 1rem;
	}

	.selects {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 2ch;
	}

	label {
		display: flex;
		gap: 1ch;
		align-items: baseline;
		text-transform: var(--case);
	}

	input {
		border: none;
		border-bottom: 1px solid currentColor;
		padding: 0;
		background: none;
	}

	input[type="search"] {
		flex: 1 1 24ch;
	}

	/* The buttons on the right, all on a line of their own when the count leaves them too little room: the group wraps,
	   never a single button. As tall as a large button, border included, so the tables don't move down when ticking a
	   row shows them. */
	.count {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 2ch;
		align-items: center;
		min-height: calc(1lh + 0.5rem + 2px);
	}

	/* Nor does a label break inside its button */
	.count .buttons {
		margin-left: auto;
		white-space: nowrap;
	}

	.count p {
		margin: 0;
		color: var(--muted);
	}

	.muted {
		color: var(--muted);
	}

	/* In place of the open orders table, the size of the year headings */
	.none {
		margin: 0;
		padding: 1rem 0 0.5rem;
		color: var(--muted);
		font-size: 1.25rem;
		text-transform: var(--case);
	}

	/* Stuck below the pinned block or at the bottom once scrolled past. Flush on its table and the block or table above,
	   with the gaps inside, so the table's top is where the heading sits in the flow, and the first one doesn't move
	   when it sticks. Over <main>'s side padding, so rows don't show beside it. Above the tables' heading rows, like the
	   pinned block. */
	h2 {
		position: sticky;
		bottom: 0;
		z-index: 3;
		margin: 0 calc(-1 * var(--gutter));
		padding: 1rem var(--gutter) 0.5rem;
		background: var(--paper);
		font-size: 1.25rem;
		text-transform: var(--case);
	}

	/* More room between one table and the next heading. A margin, so stuck headings stay as tall. */
	h2 ~ h2 {
		margin-top: 1rem;
	}

	h2 button {
		font: inherit;
		text-transform: inherit;
	}

	h2.above {
		z-index: 4;
	}

	/* Covers <main>'s bottom padding too, so rows don't show below it */
	h2.below {
		z-index: 4;
		box-shadow: 0 var(--gutter) var(--paper);
	}
</style>
