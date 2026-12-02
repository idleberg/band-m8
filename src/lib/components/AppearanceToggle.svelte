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
</style>
