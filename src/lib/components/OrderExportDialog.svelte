<script lang="ts">
	import { onMount } from 'svelte';
	import { db } from '#lib/db';
	import { saveExport } from '#lib/exports';
	import { type Filters, orderExport } from '#lib/orders';
	import { toast } from '#lib/toast.svelte';

	let { onclose }: { onclose: () => void } = $props();

	const id = $props.id();

	/** The opener has focus as the dialog mounts, since the palette closes before it runs a command. */
	const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

	let dialog: HTMLDialogElement;

	/** All, every time, since the dialog mounts afresh for each opening. */
	let type = $state<Filters['type']>();
	let busy = $state(false);
	let failure = $state('');

	onMount(() => dialog.showModal());

	/** A failure shows here, and the dialog stays open so it can be tried again. */
	async function submit(event: SubmitEvent) {
		event.preventDefault();
		failure = '';
		busy = true;

		try {
			const file = await orderExport(db, type);
			const count = file.order_items.length;

			await saveExport('orders', 'json', new TextEncoder().encode(JSON.stringify(file, null, '\t')));
			toast.show(`Exported ${count} order item${count === 1 ? '' : 's'} to Downloads`);
			dialog.close();
		} catch (e) {
			failure = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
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
			<h2 id="{id}-title">Export orders</h2>
			<button type="button" class="plain dialog-close" aria-label="Close" onclick={() => dialog.close()}>[×]</button>
		</header>
		<div class="fields">
			<label for="{id}-type">Order items</label>
			<select id="{id}-type" bind:value={type}>
				<option value={undefined}>All</option>
				<option value="physical">Physical</option>
				<option value="digital">Digital</option>
			</select>
			<label for="{id}-format">Format</label>
			<select id="{id}-format">
				<option>JSON</option>
			</select>
		</div>
		{#if failure}
			<p class="failure" role="alert">{failure}</p>
		{/if}
		<footer>
			<div class="buttons">
				<button type="button" onclick={() => dialog.close()}>Cancel</button>
				<button type="submit" class="primary" disabled={busy}>Export</button>
			</div>
		</footer>
	</form>
</dialog>

<style>
	dialog {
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

	label {
		text-transform: var(--case);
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
		padding: 0.5rem 1ch;
	}
</style>
