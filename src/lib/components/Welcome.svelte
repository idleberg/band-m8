<script lang="ts">
	import { invoke } from '@tauri-apps/api/core';
	import Icon from '#lib/components/Icon.svelte';
	import { errors } from '#lib/errors.svelte';
	import { session, setDemo } from '#lib/session';
	import { syncing } from '#lib/syncing.svelte';
	import { goto } from '$app/navigation';

	let id = $state('');
	let secret = $state('');
	let busy = $state(false);

	const stores = [
		['Mac', 'the macOS Keychain'],
		['Windows', 'Windows Credential Manager'],
	];

	// Where the keyring crate keeps them on this platform, Linux being the rest
	const store =
		stores.find(([os]) => navigator.userAgent.includes(os))?.[1] ??
		'the system keyring through the Secret Service, such as GNOME Keyring or KWallet';

	const developer = 'https://bandcamp.com/developer';

	/** Opens Bandcamp's API page in the browser, as following the link would load it in the app's window */
	function openDeveloper(event: MouseEvent) {
		event.preventDefault();
		invoke('plugin:opener|open_url', { url: developer }).catch(errors.report);
	}

	/** Saves the credentials in the keychain once Bandcamp accepts them, then starts the first sync, which ends on Orders.
	 * A failure shows in the banner and keeps the form filled, so a typo can be fixed. */
	async function connect(event: SubmitEvent) {
		event.preventDefault();
		errors.clear();
		busy = true;

		try {
			await session.connect(id.trim(), secret.trim());
			syncing.run();
			// The welcome view covers whichever page was open, such as Settings after disconnecting there
			goto('/');
		} catch (e) {
			errors.report(e);
		} finally {
			busy = false;
		}
	}
</script>

<main>
	<!-- The first sync, in place of the form, until there's something for the tabs to show -->
	{#if syncing.task === 'sync'}
		<div class="sync">
			<Icon name="refresh-cw" />
		</div>
		<h1 role="status">Syncing…</h1>
		<p>Fetching your orders and merch from Bandcamp. The first sync can take a while.</p>
	{:else}
		<h1>Welcome to Band M8</h1>
		<p>
			This app keeps your Bandcamp orders and merch on this computer, so you can search them, print receipts and track
			shipments. To fetch them, it needs your Bandcamp API
			<a href={developer} onclick={openDeveloper}>client ID</a> and secret.
		</p>

		<form onsubmit={connect}>
			<label for="client-id">Client ID</label>
			<input id="client-id" autocomplete="off" spellcheck="false" required bind:value={id} />
			<label for="client-secret">Client secret</label>
			<input id="client-secret" type="password" autocomplete="off" required bind:value={secret} />
			<div class="buttons">
				<button type="submit" class="primary" disabled={busy}>{busy ? 'Connecting…' : 'Connect'}</button>
				<button type="button" disabled={busy} onclick={() => setDemo(true)}>Try the demo</button>
			</div>
		</form>

		<p class="fine">Your client ID and secret are kept in {store} on this computer, and are only ever sent to Bandcamp.</p>
	{/if}
</main>

<style>
	/* Centred in the window, with no bars around it */
	main {
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1.5rem;
		padding: 2rem;
		font-size: 1.25rem;
		text-align: center;
	}

	h1 {
		margin: 0;
		font-size: 2rem;
		text-transform: var(--case);
	}

	p {
		max-width: 40ch;
		margin: 0;
	}

	/* Its 40ch are measured in the smaller font, so it stays narrower than the intro */
	.fine {
		color: var(--muted);
		font-size: 0.875rem;
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		align-items: stretch;
		width: 30ch;
		max-width: 100%;
		text-align: left;
	}

	label {
		text-transform: var(--case);
	}

	input {
		border: none;
		border-bottom: 1px solid currentColor;
		padding: 0;
		background: none;
		font-size: inherit;
	}

	.buttons {
		margin-top: 1rem;
	}

	/* Sharing the form's width */
	button {
		flex: 1;
		font-size: inherit;
	}

	/* Icons are 1em, so this sizes it. Spins like the status bar's, and holds still with reduced motion. */
	.sync {
		display: flex;
		color: var(--indigo);
		font-size: 6rem;
	}

	@media (prefers-reduced-motion: no-preference) {
		.sync :global(svg) {
			animation: spin 1s linear infinite;
		}
	}

	@keyframes spin {
		to {
			rotate: 1turn;
		}
	}
</style>
