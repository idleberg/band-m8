<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import Flyout from '#lib/components/Flyout.svelte';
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
	} from '#lib/orders';
	import { syncing } from '#lib/syncing.svelte';
	import { toast } from '#lib/toast.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	const columns: TableColumn<SortColumn>[] = [
		{ key: 'date', label: 'Date', grouped: true },
		{ key: 'buyer', label: 'Buyer', grouped: true },
		{ key: 'item', label: 'Item', grow: true },
		{ key: 'quantity', label: 'Qty', numeric: true },
		{ key: 'amount', label: 'Amount', numeric: true },
		{ key: 'payment', label: 'Payment', grouped: true },
		{ key: 'shipped', label: 'Shipped' },
	];

	const paymentStates: PaymentState[] = ['pending', 'paid', 'failed', 'refunded'];

	/** Opens on the work still to do, or on the order or band the palette opened. */
	function opened(params: Pick<URLSearchParams, 'get'>): Filters {
		const order = params.get('order');
		const band = params.get('band');

		if (order) {
			return { paymentId: Number(order) };
		}

		return band ? { bandId: Number(band) } : { shipped: false };
	}

	let filters = $state<Filters>(opened(page.url.searchParams));

	// The palette opens another order on this same page, which doesn't mount it again
	$effect(() => {
		filters = opened(page.url.searchParams);
	});

	let sort = $state(defaultSort);
	let rows = $state<OrderRow[]>([]);
	const years = $derived(byYear(rows, sort));
	let options = $state<Awaited<ReturnType<typeof filterOptions>>>({ bands: [], countries: [] });

	/** Ticked order items, by sale item ID. Only those shown are shipped in bulk. */
	const selected = new SvelteSet<string | number>();
	const selectedRows = $derived(rows.filter((row) => selected.has(row.sale_item_id)));

	/** The orders the shipment dialog is open for. */
	let shipping = $state<ShippingOrder[] | null>(null);

	/** Names an order item for its checkbox and the shipment dialog. */
	const itemName = (row: OrderRow) => `${row.buyer_name}: ${row.item_name}`;

	/** One shipment per order, of its ticked order items. */
	function shipSelected() {
		shipping = [...Map.groupBy(selectedRows, (row) => row.payment_id)].map(([paymentId, items]) => ({
			paymentId,
			saleItemIds: items.map((item) => item.sale_item_id),
			name: `${items[0]?.buyer_name}: ${items.map((item) => item.item_name).join(', ')}`,
		}));
	}

	/** Counts queries, so an answer that arrives after a newer query's is dropped. */
	let latest = 0;

	$effect(() => {
		const query = $state.snapshot(filters);
		const order = $state.snapshot(sort);
		latest += 1;
		const current = latest;

		// biome-ignore lint/suspicious/noUnusedExpressions: read so the rows reload after each sync
		syncing.version;

		listOrderItems(db, query, order)
			.then((loaded) => {
				if (current === latest) {
					rows = loaded;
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

	/** The pinned block, whose bottom edge is where the scrolled tables show from. */
	let pinned = $state<HTMLElement>();

	/** The bar pinned below while there's a year further down, whose top edge is where the tables stop showing. */
	let footer = $state<HTMLElement>();

	/** The nearest years whose headings are scrolled out of view above and below, which the jump links go to. */
	let above = $state<number>();
	let below = $state<number>();

	function locate() {
		const main = pinned?.closest('main');

		if (!main || !pinned) {
			return;
		}

		const top = pinned.getBoundingClientRect().bottom;
		const end = footer?.getBoundingClientRect().top ?? main.getBoundingClientRect().bottom;
		let nearestAbove: number | undefined;
		let nearestBelow: number | undefined;

		for (const heading of main.querySelectorAll<HTMLElement>('h2[data-year]')) {
			const headingTop = heading.getBoundingClientRect().top;

			// A pixel's slack, since a jump can land a fraction short of the edge
			if (headingTop < top - 1) {
				nearestAbove = Number(heading.dataset.year);
			} else if (headingTop >= end) {
				nearestBelow ??= Number(heading.dataset.year);
			}
		}

		above = nearestAbove;
		below = nearestBelow;
	}

	/** Scrolls a year's heading up to the pinned block and focuses it, so Tab goes on into its table. */
	function jump(year: number) {
		const main = pinned?.closest('main');
		const heading = main?.querySelector<HTMLElement>(`h2[data-year="${year}"]`);

		if (!main || !pinned || !heading) {
			return;
		}

		main.scrollBy({ top: heading.getBoundingClientRect().top - pinned.getBoundingClientRect().bottom });
		heading.focus({ preventScroll: true });
	}

	$effect(() => {
		const main = pinned?.closest('main');

		main?.addEventListener('scroll', locate, { passive: true });

		return () => main?.removeEventListener('scroll', locate);
	});

	// Again whenever the tables or the bar below change, since the headings move with them
	$effect(() => {
		// biome-ignore lint/suspicious/noUnusedExpressions: read so the links follow the tables
		years;
		locate();
	});

	async function copy(text: string, what: string) {
		try {
			await navigator.clipboard.writeText(text);
		} catch (e) {
			errors.report(e);

			return;
		}

		toast.show(`${what} copied to clipboard`);
	}
</script>

<svelte:window onresize={locate} />

<!-- The active tab shows the name already -->
<h1 class="visually-hidden">Orders</h1>

<!-- Pinned above the table while it scrolls -->
<div class="pinned" bind:this={pinned}>
	<search class="filters">
		<input type="search" spellcheck="false" aria-label="Search orders" placeholder="Search orders" bind:value={filters.search} />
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
			From
			<input type="date" bind:value={filters.from} />
		</label>
		<label>
			To
			<input type="date" bind:value={filters.to} />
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
	</search>

	<div class="count">
		<p role="status">
			{formatNumber(rows.length)} order {rows.length === 1 ? 'item' : 'items'}{#if filters.paymentId !== undefined} of order {filters.paymentId}{/if}{#if selectedRows.length > 0}, {formatNumber(selectedRows.length)} selected{/if}
		</p>
		<div class="buttons">
			{#if filters.paymentId !== undefined}
				<button type="button" onclick={() => goto('/')}>Show all</button>
			{/if}
			{#if selectedRows.length > 0}
				<!-- WebKit doesn't focus buttons on click, so it focuses itself for the dialog to give focus back to -->
				<button type="button" onclick={(event) => {
					event.currentTarget.focus();
					shipSelected();
				}}>Mark selected shipped</button>
			{/if}
		</div>
		{#if above !== undefined}
			{@const year = above}
			<button type="button" class="plain jump" aria-label="Up to {year}" onclick={() => jump(year)}><span aria-hidden="true">↑</span> {year}</button>
		{/if}
	</div>
</div>

{#snippet cell(row: OrderRow, column: SortColumn)}
	{#if column === 'date'}
		{formatDate(row.order_date)}
	{:else if column === 'buyer'}
		{row.buyer_name}
	{:else if column === 'item'}
		{@const name = splitItemName(row.item_name, row.artist)}
		<div class="line">{name.title}{#if row.option}<span class="muted"> ({row.option})</span>{/if}</div>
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
		{#if !row.ship_date}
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
	<Flyout>
		<button type="button" role="menuitem" onclick={() => {
			shipping = [{ paymentId: row.payment_id, name: `${row.buyer_name}'s order` }];
		}}>Mark order shipped</button>
		<button type="button" role="menuitem" onclick={() => {
			shipping = [{ paymentId: row.payment_id, saleItemIds: [row.sale_item_id], name: itemName(row) }];
		}}>Mark item shipped</button>
		<button type="button" role="menuitem" onclick={() => copy(row.buyer_email, 'Buyer email')}>Copy buyer email</button>
		<button type="button" role="menuitem" onclick={() => copy(shippingAddress(row), 'Address')}>Copy address</button>
	</Flyout>
{/snippet}

<!-- One table per year, sharing one sort -->
{#each years as [year, yearRows] (year)}
	<h2 data-year={year} tabindex="-1">{year}</h2>
	<Table
		label="Orders {year}"
		{columns}
		rows={yearRows}
		key={(row) => row.sale_item_id}
		group={(row) => row.payment_id}
		{selected}
		rowName={itemName}
		bind:sort
		{cell}
		{actions}
	/>
{/each}

<!-- Pinned below the tables while there's a year further down -->
{#if below !== undefined}
	{@const year = below}
	<div class="footer" bind:this={footer}>
		<button type="button" class="plain" aria-label="Down to {year}" onclick={() => jump(year)}><span aria-hidden="true">↓</span> {year}</button>
	</div>
{/if}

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
	   Sticky offsets count from inside that padding, hence the negative top. Above focused buttons in the rows, which are
	   lifted to 1. */
	.pinned {
		position: sticky;
		top: calc(-1 * var(--gutter));
		z-index: 2;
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
		width: 24ch;
	}

	.count {
		display: flex;
		gap: 2ch;
		align-items: baseline;
	}

	.count p {
		margin: 0;
		color: var(--muted);
	}

	.muted {
		color: var(--muted);
	}

	h2 {
		margin: 1rem 0 0.5rem;
		font-size: 1.25rem;
		text-transform: var(--case);
	}

	/* At the count row's far end, where it adds no height, so the pinned block doesn't shift the rows as it comes and goes */
	.jump {
		margin-left: auto;
	}

	/* Over <main>'s bottom padding, like .pinned over its top */
	.footer {
		position: sticky;
		bottom: calc(-1 * var(--gutter));
		z-index: 2;
		margin: 0 calc(-1 * var(--gutter)) calc(-1 * var(--gutter));
		padding: 0.5rem var(--gutter) var(--gutter);
		background: var(--paper);
	}
</style>
