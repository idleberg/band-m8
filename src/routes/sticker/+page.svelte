<script lang="ts">
	import { convertFileSrc } from '@tauri-apps/api/core';
	import StickerSheet from '#lib/components/StickerSheet.svelte';
	import { db } from '#lib/db';
	import { errors } from '#lib/errors.svelte';
	import { loadOrder, type Order, shippingAddress } from '#lib/orders';
	import { print } from '#lib/print';
	import { senderPicker } from '#lib/sender.svelte';
	import { templates } from '#lib/stickers';
	import { syncing } from '#lib/syncing.svelte';
	import { page } from '$app/state';

	/** Stored as `sticker-template`: the sheet last picked. An unknown stored value counts as the first. */
	const storageKey = 'sticker-template';

	const paymentId = $derived(Number(page.url.searchParams.get('id')));

	/** Undefined while it loads, null once Bandcamp no longer returns it. */
	let order = $state<Order | null>();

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

	/** Only a physical order item has an address. */
	const physical = $derived(order?.items.find((row) => !row.digital));

	const from = senderPicker(() => physical?.band_id);

	let templateId = $state(templates.find((t) => t.id === localStorage.getItem(storageKey))?.id);

	const template = $derived(templates.find((t) => t.id === templateId) ?? templates[0]);
</script>

<div class="buttons bar">
	<button type="button" onclick={() => history.back()}>Back</button>
	<div class="buttons">
		<select
			aria-label="Sticker template"
			value={template?.id}
			onchange={(event) => {
				templateId = event.currentTarget.value;
				localStorage.setItem(storageKey, templateId);
			}}
		>
			{#each templates as { id, name } (id)}
				<option value={id}>{name}</option>
			{/each}
		</select>
		{#if from.sender}
			<select aria-label="From/Return to" value={from.sender.id} onchange={(event) => from.pick(Number(event.currentTarget.value))}>
				{#each from.addresses as address (address.id)}
					<option value={address.id}>{address.label}</option>
				{/each}
			</select>
		{:else}
			<a href="/settings">Add a seller address</a>
		{/if}
		<button type="button" class="primary" disabled={!(physical && template)} onclick={() => print().catch(errors.report)}>Print</button>
	</div>
</div>

{#if order === null}
	<h1>Order not found</h1>
	<p>Order {paymentId} is no longer on Bandcamp.</p>
{:else if physical && template}
	<StickerSheet
		{template}
		address={shippingAddress(physical)}
		band={physical.band}
		sender={from.sender}
		logo={from.sender?.logo ? convertFileSrc(from.sender.logo) : undefined}
	/>
{:else if order}
	<p>This order has nothing to ship.</p>
{/if}

<style>
	/* Back stays on the left, the rest of the buttons go right */
	.bar {
		justify-content: space-between;
	}
</style>
