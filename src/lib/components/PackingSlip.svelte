<script lang="ts">
	import type { SellerAddress } from '#lib/appOwned';
	import { formatDate, formatNumber } from '#lib/format';
	import { type Order, shippingAddress, splitItemName } from '#lib/orders';

	/** One order, so batch printing can render a slip per order, from the seller address picked for it, if any. */
	let { order, sender }: { order: Order; sender?: SellerAddress } = $props();

	const physical = $derived(order.items.filter((row) => !row.digital));

	/** Only a physical order item has the address and the note. */
	const first = $derived(physical[0]);
</script>

<!-- Print only: what goes in the parcel, without prices or digital sales -->
{#if first}
	<article class="packing-slip" aria-label="Packing slip">
		<!-- The band's name stands in for an empty one -->
		<address class="sender"><strong>{sender?.name || first.band}</strong>{#if sender?.address}<br />{sender.address}{/if}</address>
		<h1>Packing slip</h1>
		<dl>
			<dt>Ship to</dt>
			<dd>{shippingAddress(first)}</dd>
			<dt>Ordered</dt>
			<dd>{formatDate(first.order_date)}</dd>
			<dt>Reference</dt>
			<dd>{first.payment_id}</dd>
		</dl>
		<table>
			<thead>
				<tr>
					<th>Item</th>
					<th>SKU</th>
					<th class="numeric">Qty</th>
				</tr>
			</thead>
			<tbody>
				{#each physical as row (row.sale_item_id)}
					{@const name = splitItemName(row.item_name, row.artist)}
					<tr>
						<td>
							{name.title}{#if row.option} ({row.option}){/if}
							{#if name.artist}
								<br />{name.artist}
							{/if}
						</td>
						<td>{row.sku}</td>
						<td class="numeric">{formatNumber(row.quantity)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		{#if first.buyer_note}
			<h2>Buyer note</h2>
			<p class="note">{first.buyer_note}</p>
		{/if}
	</article>
{/if}

<style>
	.packing-slip {
		display: none;
	}

	/* Nothing but the slip: every element that neither holds it nor sits in it goes, and the app's window layout lets
	   the page flow onto paper. Light, so dark appearance doesn't print pale ink. */
	@media print {
		@page {
			margin: 15mm;
		}

		/* biome-ignore-start lint/complexity/noImportantStyles: outranks [data-theme] and the layout's scoped rules */
		:global(:root) {
			color-scheme: light !important;
		}

		:global(body *:not(:has(.packing-slip), .packing-slip, .packing-slip *)) {
			display: none !important;
		}

		:global(body) {
			display: block !important;
			height: auto !important;
			background: none !important;
		}

		:global(main) {
			overflow: visible !important;
			padding: 0 !important;
		}
		/* biome-ignore-end lint/complexity/noImportantStyles: outranks [data-theme] and the layout's scoped rules */

		.packing-slip {
			display: block;
			color: black;
			font-size: 11pt;
		}
	}

	/* The address on as many lines as it has */
	.sender {
		margin: 0;
		font-style: normal;
		white-space: pre-line;
	}

	h1 {
		margin: 1rem 0;
		font-size: 1.5em;
	}

	h2 {
		margin: 1.5rem 0 0.25rem;
		font-size: inherit;
	}

	/* Labels in a column of their own, the address on as many lines as it has, as on a parcel */
	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.25rem 2ch;
		margin: 0 0 1.5rem;
	}

	dt {
		font-weight: 700;
	}

	dd {
		margin: 0;
		white-space: pre-line;
	}

	table {
		width: 100%;
		border-collapse: collapse;
	}

	/* A long order breaks between order items, never through one */
	tr {
		break-inside: avoid;
	}

	th,
	td {
		padding: 0.25rem 1ch 0.25rem 0;
		border-bottom: 1px solid;
		text-align: left;
		vertical-align: top;
	}

	.numeric {
		padding-right: 0;
		text-align: right;
	}

	.note {
		margin: 0;
		white-space: pre-line;
	}
</style>
