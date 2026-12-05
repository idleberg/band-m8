<script lang="ts">
	import { convertFileSrc } from '@tauri-apps/api/core';
	import Icon from '#lib/components/Icon.svelte';
	import PageBar, { printoutCrumbs } from '#lib/components/PageBar.svelte';
	import Receipt from '#lib/components/Receipt.svelte';
	import { db } from '#lib/db';
	import { errors } from '#lib/errors.svelte';
	import { loadOrder, type Order } from '#lib/orders';
	import { print } from '#lib/print';
	import { senderPicker } from '#lib/sender.svelte';
	import { syncing } from '#lib/syncing.svelte';
	import { goto } from '$app/navigation';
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

	/** Stored as `receipt-sender-address`, `receipt-logo`, `receipt-footer` and `receipt-fine-print`: whether the last
	 * print had them. All default to on. */
	let senderAddress = $state(localStorage.getItem('receipt-sender-address') !== 'false');
	let showLogo = $state(localStorage.getItem('receipt-logo') !== 'false');
	let footer = $state(localStorage.getItem('receipt-footer') !== 'false');
	let finePrint = $state(localStorage.getItem('receipt-fine-print') !== 'false');

	$effect(() => {
		localStorage.setItem('receipt-sender-address', String(senderAddress));
		localStorage.setItem('receipt-logo', String(showLogo));
		localStorage.setItem('receipt-footer', String(footer));
		localStorage.setItem('receipt-fine-print', String(finePrint));
	});
</script>

<PageBar crumbs={printoutCrumbs('Receipt', paymentIds, orders)} />

<div class="with-sidebar">
	<div>
		{#if orders?.includes(null)}
			<h1>Order not found</h1>
			<p>An order is no longer on Bandcamp.</p>
		{:else if orders}
			{#each orders as order (order?.items[0]?.payment_id)}
				{#if order}
					<Receipt
						{order}
						{senderAddress}
						{footer}
						{finePrint}
						sender={from.sender}
						logo={showLogo && from.sender?.logo ? convertFileSrc(from.sender.logo) : undefined}
					/>
				{/if}
			{/each}
		{/if}
	</div>

	<!-- Print first, then what goes on the receipts -->
	<aside class="sidebar">
		<button type="button" class="large primary" disabled={!orders?.length || orders.includes(null)} onclick={() => print().catch(errors.report)}><Icon name="printer" /> {paymentIds.length > 1 ? 'Print receipts' : 'Print receipt'}</button>
		<!-- The same orders' stickers, when one has something to post -->
		{#if orders?.some((order) => order?.items.some((row) => !row.digital))}
			<button type="button" class="large" onclick={() => goto(`/sticker${page.url.search}`)}><Icon name="printer" /> {paymentIds.length > 1 ? 'Print stickers' : 'Print sticker'}</button>
		{/if}
		{#if from.sender}
			<label>
				Address
				<select value={from.sender.id} onchange={(event) => from.pick(Number(event.currentTarget.value))}>
					{#each from.addresses as address (address.id)}
						<option value={address.id}>{address.label}</option>
					{/each}
				</select>
			</label>
		{:else}
			<a href="/settings">Add a seller address</a>
		{/if}
		<!-- biome-ignore lint/a11y/useAriaPropsForRole: a native checkbox exposes its checked state itself -->
		<label><input type="checkbox" role="switch" bind:checked={senderAddress} /> Sender address</label>
		{#if from.sender?.logo}
			<!-- biome-ignore lint/a11y/useAriaPropsForRole: a native checkbox exposes its checked state itself -->
			<label><input type="checkbox" role="switch" bind:checked={showLogo} /> Logo</label>
		{/if}
		{#if from.sender?.footer}
			<!-- biome-ignore lint/a11y/useAriaPropsForRole: a native checkbox exposes its checked state itself -->
			<label><input type="checkbox" role="switch" bind:checked={footer} /> Footer text</label>
		{/if}
		{#if from.sender?.fine_print}
			<!-- biome-ignore lint/a11y/useAriaPropsForRole: a native checkbox exposes its checked state itself -->
			<label><input type="checkbox" role="switch" bind:checked={finePrint} /> Fine print</label>
		{/if}
	</aside>
</div>
