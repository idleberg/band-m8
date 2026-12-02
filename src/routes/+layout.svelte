<script lang="ts">
	import { listen } from '@tauri-apps/api/event';
	import { getCurrentWindow } from '@tauri-apps/api/window';
	import Palette from '#lib/components/Palette.svelte';
	import StatusBar from '#lib/components/StatusBar.svelte';
	import UpdateBanner from '#lib/components/UpdateBanner.svelte';
	import { backUp } from '#lib/db';
	import { errors } from '#lib/errors.svelte';
	import { toast } from '#lib/toast.svelte';
	import { updates } from '#lib/updates.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	let { children } = $props();

	/** The built app launches at tauri://localhost, a custom scheme, whose URL has an empty path rather than "/" */
	const pathname = $derived(page.url.pathname || '/');

	/** Settings swap light and dark, to stand apart from the other pages. */
	const inverted = $derived(pathname === '/settings');

	const tabs = [
		['/', 'Orders'],
		['/sales', 'Sales (testing)'],
		['/merch', 'Merch'],
		['/settings', 'Settings'],
	] as const;

	errors.init();
	updates.init();
	backUp().catch((e) => errors.report(`Backup failed: ${e}`));

	// A saved Appearance, applied to the title bar at launch. The toggle in Settings keeps it in step after that.
	getCurrentWindow()
		.setTheme((document.documentElement.dataset.theme as 'light' | 'dark' | undefined) ?? null)
		.catch(errors.report);

	// A clicked notification about new orders, once Rust brought the window forward
	listen('open-orders', () => goto('/')).catch(errors.report);
</script>

<!-- With Tauri's file drop off, a dropped file would otherwise open in the window -->
<svelte:window
	ondragover={(event) => event.dataTransfer?.types.includes('Files') && event.preventDefault()}
	ondrop={(event) => event.dataTransfer?.types.includes('Files') && event.preventDefault()}
/>

<!-- Inverted with Settings, so the whole bar flips and the active tab still meets the inverted page without a seam -->
<nav class="tab-bar" class:inverted>
	{#each tabs as [path, label] (path)}
		<button type="button" class="tab"
			aria-current={pathname === path ? 'page' : undefined}
			onclick={() => pathname !== path && goto(path)}
		>{label}</button>
	{/each}
</nav>

<!-- Inverted with Settings, so its red follows the page's appearance -->
{#if errors.message}
	<p class="error-banner" class:inverted role="alert">
		{errors.message}
		<button type="button" class="icon" aria-label="Dismiss" title="Dismiss" onclick={errors.clear}>
			<svg viewBox="0 0 16 16" data-icon="close" aria-hidden="true">
				<path d="M4 4l8 8M12 4l-8 8" />
			</svg>
		</button>
	</p>
{/if}

<UpdateBanner />

<main class:inverted>
	{@render children()}
</main>

<StatusBar {inverted} />

<!-- Opened with ⌘K / Ctrl+K from any tab -->
<Palette />

<!-- Always in the page, so screen readers announce a new message. Inverted with Settings, so it stays the page's reverse. -->
<p class="toast" class:inverted role="status" hidden={!toast.message}>
	{toast.message}
	{#if toast.action}
		<button type="button" onclick={toast.act}>{toast.action.label}</button>
	{/if}
</p>

<style>
	nav {
		/* Above the window frame, so a focused tab can cover the top line. The nav draws that line itself instead. */
		position: relative;
		z-index: 3;
		box-sizing: border-box;
		display: flex;
		gap: 1px;
		height: 40px;
		border-block: 1px solid var(--ink);
		/* The bar and idle tabs are ink; active or hovered tabs are paper. */
		background: var(--ink);
		color: var(--paper);
	}

	/* Full-height cells. Each draws a 1px ring just outside itself, onto the nav's lines and into the gaps, so every tab is boxed on all four sides. Ink, not currentColor, so it doesn't vanish beside the active tab. */
	nav button {
		border: none;
		padding: 0 1rem;
		white-space: nowrap;
		box-shadow: 0 0 0 1px var(--ink);
	}

	/* Hovered tabs are paper too, unless the theme sets a highlight. The active one keeps its paper fill either way, so
	   it still opens into the page. */
	nav button:where(:hover:not([aria-current="page"])) {
		background: var(--highlight, var(--paper));
		color: var(--on-highlight, var(--ink));
	}

	/* A paper strip over the ring's bottom edge, so the active tab opens into the page below */
	nav button:where([aria-current="page"]) {
		background: var(--paper);
		color: var(--ink);
		box-shadow:
			0 1px var(--paper),
			0 0 0 1px var(--ink);
	}

	/* Settings sits at the right edge */
	nav button:last-child {
		margin-left: auto;
	}

	/* The ring at the window's edge is offscreen, so the outline's outer pixel is too. The shadow restores the 2px there.
	   States go in :where(), here and below, so themes can override them. */
	nav button:first-child:where(:focus-visible) {
		box-shadow: inset 2px 0 var(--focus);
	}

	nav button:last-child:where(:focus-visible) {
		box-shadow: inset -2px 0 var(--focus);
	}

	/* The only part that scrolls. --gutter is its padding, which the pages' pinned filters reach over. Positioned, so
	   absolutely positioned content, such as visually hidden text far down a table, sits in it and scrolls with it,
	   rather than overflowing the window and scrolling the bars away with the page. */
	main {
		--gutter: 1rem;
		position: relative;
		flex: 1;
		overflow: auto;
		padding: var(--gutter);
	}

	/* Centred at the bottom of the window, above the 2rem status bar, in the page's colours reversed */
	.toast {
		position: fixed;
		bottom: 3rem;
		left: 50%;
		z-index: 3;
		transform: translateX(-50%);
		max-width: calc(100% - 2rem);
		margin: 0;
		padding: 0.5rem 1rem;
		background: var(--ink);
		color: var(--paper);
		text-transform: var(--case);
	}

	.toast button {
		margin-left: 1ch;
	}

	/* The global hover fills with ink, which is the toast's background here, so it fills with paper instead */
	.toast button:where(:hover) {
		border-color: var(--paper);
		background: var(--paper);
		color: var(--ink);
	}

	.error-banner {
		display: flex;
		gap: 1rem;
		align-items: center;
		justify-content: space-between;
		margin: 0;
		padding: 0.5rem 1rem;
		/* Redefined, so hovered buttons invert to white on red */
		--ink: white;
		--paper: var(--accent);
		background: var(--paper);
		color: var(--ink);
	}
</style>
