<script lang="ts">
	import { invoke } from '@tauri-apps/api/core';
	import {
		deleteLearnedAbbreviation,
		deleteSellerAddress,
		deleteShipment,
		exportAppOwned,
		importAppOwned,
		orphans,
		type SellerAddress,
		sellerAddresses,
	} from '#lib/appOwned';
	import AddressDialog from '#lib/components/AddressDialog.svelte';
	import AppearanceToggle from '#lib/components/AppearanceToggle.svelte';
	import { confirm, confirmation } from '#lib/confirm.svelte';
	import { db } from '#lib/db';
	import { errors } from '#lib/errors.svelte';
	import { saveExport } from '#lib/exports';
	import { formatDate, type MapService, mapServices } from '#lib/format';
	import { mapService } from '#lib/mapService.svelte';
	import { network } from '#lib/network.svelte';
	import { checkIntervals } from '#lib/orders';
	import { fixtures, session } from '#lib/session';
	import { filterSettings, linkSettings } from '#lib/settings';
	import { deleteTemplate, importedTemplates, importTemplate, type StickerTemplate } from '#lib/stickers';
	import { syncing } from '#lib/syncing.svelte';
	import { toast } from '#lib/toast.svelte';
	import { updates } from '#lib/updates.svelte';
	import { page } from '$app/state';

	let id = $state('');
	let secret = $state('');
	let busy = $state(false);

	const minutesPerHour = 60;

	/** "Off", "5 min" or "1 h". */
	function every(minutes: number) {
		if (minutes === 0) {
			return 'Off';
		}

		return minutes < minutesPerHour ? `${minutes} min` : `${minutes / minutesPerHour} h`;
	}

	/** Reports failures in the banner, and keeps the form filled so a typo can be fixed. */
	async function run(action: () => Promise<void>) {
		errors.clear();
		busy = true;

		try {
			await action();
		} catch (e) {
			errors.report(e);
		} finally {
			busy = false;
		}
	}

	async function disconnect() {
		const confirmed = await confirm({
			title: 'Disconnect',
			message: 'Disconnect from Bandcamp? The client ID and secret have to be entered again to connect.',
			action: 'Disconnect',
			option: 'Also delete all mirrored data',
		});

		if (!confirmed) {
			return;
		}

		const wipe = confirmation.checked;

		// Disconnected first, so no sync or order check starts and writes the data back
		await run(async () => {
			await session.disconnect();

			if (wipe) {
				await syncing.deleteMirrored();
			}
		});
	}

	async function deleteMirrored() {
		const confirmed = await confirm({
			title: 'Delete mirrored data',
			message: 'Delete all mirrored data? A full resync fetches it again.',
			action: 'Delete',
		});

		if (confirmed) {
			await run(syncing.deleteMirrored);
		}
	}

	async function connect(event: SubmitEvent) {
		event.preventDefault();

		await run(() => session.connect(id.trim(), secret.trim()));

		if (session.connected) {
			id = '';
			secret = '';
			syncing.run();
		}
	}

	/** The listed orphans, the seller addresses and the imported sticker templates, loaded again whenever the database
	 * changed. */
	let found = $state<Awaited<ReturnType<typeof orphans>>>({ shipments: [], learnedAbbreviations: [] });
	const orphanCount = $derived(found.shipments.length + found.learnedAbbreviations.length);
	let addresses = $state<SellerAddress[]>([]);
	let stickerTemplates = $state<StickerTemplate[]>([]);

	$effect(() => {
		// biome-ignore lint/suspicious/noUnusedExpressions: read so the list reloads after each sync, import or deletion
		syncing.version;

		Promise.all([orphans(db), sellerAddresses(db), importedTemplates(db)])
			.then(([loaded, saved, imported]) => {
				found = loaded;
				addresses = saved;
				stickerTemplates = imported;
			})
			.catch(errors.report);
	});

	/** Changes the seller addresses, then shows them as saved, whether or not the change was refused. */
	async function changeAddresses(change: () => Promise<void>) {
		await run(async () => {
			try {
				await change();
			} finally {
				addresses = await sellerAddresses(db);
			}
		});
	}

	async function deleteAddress(address: SellerAddress) {
		const confirmed = await confirm({
			title: 'Delete address',
			message: `Delete the seller address “${address.label}”?`,
			action: 'Delete',
		});

		if (confirmed) {
			await changeAddresses(async () => {
				await deleteSellerAddress(db, address.id);

				if (address.logo) {
					await invoke('delete_logo', { path: address.logo });
				}
			});
		}
	}

	let templatePicker: HTMLInputElement;

	/** Imports the picked template file, or shows why it was refused, then lists the templates as saved. */
	async function importStickerTemplate() {
		const [file] = templatePicker.files ?? [];

		// Cleared, so picking the same file again, once fixed, still counts as a change
		templatePicker.value = '';

		if (!file) {
			return;
		}

		await run(async () => {
			await importTemplate(db, await file.text());
			stickerTemplates = await importedTemplates(db);
			toast.show('Imported');
		});
	}

	async function deleteStickerTemplate(template: StickerTemplate) {
		const confirmed = await confirm({
			title: 'Delete template',
			message: `Delete the sticker template “${template.name}”?`,
			action: 'Delete',
		});

		if (confirmed) {
			await run(async () => {
				await deleteTemplate(db, template.id);
				stickerTemplates = await importedTemplates(db);
			});
		}
	}

	/** The address in the dialog: one to edit, `'new'` to add one, or none when closed. */
	let editing = $state<SellerAddress | 'new' | null>(null);

	let picker: HTMLInputElement;

	async function exportData() {
		const json = JSON.stringify(await exportAppOwned(db), null, '\t');

		const name = await saveExport('settings', 'json', new TextEncoder().encode(json));

		if (name) {
			toast.show(`Exported to ${name}`);
		}
	}

	async function importData() {
		const [file] = picker.files ?? [];

		// Cleared, so picking the same file again still counts as a change
		picker.value = '';

		if (!file) {
			return;
		}

		await run(async () => {
			await importAppOwned(db, await file.text());
			syncing.version += 1;
			toast.show('Imported');
		});
	}

	/** Asks first, naming the orphan, then reloads the tables, the palette and the list. */
	async function deleteOrphan(name: string, remove: () => Promise<void>) {
		// Only the first letter, so a learned abbreviation's own text keeps its case
		const message = `Delete the ${name[0]?.toLowerCase()}${name.slice(1)}?`;
		const confirmed = await confirm({ title: 'Delete orphan', message, action: 'Delete' });

		if (!confirmed) {
			return;
		}

		await run(remove);
		syncing.version += 1;
	}

	/** A to Z. Helvetic has a rule for each but Sofia Sans, its own. */
	const fonts = ['Epilogue', 'Lextrall', 'Mulish', 'Sofia Sans'];

	/** Kept as data-font, which app.html sets from storage before the first paint. An unknown one shows as Sofia Sans. */
	let font = $state(fonts.find((name) => name === document.documentElement.dataset.font) ?? 'Sofia Sans');

	function setFont(name: string) {
		font = name;
		document.documentElement.dataset.font = name;
		localStorage.setItem('font', name);
	}

	let query = $state('');
	let nothingMatches = $state(false);

	/** The id a link to `/settings#<id>` names, until typing in the filter clears it. Overridden, not removed from the
	 * URL: Kit 3 deprecates `replaceState`, and a shallow `goto` leaves `page.url` as it is. */
	let target = $derived(page.url.hash.slice(1));

	/** Hides the settings a link doesn't name, or else those whose rendered text doesn't contain the query, and the
	 * sections left empty. Each setting is a dt/dd pair, or the connect form as a whole. */
	function applyFilter(groups: HTMLElement) {
		const sections = [...groups.querySelectorAll('section')].map((section) => ({
			section,
			heading: section.querySelector('h2')?.textContent ?? '',
			settings: [...section.querySelectorAll(':scope > dl > dt, :scope > form')].map((element) =>
				element.tagName === 'DT' ? [element, element.nextElementSibling as HTMLElement] : [element],
			) as HTMLElement[][],
		}));

		const linked = linkSettings(
			sections.map(({ section, settings }) => ({
				id: section.id,
				settings: settings.map((parts) =>
					parts.flatMap((part) => [part.id, ...[...part.querySelectorAll('[id]')].map((element) => element.id)]),
				),
			})),
			target,
		);

		const visible =
			linked ??
			filterSettings(
				sections.map(({ heading, settings }) => ({
					heading,
					settings: settings.map((parts) => parts.map((part) => part.textContent).join(' ')),
				})),
				query,
			);

		sections.forEach(({ section, settings }, i) => {
			settings.forEach((parts, j) => {
				for (const part of parts) {
					part.hidden = !visible[i]?.[j];
				}
			});

			section.hidden = !visible[i]?.includes(true);
		});

		nothingMatches = !visible.flat().includes(true);
		highlightMatches(groups);
	}

	/** Marks each match in the rendered text, like the palette. A highlight, not `<mark>`, since Svelte owns the text
	 * nodes. */
	function highlightMatches(groups: HTMLElement) {
		const needle = query.toLowerCase();
		const highlight = new Highlight();

		if (needle) {
			const walker = document.createTreeWalker(groups, NodeFilter.SHOW_TEXT);

			for (let node = walker.nextNode(); node; node = walker.nextNode()) {
				const text = node.textContent?.toLowerCase() ?? '';

				for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + needle.length)) {
					const range = new Range();
					range.setStart(node, at);
					range.setEnd(node, at + needle.length);
					highlight.add(range);
				}
			}
		}

		CSS.highlights.set('settings-filter', highlight);
	}

	/** Filters as the query changes, and again whenever the settings do, such as the Bandcamp ones appearing on
	 * connecting. Only text and elements are observed, so hiding them doesn't start it over. */
	function filterGroups(groups: HTMLElement) {
		applyFilter(groups);

		const observer = new MutationObserver(() => applyFilter(groups));
		observer.observe(groups, { childList: true, subtree: true, characterData: true });

		return () => {
			observer.disconnect();
			CSS.highlights.delete('settings-filter');
		};
	}

	// Not fetched at launch, so they're listed once Settings opens
	if (session.connected && session.bands.length === 0) {
		run(session.loadBands);
	}
</script>

<!-- Like the other tabs' headings, for screen readers: the active tab already shows the name -->
<h1 class="visually-hidden">Settings</h1>

<search>
	<input type="search" spellcheck="false" aria-label="Filter settings" placeholder="Filter settings" bind:value={query} oninput={() => {
			target = '';
		}} />
</search>

<!-- One grid for all groups, so the labels share a column; the sections and lists are display: contents -->
<div class="groups" class:filtering={query} {@attach filterGroups}>
	<section id="general">
		<h2>General</h2>
		<dl>
			<dt>Appearance</dt>
			<dd>
				<AppearanceToggle />
			</dd>
			<dt><label for="font">Font</label></dt>
			<dd>
				<select id="font" value={font} onchange={(event) => setFont(event.currentTarget.value)}>
					{#each fonts as name (name)}
						<option value={name}>{name}</option>
					{/each}
				</select>
			</dd>
			<dt><label for="map-service">Map service</label></dt>
			<dd>
				<select id="map-service" value={mapService.current} onchange={(event) => mapService.set(event.currentTarget.value as MapService)}>
					{#each mapServices as name (name)}
						<option value={name}>{name}</option>
					{/each}
				</select>
				<span class="muted">opens the ship-to address on the order page</span>
			</dd>
			<dt><label for="order-checks">Order checks</label></dt>
			<dd>
				<select id="order-checks" value={syncing.checkInterval} onchange={(event) => syncing.setCheckInterval(Number(event.currentTarget.value))}>
					{#each checkIntervals as minutes (minutes)}
						<option value={minutes}>{every(minutes)}</option>
					{/each}
				</select>
				<span class="muted">notify about new paid orders</span>
			</dd>
			<dt><label for="keep-running">Keep running</label></dt>
			<dd>
				<input id="keep-running" type="checkbox" checked={syncing.keepRunning} onchange={(event) => syncing.setKeepRunning(event.currentTarget.checked)} />
				<span class="muted">in the menu bar or tray when the window closes, so order checks go on</span>
			</dd>
			<dt>App updates</dt>
			<dd>
				<button type="button" disabled={updates.cooling} onclick={updates.checkNow}>Check now</button>
				<span class="muted">checked at launch and every 6 hours</span>
			</dd>
		</dl>
	</section>
	<section id="bandcamp">
		<h2>Bandcamp</h2>
		{#if session.connected}
			<dl>
				<dt>Bands</dt>
				<dd>
					{#if session.bands.length > 0}
						<ul>
							{#each session.bands as band (band.band_id)}
								<li>{band.name}</li>
							{/each}
						</ul>
					{:else if busy}
						<span class="muted">loading…</span>
					{/if}
				</dd>
				<dt>Connection</dt>
				<dd>
					{#if fixtures}
						<span class="muted">fixtures (dev mode)</span>
					{/if}
					<button type="button" class="destructive" disabled={busy} onclick={disconnect}>Disconnect</button>
				</dd>
			</dl>
		{:else}
			<form onsubmit={connect}>
				<label for="client-id">Client ID</label>
				<input id="client-id" autocomplete="off" spellcheck="false" required bind:value={id} />
				<label for="client-secret">Client secret</label>
				<input id="client-secret" type="password" autocomplete="off" required bind:value={secret} />
				<span></span>
				<div class="buttons">
					<button type="submit" class="primary" disabled={busy}>Connect</button>
					{#if busy}
						<span class="muted">connecting…</span>
					{/if}
				</div>
			</form>
		{/if}
	</section>
	<section id="seller-addresses" class="addresses">
		<h2>Seller addresses</h2>
		<dl>
			<dt>Addresses</dt>
			<dd>
				<button type="button" disabled={busy} onclick={() => {
						editing = 'new';
					}}>Add address</button>
				<span class="muted">who receipts are from, picked on the order page</span>
				<ul class="item-list">
					{#each addresses as address (address.id)}
						<li>
							<span class="label">{address.label}</span>
							{#if address.is_default}
								<span class="muted">default</span>
							{/if}
							<div class="buttons">
								<button type="button" disabled={busy} aria-label="Edit {address.label}" onclick={() => {
										editing = address;
									}}>Edit</button>
								<button type="button" class="destructive" disabled={busy} aria-label="Delete {address.label}" onclick={() => deleteAddress(address)}>Delete</button>
							</div>
						</li>
					{/each}
				</ul>
			</dd>
		</dl>
	</section>
	<section id="sticker-templates">
		<h2>Sticker templates</h2>
		<dl>
			<dt>Templates</dt>
			<dd>
				<button type="button" disabled={busy} onclick={() => templatePicker.click()}>Import…</button>
				<input type="file" accept=".json,application/json" hidden bind:this={templatePicker} onchange={importStickerTemplate} />
				<span class="muted">sticker sheets of your own, as JSON files written to the <a href="https://github.com/idleberg/band-m8/blob/main/docs/sticker-template.md" target="_blank" rel="noreferrer">specification</a>, listed after the built-in ones</span>
				<ul class="item-list">
					{#each stickerTemplates as template (template.id)}
						<li>
							<span class="label">{template.name}</span>
							<span class="muted">{template.id}</span>
							<div class="buttons">
								<button type="button" class="destructive" disabled={busy} aria-label="Delete {template.name}" onclick={() => deleteStickerTemplate(template)}>Delete</button>
							</div>
						</li>
					{/each}
				</ul>
			</dd>
		</dl>
	</section>
	<section id="data">
		<h2>Data</h2>
		<dl>
			<dt>Mirrored data</dt>
			<dd>
				<div class="buttons">
					<button type="button" disabled={syncing.disabled} onclick={() => syncing.run({ full: true })}>Full resync</button>
					<button type="button" class="destructive" disabled={syncing.running} onclick={deleteMirrored}>Delete all mirrored data</button>
				</div>
				{#if !network.online}
					<span class="muted">Offline: a resync needs a connection</span>
				{:else if syncing.running}
					<span class="muted">syncing…</span>
				{/if}
			</dd>
			<dt>App-owned data</dt>
			<dd>
				<div class="buttons">
					<button type="button" disabled={busy} onclick={() => run(exportData)}>Export</button>
					<button type="button" disabled={busy} onclick={() => picker.click()}>Import…</button>
				</div>
				<input type="file" accept=".json,application/json" hidden bind:this={picker} onchange={importData} />
				<span class="muted">shipments, learned abbreviations and seller addresses, as JSON. The database is also copied daily, the last 7 kept.</span>
			</dd>
			<dt>Orphans</dt>
			<dd>
				{#if orphanCount === 0}
					<span class="muted">none</span>
				{:else}
					<span>{orphanCount}, kept until deleted: Bandcamp no longer returns what they belong to</span>
					<ul class="orphans">
						{#each found.shipments as shipment (shipment.id)}
							{@const name = `Shipment for order ${shipment.payment_id}`}
							<li>
								<span>
									<!-- Local noon, since a bare day would be UTC midnight, the day before in the Americas -->
									{name}, {formatDate(`${shipment.ship_date}T12:00`)}
									<span class="muted">{[shipment.carrier, shipment.tracking_code].filter(Boolean).join(' ')}</span>
								</span>
								<button type="button" class="destructive" aria-label="Delete {name.toLowerCase()}" onclick={() => deleteOrphan(name, () => deleteShipment(db, shipment.id))}>Delete</button>
							</li>
						{/each}
						{#each found.learnedAbbreviations as learned (learned.input)}
							{@const name = `Learned abbreviation “${learned.input}”`}
							<li>
								<span>{name} <span class="muted">{learned.entry}</span></span>
								<button type="button" class="destructive" aria-label="Delete {name.toLowerCase()}" onclick={() => deleteOrphan(name, () => deleteLearnedAbbreviation(db, learned.input))}>Delete</button>
							</li>
						{/each}
					</ul>
				{/if}
			</dd>
		</dl>
	</section>
</div>

{#if nothingMatches}
	<p class="muted">No settings match</p>
{/if}

{#if editing}
	<AddressDialog
		address={editing === 'new' ? undefined : editing}
		name={session.bands[0]?.name ?? ''}
		onclose={async () => {
			editing = null;
			addresses = await sellerAddresses(db);
		}}
	/>
{/if}

<style>
	.groups {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 1rem 2ch;
		align-items: baseline;
	}

	section,
	dl,
	form {
		display: contents;
	}

	h2 {
		grid-column: 1 / -1;
		margin: 0;
		font-size: 1.25rem;
		text-transform: var(--case);
	}

	/* display: contents overrides the UA style for hidden. Global, since the filter sets it, not the markup */
	.groups :global([hidden]) {
		display: none;
	}

	/* Separates a section from the visible one above it, so the first visible heading has no margin */
	section:not([hidden]) ~ section h2 {
		margin-top: 1rem;
	}

	/* WebKit paints a highlight only on selectable text, and paints whole text nodes if any of its ranges isn't */
	.filtering {
		-webkit-user-select: text;
	}

	/* In the demo banner's colours */
	:global(::highlight(settings-filter)) {
		background-color: var(--demo);
		color: var(--on-demo);
	}

	search {
		display: block;
		margin: 0 0 1rem;
	}

	search input {
		width: 40ch;
		max-width: 100%;
	}

	dt,
	label {
		text-transform: var(--case);
	}

	dd {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 1ch;
		margin: 0;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* A line of its own below the count, one orphan per row with its button at the end */
	.orphans {
		flex-basis: 100%;
		max-width: 80ch;
	}

	.orphans li {
		display: flex;
		gap: 2ch;
		justify-content: space-between;
		align-items: baseline;
	}

	/* A line of its own below the button, one address or template per row; a long label wraps instead of pushing the buttons out */
	.item-list {
		flex-basis: 100%;
	}

	/* The width goes on the rows: a max-width on the list would shrink its basis, and it would fit beside the button */
	.item-list li {
		display: flex;
		max-width: 60ch;
		gap: 2ch;
		align-items: baseline;
	}

	.label {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.item-list .buttons {
		margin-left: auto;
	}

	form input {
		width: 40ch;
		max-width: 100%;
		border: none;
		border-bottom: 1px solid currentColor;
		padding: 0;
		background: none;
	}

	.muted {
		color: var(--muted);
	}
</style>
