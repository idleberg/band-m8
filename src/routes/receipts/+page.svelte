<script lang="ts">
	import { convertFileSrc } from '@tauri-apps/api/core';
	import Receipt from '#lib/components/Receipt.svelte';
	import { db } from '#lib/db';
	import { errors } from '#lib/errors.svelte';
	import { loadOrder, type Order } from '#lib/orders';
	import { print } from '#lib/print';
	import { senderPicker } from '#lib/sender.svelte';
	import { syncing } from '#lib/syncing.svelte';
	import { page } from '$app/state';

	/** The orders to print, in the order of their receipts. */
	const paymentIds = $derived((page.url.searchParams.get('ids') ?? '').split(',').map(Number));

	/** Undefined while they load, null for one Bandcamp no longer returns. */
	let orders = $state<(Order | null)[]>();

	$effect(() => {
		const ids = paymentIds;

		// biome-ignore lint/suspicious/noUnusedExpressions: read so the orders reload after each sync
		syncing.version;

		Promise.all(ids.map((id) => loadOrder(db, id)))
			.then((loaded) => {
				if (ids === paymentIds) {
					orders = loaded;
				}
			})
			.catch(errors.report);
	});

	// ponytail: one sender for all receipts, picked by the first band, as for stickers. Per-band senders if mixed-band
	// batches matter.
	const from = senderPicker(() => orders?.[0]?.items[0]?.band_id);
</script>

<div class="buttons bar">
	<button type="button" onclick={() => history.back()}>Back</button>
	<div class="buttons">
		{#if from.sender}
			<select aria-label="From/Return to" value={from.sender.id} onchange={(event) => from.pick(Number(event.currentTarget.value))}>
				{#each from.addresses as address (address.id)}
					<option value={address.id}>{address.label}</option>
				{/each}
			</select>
		{:else}
			<a href="/settings">Add a seller address</a>
		{/if}
		<button type="button" class="primary" disabled={!orders?.length || orders.includes(null)} onclick={() => print().catch(errors.report)}>Print</button>
	</div>
</div>

{#if orders?.includes(null)}
	<h1>Order not found</h1>
	<p>An order is no longer on Bandcamp.</p>
{:else if orders}
	{#each orders as order (order?.items[0]?.payment_id)}
		{#if order}
			<Receipt {order} sender={from.sender} logo={from.sender?.logo ? convertFileSrc(from.sender.logo) : undefined} />
		{/if}
	{/each}
{/if}

<style>
	/* Back stays on the left, the rest of the buttons go right */
	.bar {
		justify-content: space-between;
	}
</style>
