<script lang="ts">
	import type { SellerAddress } from '#lib/appOwned';
	import Printout from '#lib/components/Printout.svelte';
	import { formatDate, formatNumber } from '#lib/format';
	import { type Order, shippingAddress, splitItemName } from '#lib/orders';

	/** One order, so batch printing can render a slip per order, from the seller address picked for it, if any. */
	let { order, sender }: { order: Order; sender?: SellerAddress } = $props();

	const physical = $derived(order.items.filter((row) => !row.digital));

	/** Only a physical order item has the address and the note. */
	const first = $derived(physical[0]);
</script>

<!-- What goes in the parcel, without prices or digital sales -->
{#if first}
	<Printout title="Packing slip" band={first.band} {sender}>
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
	</Printout>
{/if}

<style>
	h2 {
		margin: 1.5rem 0 0.25rem;
		font-size: inherit;
	}

	.note {
		margin: 0;
		white-space: pre-line;
	}
</style>
