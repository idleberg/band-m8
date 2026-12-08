<script lang="ts">
	import { convertFileSrc } from '@tauri-apps/api/core';
	import Icon from '#lib/components/Icon.svelte';
	import PageBar, { printoutCrumbs } from '#lib/components/PageBar.svelte';
	import StickerSheet from '#lib/components/StickerSheet.svelte';
	import { db } from '#lib/db';
	import { errors } from '#lib/errors.svelte';
	import { loadOrder, type Order, shippingAddress } from '#lib/orders';
	import { print } from '#lib/print';
	import { senderPicker } from '#lib/sender.svelte';
	import { importedTemplates, importTemplate, type StickerTemplate, templates } from '#lib/stickers';
	import { syncing } from '#lib/syncing.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	/** Stored as `sticker-template`: the sheet last picked. An unknown stored value, or a deleted template's, counts as the
	 * first. */
	const storageKey = 'sticker-template';

	/** The orders to print, in the order of their stickers. */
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

	/** One sticker per order, of its first physical order item: only those have an address. */
	const physicals = $derived(
		(orders ?? []).flatMap((order) => order?.items.find((row) => !row.digital) ?? []),
	);

	// ponytail: one sender for all stickers, picked by the first band. Per-band senders if mixed-band sheets matter.
	const from = senderPicker(() => physicals[0]?.band_id);

	/** The templates imported in Settings. Undefined while they load, so a stored pick of an imported one isn't shown
	 * as the first meanwhile. */
	let imported = $state<StickerTemplate[]>();

	importedTemplates(db)
		.then((loaded) => {
			imported = loaded;
		})
		.catch(errors.report);

	/** The built-in templates, then the imported ones. */
	const available = $derived(imported && [...templates, ...imported]);

	/** The built-in templates as the picker lists them: narrowest sticker first. */
	// ponytail: one "DIN A4" group, since every built-in sheet is A4. Group by `page` once another size is built in.
	const builtIns = [...templates].sort((a, b) => a.sticker.width - b.sticker.width);

	let templateId = $state(localStorage.getItem(storageKey));

	const template = $derived(
		available && (available.find((t) => t.id === templateId) ?? templates[0]),
	);

	function pickTemplate(id: string) {
		templateId = id;
		localStorage.setItem(storageKey, id);
	}

	/** The picker's "Import template…" entry. Empty, so no template id, which can't be, takes it. */
	const importEntry = '';

	let templateFile: HTMLInputElement;

	/** Imports the picked template file, as Settings does, then picks it. */
	async function importStickerTemplate() {
		const [file] = templateFile.files ?? [];

		// Cleared, so picking the same file again, once fixed, still counts as a change
		templateFile.value = '';

		if (!file) {
			return;
		}

		errors.clear();

		try {
			const id = await importTemplate(db, await file.text());
			imported = await importedTemplates(db);
			pickTemplate(id);
		} catch (e) {
			errors.report(e);
		}
	}

	/** Stored as `sticker-return-address` and `sticker-logo`: whether the last print had them. Both default to on. */
	let returnAddress = $state(localStorage.getItem('sticker-return-address') !== 'false');
	let showLogo = $state(localStorage.getItem('sticker-logo') !== 'false');

	$effect(() => {
		localStorage.setItem('sticker-return-address', String(returnAddress));
		localStorage.setItem('sticker-logo', String(showLogo));
	});

	/** The slots to leave blank before the first sticker, as typed. */
	let typedStart = $state(0);

	/** The template's last slot, the latest `start` can be. */
	const lastSlot = $derived(template ? template.columns * template.rows - 1 : 0);

	/** `typedStart` kept within the template, so a smaller template picked after it never skips a whole sheet. */
	const start = $derived(Math.min(Math.max(Math.trunc(typedStart), 0), lastSlot));
</script>

<PageBar crumbs={printoutCrumbs('Sticker', paymentIds, orders)} />

<div class="with-sidebar">
	<div>
		{#if orders?.includes(null)}
			<h1>Order not found</h1>
			<p>An order is no longer on Bandcamp.</p>
		{:else if physicals.length > 0 && template}
			<StickerSheet
				{template}
				{start}
				{returnAddress}
				stickers={physicals.map((row) => ({ address: shippingAddress(row), band: row.band }))}
				sender={from.sender}
				logo={showLogo && from.sender?.logo ? convertFileSrc(from.sender.logo) : undefined}
			/>
		{:else if orders && available}
			<p>This order has nothing to ship.</p>
		{/if}
	</div>

	<!-- Print first, then what goes on the stickers -->
	<aside class="sidebar">
		<button type="button" class="large primary" disabled={!(physicals.length > 0 && template)} onclick={() => print().catch(errors.report)}><Icon name="printer" /> {paymentIds.length > 1 ? 'Print stickers' : 'Print sticker'}</button>
		<!-- The same orders' receipts -->
		<button type="button" class="large" onclick={() => goto(`/receipts${page.url.search}`)}><Icon name="printer" /> {paymentIds.length > 1 ? 'Print receipts' : 'Print receipt'}</button>
		<label>
			Template
			<select
				value={template?.id}
				onchange={(event) => {
					if (event.currentTarget.value === importEntry) {
						// Back to the template in use until the import picks the new one
						event.currentTarget.value = template?.id ?? '';
						templateFile.click();
					} else {
						pickTemplate(event.currentTarget.value);
					}
				}}
			>
				{#if imported}
					<option value={importEntry}>Import template…</option>
					<optgroup label="DIN A4">
						{#each builtIns as { id, name } (id)}
							<option value={id}>{name}</option>
						{/each}
					</optgroup>
					{#if imported.length > 0}
						<optgroup label="Imported">
							{#each imported as { id, name } (id)}
								<option value={id}>{name}</option>
							{/each}
						</optgroup>
					{/if}
				{/if}
			</select>
			<input type="file" accept=".json,application/json" hidden bind:this={templateFile} onchange={importStickerTemplate} />
		</label>
		<!-- Skips used slots, to reuse a partly used sheet -->
		<label>
			Offset
			<input type="number" min="0" max={lastSlot} step="1" bind:value={() => start, (value) => {
					typedStart = value ?? 0;
				}} />
		</label>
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
			<a href="/settings#seller-addresses">Add a seller address</a>
		{/if}
		<!-- biome-ignore lint/a11y/useAriaPropsForRole: a native checkbox exposes its checked state itself -->
		<label><input type="checkbox" role="switch" bind:checked={returnAddress} /> Return address</label>
		{#if from.sender?.logo}
			<!-- biome-ignore lint/a11y/useAriaPropsForRole: a native checkbox exposes its checked state itself -->
			<label><input type="checkbox" role="switch" bind:checked={showLogo} /> Logo</label>
		{/if}
	</aside>
</div>
