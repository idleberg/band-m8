<script lang="ts">
	import { updates } from '#lib/updates.svelte';
</script>

<!-- As in Rinse M8 -->
{#if updates.available}
	<aside class="update-banner" role="status">
		<span>Version {updates.available.version} is available</span>
		{#if updates.available.percent === null}
			<div class="buttons">
				<button type="button" onclick={updates.install}>Update</button>
				<button type="button" onclick={updates.dismiss}>Dismiss</button>
			</div>
		{:else}
			<progress max="100" value={updates.available.percent} aria-label="Updating"></progress>
			{updates.available.percent}%
			<div class="buttons">
				<button type="button" onclick={updates.cancel}>Cancel</button>
			</div>
		{/if}
	</aside>
{/if}

<style>
	aside {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		align-items: center;
		padding: 0.5rem 1rem;
		/* Redefined, so hovered buttons invert to white on blue */
		--ink: white;
		--paper: var(--notice);
		background: var(--paper);
		color: var(--ink);
		text-transform: var(--case);
		font-variant-numeric: tabular-nums;
	}

	progress {
		flex: 1;
	}

	.buttons {
		margin-left: auto;
	}
</style>
