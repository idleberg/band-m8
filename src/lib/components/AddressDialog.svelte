<script lang="ts">
	import { onMount } from 'svelte';
	import { makeDefaultAddress, type SellerAddress, saveSellerAddress, sellerAddresses } from '#lib/appOwned';
	import { db } from '#lib/db';

	/** The address to edit, or none to add one. `onclose` tells whether it was saved. */
	let { address, name, onclose }: { address?: SellerAddress; name: string; onclose: (saved: boolean) => void } = $props();

	const id = $props.id();

	/** The opener has focus as the dialog mounts, so it gets focus back on close. */
	const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

	let dialog: HTMLDialogElement;

	// The dialog mounts afresh for each opening, so the props don't change under it
	// svelte-ignore state_referenced_locally
	let fields = $state({ label: address?.label ?? '', name: address?.name ?? name, address: address?.address ?? '', footer: address?.footer ?? '' });
	// svelte-ignore state_referenced_locally
	let isDefault = $state(address?.is_default ?? false);
	let busy = $state(false);
	let failure = $state('');
	let saved = false;

	onMount(() => dialog.showModal());

	/** Refusals show here and the form stays filled, so the label can be fixed. */
	async function submit(event: SubmitEvent) {
		event.preventDefault();
		failure = '';
		busy = true;

		try {
			await saveSellerAddress(db, { ...fields, id: address?.id });

			if (isDefault && !address?.is_default) {
				// A new address has no ID yet: it's the one with the label, which is unique
				const label = fields.label.trim();
				const target = address ?? (await sellerAddresses(db)).find((row) => row.label === label);

				if (target) {
					await makeDefaultAddress(db, target.id);
				}
			}
		} catch (e) {
			failure = e instanceof Error ? e.message : String(e);

			return;
		} finally {
			busy = false;
		}

		saved = true;
		dialog.close();
	}
</script>

<!-- A modal: focus stays inside, Esc closes it, and the page behind is inert -->
<dialog
	bind:this={dialog}
	aria-labelledby="{id}-title"
	onclose={() => {
		opener?.focus();
		onclose(saved);
	}}
>
	<form onsubmit={submit}>
		<header class="dialog-header">
			<h2 id="{id}-title">{address ? 'Edit address' : 'Add address'}</h2>
			<button type="button" class="plain dialog-close" aria-label="Close" onclick={() => dialog.close()}>[×]</button>
		</header>
		<div class="fields">
			<label for="{id}-label">Label</label>
			<div>
				<input id="{id}-label" autocomplete="off" required bind:value={fields.label} />
				<span class="muted">not printed</span>
			</div>
			<label for="{id}-name">Name</label>
			<div>
				<input id="{id}-name" autocomplete="off" bind:value={fields.name} />
				<span class="muted">the band's name when empty</span>
			</div>
			<label for="{id}-address">Address</label>
			<textarea id="{id}-address" rows="4" bind:value={fields.address}></textarea>
			<label for="{id}-footer">Footer</label>
			<div>
				<textarea id="{id}-footer" rows="2" bind:value={fields.footer}></textarea>
				<span class="muted">a tax note, a thank-you or terms</span>
			</div>
			<!-- Keeps the checkbox in the field column -->
			<span></span>
			<label><input type="checkbox" disabled={address?.is_default} bind:checked={isDefault} /> Default</label>
		</div>
		{#if failure}
			<p class="failure" role="alert">{failure}</p>
		{/if}
		<footer>
			<div class="buttons">
				<button type="button" onclick={() => dialog.close()}>Cancel</button>
				<button type="submit" class="primary" disabled={busy}>Save</button>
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
		grid-template-columns: 10ch 1fr;
		gap: 0.5rem 2ch;
		align-items: baseline;
		padding: 1rem 1ch calc(1rem + 1px);
	}

	label {
		text-transform: var(--case);
	}

	input:not([type="checkbox"]),
	textarea {
		display: block;
		width: 40ch;
		max-width: 100%;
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
		padding: 0.5rem 1ch;
	}

	.muted {
		color: var(--muted);
	}
</style>
