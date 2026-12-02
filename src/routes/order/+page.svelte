<script lang="ts">
	import { convertFileSrc } from '@tauri-apps/api/core';
	import { type SellerAddress, sellerAddresses } from '#lib/appOwned';
	import Receipt from '#lib/components/Receipt.svelte';
	import ShipmentDialog, { type ShippingOrder } from '#lib/components/ShipmentDialog.svelte';
	import Table, { type TableColumn } from '#lib/components/Table.svelte';
	import { db } from '#lib/db';
	import { errors } from '#lib/errors.svelte';
	import { formatDate, formatMoney, formatNumber, mapHref, telHref } from '#lib/format';
	import { loadOrder, type Order, type OrderRow, shippingAddress, splitItemName } from '#lib/orders';
	import { mapService } from '#lib/mapService.svelte';
	import { syncing } from '#lib/syncing.svelte';
	import { page } from '$app/state';
	import { invoke } from '@tauri-apps/api/core';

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

	/** Every order item has the order's own fields; only a physical one has the address and notes. */
	const first = $derived(physical[0] ?? order?.items[0]);

	const shipTo = $derived(physical[0] && shippingAddress(physical[0]));

	/** Without the recipient's name, so the map service only learns where, not who. */
	const shipToPlace = $derived(physical[0] && shippingAddress(physical[0], false));

	let addresses = $state<SellerAddress[]>([]);

	$effect(() => {
		// biome-ignore lint/suspicious/noUnusedExpressions: read so an import's addresses show
		syncing.version;

		sellerAddresses(db)
			.then((loaded) => {
				addresses = loaded;
			})
			.catch(errors.report);
	});

	/** The seller address last picked for each band's orders, by band ID, kept in storage like the font. */
	let picks = $state<Record<number, number>>(JSON.parse(localStorage.getItem('seller-addresses') ?? '{}'));

	/** The band's last pick, or the default, which stands in for a pick since deleted too. */
	const sender = $derived(
		addresses.find((address) => first && address.id === picks[first.band_id]) ?? addresses[0],
	);

	function pick(bandId: number, id: number) {
		picks[bandId] = id;
		localStorage.setItem('seller-addresses', JSON.stringify(picks));
	}

	/** The order whose receipt is previewed, so another order the palette opens shows its page, not the preview. */
	let previewing = $state<number>();

	/** Shows the receipt in the print dialog. */
	async function print() {
		// On macOS Tauri swaps window.print() for a command that returns a promise; Windows' WebView2 prints itself
		await Promise.resolve(window.print());
	}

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

{#snippet actions(row: OrderRow)}
	<!-- With one physical order item, the order is the item -->
	{#if !row.digital && physical.length > 1}
		<button type="button" onclick={(event) => {
			ship(event, [{ paymentId: row.payment_id, saleItemIds: [row.sale_item_id], name: `${row.buyer_name}: ${row.item_name}` }]);
		}}>Mark shipped</button>
	{/if}
{/snippet}

{#snippet controls()}
	{#if sender}
		<select aria-label="From/Return to" value={sender.id} onchange={(event) => pick(first.band_id, Number(event.currentTarget.value))}>
			{#each addresses as address (address.id)}
				<option value={address.id}>{address.label}</option>
			{/each}
		</select>
	{:else}
		<a href="/settings">Add a seller address</a>
	{/if}
{/snippet}

<!-- The receipt at paper size, since the print dialog's thumbnail is too small to judge it. Printed alone, without the
     buttons. -->
{#if order && previewing === paymentId}
	<div class="buttons bar">
		<button type="button" onclick={() => {
			previewing = undefined;
		}}>Back</button>
		<div class="buttons">
			<button type="button" class="primary" onclick={() => print().catch(errors.report)}>Print</button>
		</div>
	</div>
	<Receipt {order} {sender} logo={sender?.logo ? convertFileSrc(sender.logo) : undefined} {controls} />
{:else}
	<div class="buttons bar">
		<button type="button" onclick={() => history.back()}>Back</button>
		<div class="buttons">
			<!-- An order of only digital sales gets a receipt too -->
			{#if first}
				<!-- From the top of the sheet, since <main> scrolls and keeps the order page's offset -->
				<button type="button" onclick={() => {
					previewing = paymentId;
					document.querySelector('main')?.scrollTo(0, 0);
				}}>Receipt</button>
			{/if}
			{#if first && physical.length > 0}
				<button type="button" class="primary" onclick={(event) => {
					ship(event, [{ paymentId, name: `${first.buyer_name}'s order` }]);
				}}>Mark order shipped</button>
			{/if}
		</div>
	</div>

	{#if order === null}
		<h1>Order not found</h1>
		<p>Order {paymentId} is no longer on Bandcamp.</p>
	{:else if order && first}
		{@const currency = first.currency}
		<h1>Order from {first.buyer_name}</h1>
		<dl>
			{@render field('Band', first.band)}
			<dt>Buyer</dt>
			<dd class="contact">
				{first.buyer_name}
				{#if first.buyer_email}
					<a href="mailto:{first.buyer_email}" target="_blank" rel="noreferrer">{first.buyer_email}</a>
				{/if}
				{#if first.buyer_phone}
					<a href={telHref(first.buyer_phone)} target="_blank" rel="noreferrer">{first.buyer_phone}</a>
				{/if}
			</dd>
			{#if shipTo}
				<dt>Ship to</dt>
				<dd>
					<a
						href={mapHref(shipToPlace ?? '', mapService.current)}
						onclick={(event) => {
							event.preventDefault();
							invoke('plugin:opener|open_url', { url: event.currentTarget.href }).catch(errors.report);
						}}
					>{shipTo}</a>
				</dd>
			{/if}
			{@render field('Ships from', physical[0]?.ship_from_country_name)}
			{@render field('Buyer note', first.buyer_note)}
			{@render field('Ship notes', first.ship_notes)}
			{@render field('Payment', first.payment_state)}
			{@render field('Payment ID', String(first.payment_id))}
			{@render field('Ordered', formatDate(first.order_date))}
		</dl>

		<h2>Order items</h2>
		<Table
			label="Order items"
			{columns}
			rows={order.items}
			key={(row) => row.sale_item_id}
			{cell}
			actions={physical.length > 1 ? actions : undefined}
		/>
		<dl>
			{@render field('Subtotal', formatMoney(order.amounts.subtotal, currency))}
			{#if physical.length > 0}
				{@render field('Shipping', formatMoney(order.amounts.shipping, currency))}
			{/if}
			{#if order.amounts.tax !== 0}
				{@render field('Tax', formatMoney(order.amounts.tax, currency))}
			{/if}
			{@render field('Discount code', order.amounts.discountCodes.join(', '))}
			{@render field('Total', formatMoney(order.amounts.total, currency))}
		</dl>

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
	{/if}
{/if}

{#if shipping}
	<ShipmentDialog orders={shipping} onclose={() => {
		shipping = null;
	}} />
{/if}

<style>
	/* Back stays on the left, the rest of the buttons go right */
	.bar {
		justify-content: space-between;
	}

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

	/* Labels in a column of their own, each value on as many lines as it has, as on a parcel */
	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.25rem 2ch;
		margin: 0;
	}

	dt {
		font-weight: 700;
		text-transform: var(--case);
	}

	dd {
		margin: 0;
		white-space: pre-line;
	}

	/* One line each: the markup's own line breaks would otherwise show as blank lines */
	.contact {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		white-space: normal;
	}

	/* The totals sit just under the table */
	:global(table) + dl {
		margin-top: 0.5rem;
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
