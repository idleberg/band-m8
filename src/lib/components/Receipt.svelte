<script lang="ts">
	import type { SellerAddress } from '#lib/appOwned';
	import Printout from '#lib/components/Printout.svelte';
	import { formatDate, formatMoney, formatNumber } from '#lib/format';
	import { type Order, shippingAddress, splitItemName } from '#lib/orders';

	/** One order, digital sales included, from the seller address picked for it, if any, with the URL of its logo. Without
	 * `senderAddress`, who it's from is left out, all but the logo; without `footer` or `finePrint`, the seller address's
	 * footer or fine print. */
	let {
		order,
		sender,
		logo,
		senderAddress = true,
		footer = true,
		finePrint = true,
	}: {
		order: Order;
		sender?: SellerAddress;
		logo?: string;
		senderAddress?: boolean;
		footer?: boolean;
		finePrint?: boolean;
	} = $props();

	/** Only a physical order item has an address. */
	const physical = $derived(order.items.find((row) => !row.digital));

	/** Every order item has the order's own fields. */
	const first = $derived(physical ?? order.items[0]);
</script>

<!-- What the buyer paid for: receipt-style, without an invoice number, since it can't be a valid invoice everywhere -->
{#if first}
	{@const currency = first.currency}
	<Printout title="Receipt" band={first.band} {sender} {logo} from={senderAddress}>
		<dl>
			<dt>Buyer</dt>
			<dd>{first.buyer_name}</dd>
			{#if physical}
				<dt>Ship to</dt>
				<dd>{shippingAddress(physical)}</dd>
			{/if}
			<dt>Ordered</dt>
			<dd>{formatDate(first.order_date)}</dd>
			<dt>Reference</dt>
			<dd>{first.payment_id}</dd>
		</dl>
		<table>
			<thead>
				<tr>
					<th title="Merch item">Item</th>
					<th class="numeric" title="Quantity ordered">Qty</th>
					<th class="numeric" title="Price per item">Price</th>
				</tr>
			</thead>
			<tbody>
				{#each order.items as row (row.sale_item_id)}
					{@const name = splitItemName(row.item_name, row.artist)}
					<tr>
						<td>
							{name.title}{#if row.option} ({row.option}){/if}
							{#if name.artist}
								<br />{name.artist}
							{/if}
						</td>
						<td class="numeric">{formatNumber(row.quantity)}</td>
						<td class="numeric">{formatMoney(row.sub_total, currency)}</td>
					</tr>
				{/each}
			</tbody>
			<!-- The same amounts as the order page shows -->
			<tfoot>
				<tr>
					<th class="numeric" colspan="2">Subtotal</th>
					<td class="numeric">{formatMoney(order.amounts.subtotal, currency)}</td>
				</tr>
				{#if physical}
					<tr>
						<th class="numeric" colspan="2">Shipping</th>
						<td class="numeric">{formatMoney(order.amounts.shipping, currency)}</td>
					</tr>
				{/if}
				{#if order.amounts.tax !== 0}
					<tr>
						<th class="numeric" colspan="2">Tax</th>
						<td class="numeric">{formatMoney(order.amounts.tax, currency)}</td>
					</tr>
				{/if}
				{#if order.amounts.discountCodes.length > 0}
					<tr>
						<th class="numeric" colspan="2">Discount code</th>
						<td class="numeric">{order.amounts.discountCodes.join(', ')}</td>
					</tr>
				{/if}
				<tr>
					<th class="numeric" colspan="2">Total</th>
					<td class="numeric"><strong>{formatMoney(order.amounts.total, currency)}</strong></td>
				</tr>
			</tfoot>
		</table>
		{#if footer && sender?.footer}
			<p class="footer">{sender.footer}</p>
		{/if}
		{#if finePrint && sender?.fine_print}
			<p class="fine-print">{sender.fine_print}</p>
		{/if}
	</Printout>
{/if}

<style>
	.footer {
		margin: 1.5rem 0 0;
		white-space: pre-line;
	}

	.fine-print {
		margin: 1.5rem 0 0;
		font-size: 8pt;
		white-space: pre-line;
	}
</style>
