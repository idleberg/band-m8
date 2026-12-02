<script lang="ts">
	import { invoke } from '@tauri-apps/api/core';
	import {
		deleteLearnedAbbreviation,
		deleteSellerDetails,
		deleteShipment,
		exportAppOwned,
		importAppOwned,
		orphans,
		type SellerDetails,
		saveSellerDetails,
		sellerDetails,
	} from '#lib/appOwned';
	import type { Band } from '#lib/bandcamp.svelte';
	import AppearanceToggle from '#lib/components/AppearanceToggle.svelte';
	import { db } from '#lib/db';
	import { errors } from '#lib/errors.svelte';
	import { formatDate, formatDateTime, today } from '#lib/format';
	import { network } from '#lib/network.svelte';
	import { checkIntervals } from '#lib/orders';
	import { fixtures, session } from '#lib/session';
	import { syncing } from '#lib/syncing.svelte';
	import { toast } from '#lib/toast.svelte';
	import { updates } from '#lib/updates.svelte';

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

	async function connect(event: SubmitEvent) {
		event.preventDefault();

		await run(() => session.connect(id.trim(), secret.trim()));

		if (session.connected) {
			id = '';
			secret = '';
			syncing.run();
		}
	}

	/** The listed orphans and the saved seller details by band, loaded again whenever the database changed. */
	let found = $state<Awaited<ReturnType<typeof orphans>>>({
		shipments: [],
		learnedAbbreviations: [],
		sellerDetails: [],
	});
	const orphanCount = $derived(
		found.shipments.length + found.learnedAbbreviations.length + found.sellerDetails.length,
	);
	let saved = $state<Record<number, SellerDetails>>({});

	$effect(() => {
		// biome-ignore lint/suspicious/noUnusedExpressions: read so the list reloads after each sync, import or deletion
		syncing.version;

		Promise.all([orphans(db), sellerDetails(db)])
			.then(([loaded, details]) => {
				found = loaded;
				saved = Object.fromEntries(details.map((band) => [band.band_id, band]));
			})
			.catch(errors.report);
	});

	/** A band's seller details as saved, or, until they are, its name and nothing else. */
	const detailsOf = (band: Band): SellerDetails =>
		saved[band.band_id] ?? { band_id: band.band_id, name: band.name, address: '', footer: '' };

	function setDetail(band: Band, field: 'name' | 'address' | 'footer', value: string) {
		const details = { ...detailsOf(band), [field]: value };

		saved[band.band_id] = details;
		run(() => saveSellerDetails(db, details));
	}

	let picker: HTMLInputElement;

	async function exportData() {
		const json = JSON.stringify(await exportAppOwned(db), null, '\t');

		await invoke('save_export', { day: today(), json });
		toast.show('Exported to Downloads');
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

	/** Reloads the tables, the palette and the list. */
	async function deleteOrphan(remove: () => Promise<void>) {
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

	// Not fetched at launch, so they're listed once Settings opens
	if (session.connected && session.bands.length === 0) {
		run(session.loadBands);
	}
</script>

<!-- Like the other tabs' headings, for screen readers: the active tab already shows the name -->
<h1 class="visually-hidden">Settings</h1>

<!-- One grid for all groups, so the labels share a column; the sections and lists are display: contents -->
<div class="groups">
	<section>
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
			<dt><label for="order-checks">Order checks</label></dt>
			<dd>
				<select id="order-checks" value={syncing.checkInterval} onchange={(event) => syncing.setCheckInterval(Number(event.currentTarget.value))}>
					{#each checkIntervals as minutes (minutes)}
						<option value={minutes}>{every(minutes)}</option>
					{/each}
				</select>
				<span class="muted">notify about new paid orders</span>
			</dd>
			{#if syncing.lastCheck}
				<dt>Last check</dt>
				<dd>{formatDateTime(syncing.lastCheck.at)}: {syncing.lastCheck.result}</dd>
			{/if}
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
	<section>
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
					<button type="button" class="destructive" disabled={busy} onclick={() => run(session.disconnect)}>Disconnect</button>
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
					<button type="submit" disabled={busy}>Connect</button>
					{#if busy}
						<span class="muted">connecting…</span>
					{/if}
				</div>
			</form>
		{/if}
	</section>
	{#if session.connected && session.bands.length > 0}
		<section class="seller">
			<h2>Seller details</h2>
			{#each session.bands as band (band.band_id)}
				{@const details = detailsOf(band)}
				{@const id = `seller-${band.band_id}`}
				<section>
					<h3>{band.name}</h3>
					<dl>
						<dt><label for="{id}-name">Name</label></dt>
						<dd>
							<input id="{id}-name" autocomplete="off" value={details.name} onchange={(event) => setDetail(band, 'name', event.currentTarget.value)} />
						</dd>
						<dt><label for="{id}-address">Address</label></dt>
						<dd>
							<textarea id="{id}-address" rows="4" value={details.address} onchange={(event) => setDetail(band, 'address', event.currentTarget.value)}></textarea>
						</dd>
						<dt><label for="{id}-footer">Footer</label></dt>
						<dd>
							<textarea id="{id}-footer" rows="2" value={details.footer} onchange={(event) => setDetail(band, 'footer', event.currentTarget.value)}></textarea>
							<span class="muted">a tax note, a thank-you or terms</span>
						</dd>
					</dl>
				</section>
			{/each}
		</section>
	{/if}
	<section>
		<h2>Data</h2>
		<dl>
			<dt>Mirrored data</dt>
			<dd>
				<div class="buttons">
					<button type="button" disabled={syncing.disabled} onclick={() => syncing.run({ full: true })}>Full resync</button>
					<button type="button" class="destructive" disabled={syncing.running} onclick={() => run(syncing.deleteMirrored)}>Delete all mirrored data</button>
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
				<span class="muted">shipments, learned abbreviations and seller details, as JSON. The database is also copied daily, the last 7 kept.</span>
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
								<button type="button" class="destructive" aria-label="Delete {name.toLowerCase()}" onclick={() => deleteOrphan(() => deleteShipment(db, shipment.id))}>Delete</button>
							</li>
						{/each}
						{#each found.sellerDetails as details (details.band_id)}
							{@const name = `Seller details “${details.name}”`}
							<li>
								<span>{name} <span class="muted">band {details.band_id}</span></span>
								<button type="button" class="destructive" aria-label="Delete {name.toLowerCase()}" onclick={() => deleteOrphan(() => deleteSellerDetails(db, details.band_id))}>Delete</button>
							</li>
						{/each}
						{#each found.learnedAbbreviations as learned (learned.input)}
							{@const name = `Learned abbreviation “${learned.input}”`}
							<li>
								<span>{name} <span class="muted">{learned.entry}</span></span>
								<button type="button" class="destructive" aria-label="Delete {name.toLowerCase()}" onclick={() => deleteOrphan(() => deleteLearnedAbbreviation(db, learned.input))}>Delete</button>
							</li>
						{/each}
					</ul>
				{/if}
			</dd>
		</dl>
	</section>
</div>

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

	section:not(:first-child) h2 {
		margin-top: 1rem;
	}

	h3 {
		grid-column: 1 / -1;
		margin: 0;
		font-size: 1rem;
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

	form input,
	.seller input,
	.seller textarea {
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
