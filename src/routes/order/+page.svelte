<script lang="ts">
	import { invoke } from '@tauri-apps/api/core';
	import { copy } from '#lib/clipboard';
	import Icon from '#lib/components/Icon.svelte';
	import PageBar, { orderCrumb } from '#lib/components/PageBar.svelte';
	import ShipmentDialog, { type ShippingOrder } from '#lib/components/ShipmentDialog.svelte';
	import Table, { type TableColumn } from '#lib/components/Table.svelte';
	import { db } from '#lib/db';
	import { errors } from '#lib/errors.svelte';
	import { formatDate, formatMoney, formatNumber, mapHref, telHref } from '#lib/format';
	import { mapService } from '#lib/mapService.svelte';
	import { loadOrder, type Order, type OrderRow, shippingAddress, splitItemName } from '#lib/orders';
	import { syncing } from '#lib/syncing.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	type Column = 'item' | 'sku' | 'quantity' | 'price' | 'shipped';

	/** A line of a field, left out when empty. */
	type Line = string | null | undefined;

	const columns: TableColumn<Column>[] = [
		{ key: 'item', label: 'Item', hint: 'Merch item', grow: true },
		{ key: 'sku', label: 'SKU', hint: 'Stock keeping unit' },
		{ key: 'quantity', label: 'Qty', hint: 'Quantity ordered', numeric: true },
		{ key: 'price', label: 'Price', hint: 'Price per item', numeric: true },
		{ key: 'shipped', label: 'Shipped', hint: 'Date the item was shipped' },
	];

	const paymentId = $derived(Number(page.url.searchParams.get('id')));

	/** Undefined while it loads, null once Bandcamp no longer returns it. */
	let order = $state<Order | null>();

	// Again for another order the palette opens on this same page, and after each sync or shipment
	$effect(() => {
		const id = paymentId;

		// biome-ignore lint/suspicious/noUnusedExpressions: read so the order reloads after each sync
		syncing.version;

		loadOrder(db, id)
			.then((loaded) => {
				if (id === paymentId) {
					order = loaded;
				}
			})
			.catch(errors.report);
	});

	const physical = $derived(order?.items.filter((row) => !row.digital) ?? []);

	const unshipped = $derived(physical.some((row) => !row.ship_date));

	/** Every order item has the order's own fields; only a physical one has the address and notes. */
	const first = $derived(physical[0] ?? order?.items[0]);

	/** The amounts under the order items: shipping when something ships, tax when there is any. */
	const totals = $derived(
		order && first
			? [
					{ label: 'Subtotal', amount: order.amounts.subtotal, shown: true },
					{ label: 'Shipping', amount: order.amounts.shipping, shown: physical.length > 0 },
					{ label: 'Tax', amount: order.amounts.tax, shown: order.amounts.tax !== 0 },
					{ label: 'Total', amount: order.amounts.total, shown: true },
				]
					.filter((total) => total.shown)
					.map((total) => ({ label: total.label, amount: formatMoney(total.amount, first.currency) }))
			: [],
	);

	const shipTo = $derived(physical[0] && shippingAddress(physical[0]));

	/** Without the recipient's name, so the map service only learns where, not who. */
	const shipToPlace = $derived(physical[0] && shippingAddress(physical[0], false));

	/** The orders the shipment dialog is open for. */
	let shipping = $state<ShippingOrder[] | null>(null);

	/** WebKit doesn't focus buttons on click, so the opener focuses itself for the dialog to give focus back to. */
	function ship(event: MouseEvent & { currentTarget: HTMLButtonElement }, orders: ShippingOrder[]) {
		event.currentTarget.focus();
		shipping = orders;
	}
</script>

<!-- A field, or one of several lines, left out when they're all empty -->
{#snippet field(label: string, value: Line | Line[])}
	{@const text = [value].flat().filter(Boolean).join('\n')}
	{#if text}
		<dt>{label}</dt>
		<dd>{text}</dd>
	{/if}
{/snippet}

<!-- Named for what it copies, such as "Copy buyer email" -->
{#snippet copyButton(text: string, what: string)}
	{@const label = `Copy ${what[0].toLowerCase()}${what.slice(1)}`}
	<button type="button" class="icon" aria-label={label} title={label} onclick={() => copy(text, what)}><Icon name="copy" /></button>
{/snippet}

{#snippet cell(row: OrderRow, column: Column)}
	{#if column === 'item'}
		{@const name = splitItemName(row.item_name, row.artist)}
		<div class="line">{name.title}{#if row.option}<span class="muted"> ({row.option})</span>{/if}</div>
		{#if name.artist}
			<div class="line muted">{name.artist}</div>
		{/if}
	{:else if column === 'sku'}
		{row.sku}
	{:else if column === 'quantity'}
		{formatNumber(row.quantity)}
	{:else if column === 'price'}
		{formatMoney(row.sub_total, row.currency)}
	{:else if column === 'shipped'}
		{#if row.digital}
			—
		{:else}
			{row.ship_date ? formatDate(row.ship_date) : 'no'}
		{/if}
	{/if}
{/snippet}

<!-- One line per amount, its label in the first column and the amount under the prices -->
{#snippet foot(column: Column)}
	{#if column === 'item' || column === 'price'}
		{#each totals as total (total.label)}
			<div class="sum">{column === 'item' ? total.label : total.amount}</div>
		{/each}
	{/if}
{/snippet}

{#snippet actions(row: OrderRow)}
	<!-- With one physical order item, the order is the item -->
	{#if !row.digital && !row.ship_date && physical.length > 1}
		<button type="button" onclick={(event) => {
			ship(event, [{ paymentId: row.payment_id, saleItemIds: [row.sale_item_id], name: `${row.buyer_name}: ${row.item_name}` }]);
		}}><Icon name="check-square" /> Mark shipped</button>
	{/if}
{/snippet}

<PageBar crumbs={[orderCrumb(paymentId, order)]} />

{#if order === null}
	<h1>Order not found</h1>
	<p>Order {paymentId} is no longer on Bandcamp.</p>
{:else if order && first}
	<div class="with-sidebar">
		<div>
			<h1>Order from {first.buyer_name}</h1>
			<h2>Order items</h2>
			<Table
				label="Order items"
				{columns}
				rows={order.items}
				key={(row) => row.sale_item_id}
				{cell}
				{foot}
				actions={physical.length > 1 ? actions : undefined}
			/>

			{#if order.shipments.length > 0}
				<h2>Shipments</h2>
				<ul>
					{#each order.shipments as shipment, i (i)}
						<li>
							{[formatDate(shipment.ship_date), shipment.carrier].filter(Boolean).join(' · ')}
							{#if shipment.tracking_url}
								· <a href={shipment.tracking_url} target="_blank" rel="noreferrer">{shipment.tracking_code ?? 'tracking'}</a>
							{:else if shipment.tracking_code}
								· {shipment.tracking_code}
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</div>

		<!-- Shipping and printing first, where the print preview's buttons sit, then the order's details -->
		<aside class="sidebar">
			<!-- Only an order with something to post gets shipped and a sticker; once shipped, the button stays, disabled -->
			{#if physical.length > 0}
				<button type="button" class="large primary" disabled={!unshipped} title={unshipped ? undefined : 'Every order item is shipped'} onclick={(event) => {
					ship(event, [{ paymentId, name: `${first.buyer_name}'s order` }]);
				}}><Icon name="check-square" /> Mark order shipped</button>
				<button type="button" class="large" onclick={() => goto(`/sticker?ids=${paymentId}`)}><Icon name="printer" /> Print sticker</button>
			{/if}
			<!-- An order of only digital sales gets a receipt too -->
			<button type="button" class="large" onclick={() => goto(`/receipts?ids=${paymentId}`)}><Icon name="printer" /> Print receipt</button>

			<dl class="details">
				{@render field('Band', first.band)}
				<dt>Buyer</dt>
				<dd class="contact">
					{first.buyer_name}
					{#if first.buyer_email}
						<span class="reveals">
							<a href="mailto:{first.buyer_email}" target="_blank" rel="noreferrer">{first.buyer_email}</a>
							{@render copyButton(first.buyer_email, 'Buyer email')}
						</span>
					{/if}
					{#if first.buyer_phone}
						<span class="reveals">
							<a href={telHref(first.buyer_phone)} target="_blank" rel="noreferrer">{first.buyer_phone}</a>
							{@render copyButton(first.buyer_phone, 'Buyer phone')}
						</span>
					{/if}
				</dd>
				{#if shipTo}
					{@const label = `Open in ${mapService.current}`}
					<dt>Ship to</dt>
					<dd class="reveals">
						<span>{shipTo}</span>
						<button type="button" class="icon" aria-label={label} title={label} onclick={() => {
							invoke('plugin:opener|open_url', { url: mapHref(shipToPlace ?? '', mapService.current) }).catch(errors.report);
						}}><Icon name="compass" /></button>
					</dd>
				{/if}
				{@render field('Ships from', physical[0]?.ship_from_country_name)}
				{@render field('Buyer note', first.buyer_note)}
				{@render field('Ship notes', first.ship_notes)}
				{@render field('Payment', first.payment_state)}
				<dt>Payment ID</dt>
				<dd class="reveals">
					{first.payment_id}
					{@render copyButton(String(first.payment_id), 'Payment ID')}
				</dd>
				{@render field('Discount code', order.amounts.discountCodes.join(', '))}
				{@render field('Ordered', formatDate(first.order_date))}
			</dl>
		</aside>
	</div>
{/if}

{#if shipping}
	<ShipmentDialog orders={shipping} onclose={() => {
		shipping = null;
	}} />
{/if}

<style>
	h1,
	h2 {
		margin: 1rem 0 0.5rem;
		font-size: 1.25rem;
		text-transform: var(--case);
	}

	h2 {
		margin-top: 1.5rem;
		font-size: inherit;
	}

	dl {
		margin: 0;
	}

	/* The footer is bold, as for the Orders tab's total, so the lines above Total take normal weight */
	.sum:not(:last-child) {
		font-weight: 400;
	}

	dt {
		font-weight: 700;
		text-transform: var(--case);
	}

	/* Each value on as many lines as it has, as on a parcel, and long addresses broken to fit the sidebar */
	dd {
		margin: 0;
		white-space: pre-line;
		overflow-wrap: anywhere;
	}

	/* Each label above its value, to suit the narrow sidebar */
	.details dd:not(:last-child) {
		margin-bottom: 0.75rem;
	}

	/* One line each: the markup's own line breaks would otherwise show as blank lines */
	.contact {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		white-space: normal;
	}

	/* A value with an icon button after it, shown while the value is hovered or focused. Hidden, the button still takes
	   its space, so nothing shifts. Aligned to the first line, for a multi-line address. */
	.reveals {
		display: flex;
		gap: 0.5ch;
		align-items: flex-start;
	}

	/* The negative margins keep the button, taller than a line of text, from spreading the lines apart */
	.reveals > button {
		margin-block: -0.25em;
		opacity: 0;
	}

	.reveals:is(:hover, :focus-within) > button {
		opacity: 1;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.muted {
		color: var(--muted);
	}
</style>
