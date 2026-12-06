<script lang="ts">
	import { onMount } from 'svelte';
	import { db } from '#lib/db';
	import { saveExport } from '#lib/exports';
	import {
		csvBytes,
		type Encoding,
		type Filters,
		orderExport,
		orderExportCsv,
		type Separator,
	} from '#lib/orders';
	import { toast } from '#lib/toast.svelte';

	/** Whether the host writes numbers with a decimal comma, as spreadsheets that then split CSV on `;` do. */
	// ponytail: the webview's locale, as format.ts uses; a custom decimal mark in the host's region settings isn't seen
	const decimalComma =
		new Intl.NumberFormat().formatToParts(0.5).find((part) => part.type === 'decimal')?.value === ',';

	let { onclose }: { onclose: () => void } = $props();

	const id = $props.id();

	/** The opener has focus as the dialog mounts, since the palette closes before it runs a command. */
	const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

	let dialog: HTMLDialogElement;

	/** All, every time, since the dialog mounts afresh for each opening. */
	let type = $state<Filters['type']>();

	/** Stored as `order-export-format`, `order-export-separator` and `order-export-encoding` once picked. The separator
	 * defaults to `;` where the decimal mark is a comma, as Excel and Numbers do. */
	let format = $state<'json' | 'csv'>(localStorage.getItem('order-export-format') === 'csv' ? 'csv' : 'json');
	let separator = $state<Separator>(
		([',', ';'] as const).find((value) => value === localStorage.getItem('order-export-separator')) ??
			(decimalComma ? ';' : ','),
	);
	let encoding = $state<Encoding>(localStorage.getItem('order-export-encoding') === 'western' ? 'western' : 'unicode');

	let busy = $state(false);
	let failure = $state('');

	onMount(() => dialog.showModal());

	/** A failure shows here, and the dialog stays open so it can be tried again, as it does when saving is cancelled. */
	async function submit(event: SubmitEvent) {
		event.preventDefault();
		failure = '';
		busy = true;

		try {
			const file = await orderExport(db, type);
			const count = file.order_items.length;

			const bytes =
				format === 'csv'
					? csvBytes(orderExportCsv(file.order_items, separator), encoding)
					: new TextEncoder().encode(JSON.stringify(file, null, '\t'));

			const name = await saveExport('orders', format, bytes);

			// Cancelling the save dialog leaves this one open
			if (name) {
				toast.show(`Exported ${count} order item${count === 1 ? '' : 's'} to ${name}`);
				dialog.close();
			}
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
			<select id="{id}-type" bind:value={type} aria-describedby="{id}-type-hint">
				<option value={undefined}>All</option>
				<option value="physical">Physical</option>
				<option value="digital">Digital</option>
			</select>
			<span id="{id}-type-hint" class="hint">the Orders table's filters don't apply</span>
			<label for="{id}-format">Format</label>
			<select
				id="{id}-format"
				bind:value={format}
				aria-describedby="{id}-format-hint"
				onchange={(event) => localStorage.setItem('order-export-format', event.currentTarget.value)}
			>
				<option value="json">JSON</option>
				<option value="csv">CSV</option>
			</select>
			<span id="{id}-format-hint" class="hint">
				{format === 'csv' ? 'for spreadsheets, a row per order item' : 'for other tools, with a JSON Schema'}
			</span>
			{#if format === 'csv'}
				<label for="{id}-separator">Separator</label>
				<select
					id="{id}-separator"
					bind:value={separator}
					aria-describedby="{id}-separator-hint"
					onchange={(event) => localStorage.setItem('order-export-separator', event.currentTarget.value)}
				>
					<option value=",">Comma</option>
					<option value=";">Semicolon</option>
				</select>
				<span id="{id}-separator-hint" class="hint">
					{separator === ';' ? 'amounts with a decimal comma, as in much of Europe' : 'amounts with a decimal point'}
				</span>
				<label for="{id}-encoding">Encoding</label>
				<select
					id="{id}-encoding"
					bind:value={encoding}
					aria-describedby="{id}-encoding-hint"
					onchange={(event) => localStorage.setItem('order-export-encoding', event.currentTarget.value)}
				>
					<option value="unicode">Unicode</option>
					<option value="western">Western (Windows-1252)</option>
				</select>
				<span id="{id}-encoding-hint" class="hint">
					{encoding === 'western'
						? 'for older Excel and accounting tools'
						: 'for current spreadsheets, every character kept'}
				</span>
			{/if}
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
	/* As wide as its longest hint, up to where a hint wraps once */
	dialog {
		max-width: 60ch;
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

	/* Under its select, like the notes in Settings, and closer to it than to the next field */
	.hint {
		grid-column: 2;
		margin: -0.25rem 0 0.25rem;
		color: var(--muted);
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
