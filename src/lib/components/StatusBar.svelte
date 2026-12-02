<script module lang="ts">
	import { formatDateTime } from '#lib/format';
	import type { LastCheck, Task } from '#lib/syncing.svelte';

	interface Status {
		task: Task | null;
		online: boolean;
		lastCheck: LastCheck | null;
	}

	/** The bar's left side: what's running, being offline, or how the last check went, as Settings shows it. */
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

		return lastCheck ? `Last check ${formatDateTime(lastCheck.at)}: ${lastCheck.result}` : '';
	}
</script>

<script lang="ts">
	import { network } from '#lib/network.svelte';
	import { syncing } from '#lib/syncing.svelte';

	/** With Settings, like the tab bar */
	let { inverted = false } = $props();

	const text = $derived(statusText({ task: syncing.task, online: network.online, lastCheck: syncing.lastCheck }));
</script>

<!-- The title shows a long failure in full, where the bar cuts it off -->
<footer class:inverted>
	<span aria-live="polite" title={text}>{text}</span>
	<button type="button" class="icon" class:spinning={syncing.task === 'sync'} aria-label="Sync" title="Sync" disabled={syncing.disabled} onclick={() => syncing.run()}>
		<!-- Feather's refresh-cw -->
		<svg viewBox="0 0 24 24" data-icon="refresh" aria-hidden="true">
			<path d="M23 4v6h-6M1 20v-6h6" />
			<path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
		</svg>
	</button>
</footer>

<style>
	/* Below <main>, so it stays put while the page scrolls. The toast in +layout.svelte sits above its height. */
	footer {
		box-sizing: border-box;
		display: flex;
		gap: 1rem;
		align-items: center;
		justify-content: space-between;
		height: 2rem;
		padding: 0 1rem;
		border-top: 1px solid var(--ink);
		background: var(--paper);
	}

	/* A long failure is cut off rather than pushing the button out */
	span {
		overflow: hidden;
		color: var(--muted);
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* Feather draws on a 24-unit grid, the other icons on 16, so this keeps the stroke as thick as theirs */
	svg {
		stroke-width: 2.25;
	}

	/* Only while a sync runs, so the bar costs nothing the rest of the time */
	@media (prefers-reduced-motion: no-preference) {
		.spinning svg {
			animation: spin 1s linear infinite;
		}
	}

	@keyframes spin {
		to {
			rotate: 1turn;
		}
	}
</style>
