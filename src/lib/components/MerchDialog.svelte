<script lang="ts">
	import { onMount } from 'svelte';
	import { db } from '#lib/db';
	import { formatNumber } from '#lib/format';
	import { editSku, editStock, type MerchRow } from '#lib/merch';
	import { network } from '#lib/network.svelte';
	import { session } from '#lib/session';
	import { syncing } from '#lib/syncing.svelte';
	import { toast } from '#lib/toast.svelte';

	/** Edits one row's stock or SKU. */
	let { row, field, onclose }: { row: MerchRow; field: 'stock' | 'sku'; onclose: () => void } =
		$props();

	const id = $props.id();

	/** The opener has focus as the dialog mounts: a flyout entry focuses its trigger. */
	const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

	/** The numbers the edit starts from, replaced by Bandcamp's fresh ones when they changed meanwhile. The dialog
	 * mounts afresh for each opening, so `row` doesn't change under it. */
	// svelte-ignore state_referenced_locally
	let base = $state(row);

	/** Blank for unlimited stock, which the input requires to be set. */
	// svelte-ignore state_referenced_locally
	let stock = $state<number | null>(row.available);

	// svelte-ignore state_referenced_locally
	let sku = $state(row.sku ?? '');

	let dialog: HTMLDialogElement;
	let busy = $state(false);
	let failure = $state('');

	/** Set when Bandcamp's numbers changed since the row was shown, which makes the next submit a retry. */
	let changed = $state(false);

	const name = $derived(
		[base.title, base.option && `(${base.option})`, `from ${base.origin}`].filter(Boolean).join(' '),
	);

	const available = (count: number | null) =>
		count === null ? 'unlimited' : `${formatNumber(count)} available`;

	/** Why it can't be sent now, if it can't. */
	const blocked = $derived.by(() => {
		if (!network.online) {
			return 'Offline: editing needs a connection';
		}

		if (!session.connected) {
			return 'Not connected to Bandcamp';
		}

		return syncing.running ? 'Waiting for the sync to finish' : '';
	});

	onMount(() => dialog.showModal());

	/** Bandcamp first: its failure shows here, and the form stays filled so it can be retried. */
	async function submit(event: SubmitEvent) {
		event.preventDefault();
		failure = '';
		busy = true;

		try {
			if (field === 'sku') {
				await editSku(db, session.call, base, sku);
			} else {
				const fresh = await editStock(db, session.call, base, stock ?? 0);

				if (fresh) {
					base = fresh;
					changed = true;

					return;
				}
			}
		} catch (e) {
			failure = e instanceof Error ? e.message : String(e);

			return;
		} finally {
			busy = false;

			// Editing stock re-synced the band's merch, whatever came of it
			syncing.version += 1;
		}

		toast.show(field === 'stock' ? 'Stock updated' : 'SKU updated');
		dialog.close();
	}
</script>

<!-- A modal: focus stays inside, Esc closes it, and the page behind is inert -->
<dialog
	bind:this={dialog}
	aria-labelledby="{id}-title"
	onclose={() => {
		opener?.focus();
		onclose();
	}}
>
	<form onsubmit={submit}>
		<header class="dialog-header">
			<h2 id="{id}-title">Edit {field === 'stock' ? 'stock' : 'SKU'}</h2>
			<button type="button" class="plain dialog-close" aria-label="Close" onclick={() => dialog.close()}>[×]</button>
		</header>
		<div class="fields">
			<p class="name">{name}</p>
			{#if field === 'stock'}
				<p class="muted">{available(base.available)}, {formatNumber(base.sold)} sold</p>
				<label for="{id}-value">Available</label>
				<input id="{id}-value" type="number" min="0" step="1" required bind:value={stock} />
			{:else}
				<label for="{id}-value">SKU</label>
				<input id="{id}-value" spellcheck="false" bind:value={sku} />
			{/if}
		</div>
		{#if failure}
			<p class="failure" role="alert">{failure}</p>
		{:else if changed}
			<p class="failure" role="alert">
				The numbers changed on Bandcamp meanwhile: now {available(base.available)}, {formatNumber(base.sold)} sold.
				Retry to set the stock anyway.
			</p>
		{/if}
		<footer>
			{#if blocked}
				<span class="muted">{blocked}</span>
			{:else if busy}
				<span class="muted">sending to Bandcamp…</span>
			{/if}
			<div class="buttons">
				<button type="button" onclick={() => dialog.close()}>Cancel</button>
				<button type="submit" class="primary" disabled={busy || blocked !== ''}>{changed || failure ? 'Retry' : 'Save'}</button>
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

	.fields {
		display: grid;
		grid-template-columns: 14ch 1fr;
		gap: 0.5rem 2ch;
		align-items: baseline;
		padding: 1rem 1ch calc(1rem + 1px);
	}

	.fields p {
		grid-column: 1 / -1;
		margin: 0;
	}

	.name {
		font-weight: 700;
	}

	label {
		text-transform: var(--case);
	}

	input {
		min-width: 32ch;
		border: none;
		border-bottom: 1px solid currentColor;
		padding: 0;
		background: none;
	}

	/* Like the error banner: white on red */
	.failure {
		max-width: 60ch;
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
