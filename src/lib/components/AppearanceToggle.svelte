<script lang="ts">
	import { getCurrentWindow } from '@tauri-apps/api/window';

	type Appearance = 'light' | 'dark';

	/** `undefined` follows the system appearance. Stored as `theme`, which app.html reads before the first paint. */
	let appearance = $state(document.documentElement.dataset.theme as Appearance | undefined);

	$effect(() => {
		if (appearance) {
			document.documentElement.dataset.theme = appearance;
			localStorage.setItem('theme', appearance);
		} else {
			delete document.documentElement.dataset.theme;
			localStorage.removeItem('theme');
		}

		// The title bar follows the window's theme, not the page's
		getCurrentWindow()
			.setTheme(appearance ?? null)
			.catch(console.error);
	});

	const options: [string, Appearance | undefined][] = [
		['Light', 'light'],
		['System', undefined],
		['Dark', 'dark'],
	];
</script>

<fieldset aria-label="Appearance">
	{#each options as [label, value] (label)}
		<button type="button" aria-pressed={appearance === value} onclick={() => {
			appearance = value;
		}}>{label}</button>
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
