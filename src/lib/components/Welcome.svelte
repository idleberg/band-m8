<script lang="ts">
	import { errors } from '#lib/errors.svelte';
	import { session } from '#lib/session';
	import { syncing } from '#lib/syncing.svelte';

	let id = $state('');
	let secret = $state('');
	let busy = $state(false);

	/** Saves the credentials in the keychain once Bandcamp accepts them, then starts the first sync. A failure shows in
	 * the banner and keeps the form filled, so a typo can be fixed. */
	async function connect(event: SubmitEvent) {
		event.preventDefault();
		errors.clear();
		busy = true;

		try {
			await session.connect(id.trim(), secret.trim());
			syncing.run();
		} catch (e) {
			errors.report(e);
		} finally {
			busy = false;
		}
	}
</script>

<main>
	<h1>Welcome to Band M8</h1>
	<p>
		Band M8 keeps your Bandcamp orders and merch on this computer, so you can search them, print receipts and track
		shipments. To fetch them, it needs your Bandcamp API client ID and secret.
	</p>

	<form onsubmit={connect}>
		<label for="client-id">Client ID</label>
		<input id="client-id" autocomplete="off" spellcheck="false" required bind:value={id} />
		<label for="client-secret">Client secret</label>
		<input id="client-secret" type="password" autocomplete="off" required bind:value={secret} />
		<button type="submit" class="primary" disabled={busy}>{busy ? 'Connecting…' : 'Connect'}</button>
	</form>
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

	button {
		margin-top: 1rem;
		font-size: inherit;
	}
</style>
