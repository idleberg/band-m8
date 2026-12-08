<script module lang="ts">
	import { formatDateTime } from '#lib/format';
	import type { LastCheck, Task } from '#lib/syncing.svelte';

	interface Status {
		task: Task | null;
		online: boolean;
		lastCheck: LastCheck | null;
	}

	/** The bar's left side: what's running, being offline, or when the last check was and whether it worked. Settings
	 * shows its result in full. */
	export function statusText({ task, online, lastCheck }: Status) {
		if (task === 'sync') {
			return 'Syncing…';
		}

		if (task === 'check') {
			return 'Checking for new orders…';
		}

		if (!online) {
			return 'Offline: syncing needs a connection';
		}

		if (!lastCheck) {
			return '';
		}

		return `Last check ${formatDateTime(lastCheck.at)} – ${lastCheck.failed ? 'Failed' : 'Successful'}`;
	}
</script>

<script lang="ts">
	import { getVersion } from '@tauri-apps/api/app';
	import { invoke } from '@tauri-apps/api/core';
	import Icon from '#lib/components/Icon.svelte';
	import { errors } from '#lib/errors.svelte';
	import { network } from '#lib/network.svelte';
	import { session } from '#lib/session';
	import { syncing } from '#lib/syncing.svelte';

	const text = $derived(statusText({ task: syncing.task, online: network.online, lastCheck: syncing.lastCheck }));

	let version = $state('');

	getVersion()
		.then((v) => {
			version = v;
		})
		.catch(errors.report);
</script>

<footer class:disconnected={!session.connected}>
	<!-- Spins while a sync runs, so it doubles as the sync's progress indicator -->
	<button type="button" class="plain" class:spinning={syncing.task === 'sync'} aria-label="Sync now" title="Sync now" disabled={syncing.disabled} onclick={() => syncing.run()}>
		<Icon name="refresh-cw" />
	</button>
	<span aria-live="polite">
		{#if session.connected}
			{text}
		{:else}
			Bandcamp isn't connected. <a href="/settings#bandcamp">Connect it in Settings</a>
		{/if}
	</span>
	{#if version}
		<span class="version">Version {version}</span>
	{/if}
	<button
		type="button"
		class="plain"
		aria-label="Open the project on GitHub"
		title="Open the project on GitHub"
		onclick={() => invoke('plugin:opener|open_url', { url: 'https://github.com/idleberg/band-m8' }).catch(errors.report)}
	>
		<Icon name="github" />
	</button>
</footer>

<style>
	/* Below <main>, so it stays put while the page scrolls. The toast in +layout.svelte sits above its height. Indigo in
	   both appearances and on every page, Settings too. */
	footer {
		box-sizing: border-box;
		display: flex;
		gap: 1rem;
		align-items: center;
		justify-content: space-between;
		height: 2rem;
		padding: 0 1rem;
		background: var(--status);
		color: white;
	}

	/* Not connected: red like the error banner, and the pale text turns white to hold its contrast on it */
	footer.disconnected {
		background: var(--accent);
		--on-status: white;
	}

	/* Borderless, so it reads as part of the bar. Pale, and white on hover, like the tabs. */
	button {
		display: inline-flex;
		flex-shrink: 0;
		color: var(--on-status);
	}

	button:where(:hover:not(:disabled)) {
		background: none;
		color: white;
	}

	/* Dimmed rather than the global grey, which all but vanishes on indigo */
	button:disabled {
		color: var(--on-status);
		opacity: 0.6;
	}

	/* Cut off in a narrow window rather than pushing the version out */
	span {
		overflow: hidden;
		color: var(--on-status);
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* Takes the free space, so the version sits at the right end */
	span[aria-live] {
		flex: 1;
	}

	.version {
		flex-shrink: 0;
	}

	/* Only while a sync runs, so the bar costs nothing the rest of the time. Global, since the icon is Icon's markup. */
	@media (prefers-reduced-motion: no-preference) {
		.spinning :global(svg) {
			animation: spin 1s linear infinite;
		}
	}

	@keyframes spin {
		to {
			rotate: 1turn;
		}
	}
</style>
