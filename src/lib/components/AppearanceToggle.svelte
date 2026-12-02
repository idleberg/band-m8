<script lang="ts">
	import { type Appearance, appearance } from '#lib/appearance.svelte';

	const options: [string, Appearance | undefined][] = [
		['Light', 'light'],
		['System', undefined],
		['Dark', 'dark'],
	];
</script>

<fieldset aria-label="Appearance">
	{#each options as [label, value] (label)}
		<button type="button" aria-pressed={appearance.current === value} onclick={() => appearance.set(value)}>{label}</button>
	{/each}
</fieldset>

<style>
	fieldset {
		display: flex;
		margin: 0;
		border: none;
		padding: 0;
	}

	button + button {
		border-left: none;
	}

	/* One rounded box: the buttons meet on square corners */
	button:not(:first-child) {
		border-start-start-radius: 0;
		border-end-start-radius: 0;
	}

	button:not(:last-child) {
		border-start-end-radius: 0;
		border-end-end-radius: 0;
	}
</style>
