<script module lang="ts">
	import type { ShipmentDraft } from '#lib/orders';

	/** One order to ship, named for the seller, such as by its buyer. */
	export type ShippingOrder = Pick<ShipmentDraft, 'paymentId' | 'saleItemIds'> & { name: string };
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { confirm } from '#lib/confirm.svelte';
	import { db } from '#lib/db';
	import { today } from '#lib/format';
	import { network } from '#lib/network.svelte';
	import { markShipped } from '#lib/orders';
	import { session } from '#lib/session';
	import { syncing } from '#lib/syncing.svelte';
	import { toast } from '#lib/toast.svelte';

	/** `onclose` tells whether the orders were marked shipped. */
	let { orders, onclose }: { orders: ShippingOrder[]; onclose: (shipped: boolean) => void } = $props();

	const id = $props.id();

	const latest = today();

	/** The opener has focus as the dialog mounts: a flyout entry focuses its trigger, and the bulk button itself. */
	const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

	let dialog: HTMLDialogElement;
	let carrier = $state('');
	let shipDate = $state(latest);
	let notify = $state(true);
	let busy = $state(false);
	let failure = $state('');
	let shipped = false;

	/** Each order's own tracking, in the same order. The dialog mounts afresh for each opening, so `orders` doesn't
	 * change under it. */
	// svelte-ignore state_referenced_locally
	const tracking = $state(orders.map(() => ({ code: '', url: '' })));

	/** Why it can't be sent now, if it can't. */
	const blocked = $derived.by(() => {
		if (!network.online) {
			return 'Offline: shipping needs a connection';
		}

		if (!session.connected) {
			return 'Not connected to Bandcamp';
		}

		return syncing.running ? 'Waiting for the sync to finish' : '';
	});

	onMount(() => dialog.showModal());

	/** Asks first, since Bandcamp's web UI can't undo it. Then Bandcamp: its failure shows here, and the form stays filled
	 * so it can be fixed. */
	async function submit(event: SubmitEvent) {
		event.preventDefault();

		const many = orders.length > 1;
		const confirmed = await confirm({
			title: 'Mark shipped',
			message: `Mark ${many ? `${orders.length} orders` : 'this order'} as shipped on Bandcamp?${notify ? ' The buyer is notified.' : ''} This can't be undone.`,
			action: 'Mark shipped',
		});

		if (!confirmed) {
			return;
		}

		failure = '';
		busy = true;

		try {
			await markShipped(
				db,
				session.call,
				orders.map((order, i) => ({
					paymentId: order.paymentId,
					saleItemIds: order.saleItemIds,
					trackingCode: tracking[i]?.code,
					trackingUrl: tracking[i]?.url,
				})),
				{ carrier, shipDate, notify },
			);
		} catch (e) {
			failure = e instanceof Error ? e.message : String(e);

			return;
		} finally {
			busy = false;
		}

		shipped = true;
		syncing.version += 1;
		toast.show(orders.length === 1 ? 'Marked shipped' : `${orders.length} orders marked shipped`);
		dialog.close();
	}
</script>

<!-- A modal: focus stays inside, Esc closes it, and the page behind is inert -->
<dialog
	bind:this={dialog}
	aria-labelledby="{id}-title"
	onclose={() => {
		opener?.focus();
		onclose(shipped);
	}}
>
	<form onsubmit={submit}>
		<header class="dialog-header">
			<h2 id="{id}-title">Mark shipped</h2>
			<button type="button" class="plain dialog-close" aria-label="Close" onclick={() => dialog.close()}>[×]</button>
		</header>
		<div class="fields">
			<label for="{id}-carrier">Carrier</label>
			<input id="{id}-carrier" spellcheck="false" bind:value={carrier} />
			<label for="{id}-date">Ship date</label>
			<input id="{id}-date" type="date" max={latest} required bind:value={shipDate} />
			<!-- Keeps the checkbox in the field column -->
			<span></span>
			<label><input type="checkbox" bind:checked={notify} /> Notify the buyer</label>

			{#each orders as order, i (order.paymentId)}
				<fieldset>
					<legend>{order.name}</legend>
					<label for="{id}-code-{i}">Tracking code</label>
					<input id="{id}-code-{i}" spellcheck="false" bind:value={tracking[i].code} />
					<label for="{id}-url-{i}">Tracking URL</label>
					<input id="{id}-url-{i}" type="url" spellcheck="false" placeholder="https://" bind:value={tracking[i].url} />
				</fieldset>
			{/each}
		</div>
		{#if failure}
			<p class="failure" role="alert">{failure}</p>
		{/if}
		<footer>
			{#if blocked}
				<span class="muted">{blocked}</span>
			{:else if busy}
				<span class="muted">sending to Bandcamp…</span>
			{/if}
			<div class="buttons">
				<button type="button" onclick={() => dialog.close()}>Cancel</button>
				<button type="submit" class="primary" disabled={busy || blocked !== ''}>Mark shipped</button>
			</div>
		</footer>
	</form>
</dialog>

<style>
	dialog {
		max-height: calc(100vh - 4rem);
		border: 1px solid currentColor;
		padding: 0;
		background: var(--paper);
		color: var(--ink);
	}

	/* A line between the parts */
	header,
	.fields {
		background: linear-gradient(currentColor, currentColor) left bottom / 100% 1px no-repeat;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 2ch;
		/* One more pixel below, since the line sits inside the padding */
		padding: 0.25rem 1ch calc(0.25rem + 1px);
	}

	h2 {
		margin: 0;
		font-size: inherit;
		text-transform: var(--case);
	}

	/* One label column for the shared fields and every order's, so they line up */
	.fields,
	fieldset {
		display: grid;
		grid-template-columns: 14ch 1fr;
		gap: 0.5rem 2ch;
		align-items: baseline;
	}

	.fields {
		padding: 1rem 1ch calc(1rem + 1px);
	}

	fieldset {
		grid-column: 1 / -1;
		margin: 0.5rem 0 0;
		border: none;
		padding: 0;
	}

	/* A rendered legend isn't a grid item: it sits above the grid */
	legend {
		margin-bottom: 0.5rem;
		padding: 0;
		font-weight: 700;
	}

	label {
		text-transform: var(--case);
	}

	input:not([type="checkbox"]) {
		min-width: 32ch;
		border: none;
		border-bottom: 1px solid currentColor;
		padding: 0;
		background: none;
	}

	/* Like the error banner: white on red */
	.failure {
		margin: 0;
		padding: 0.5rem 1ch;
		background: var(--accent);
		color: white;
	}

	footer {
		display: flex;
		justify-content: flex-end;
		align-items: baseline;
		gap: 2ch;
		padding: 0.5rem 1ch;
	}

	.muted {
		color: var(--muted);
	}
</style>
