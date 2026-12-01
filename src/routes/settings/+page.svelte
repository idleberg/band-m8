<script lang="ts">
	import AppearanceToggle from '#lib/components/AppearanceToggle.svelte';
	import { errors } from '#lib/errors.svelte';
	import { formatDateTime } from '#lib/format';
	import { network } from '#lib/network.svelte';
	import { checkIntervals } from '#lib/orders';
	import { fixtures, session } from '#lib/session';
	import { syncing } from '#lib/syncing.svelte';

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

	// Not fetched at launch, so they're listed once Settings opens
	if (session.connected && session.bands.length === 0) {
		run(session.loadBands);
	}
</script>

<!-- One grid for all groups, so the labels share a column; the sections and lists are display: contents -->
<div class="groups">
	<section>
		<h2>General</h2>
		<dl>
			<dt>Appearance</dt>
			<dd>
				<AppearanceToggle />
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

	form input {
		max-width: 40ch;
		border: none;
		border-bottom: 1px solid currentColor;
		padding: 0;
		background: none;
	}

	.muted {
		color: var(--muted);
	}
</style>
