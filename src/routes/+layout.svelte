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

<!-- Above the tabs, which sit right on the page. Never inverted: white on one red in both appearances, and a theme's
     .inverted tokens would outrank the banner's own. -->
{#if errors.message}
	<p class="error-banner" role="alert">
		{errors.message}
		<button type="button" class="icon" aria-label="Dismiss" title="Dismiss" onclick={errors.clear}>
			<svg viewBox="0 0 16 16" data-icon="close" aria-hidden="true">
				<path d="M4 4l8 8M12 4l-8 8" />
			</svg>
		</button>
	</p>
{/if}

<!-- Inverted with Settings, so the bar takes the inverted page's colours -->
<nav class:inverted>
	{#each tabs as [path, label] (path)}
		<button type="button" class="plain"
			aria-current={pathname === path ? 'page' : undefined}
			onclick={() => pathname !== path && goto(path)}
		>{label}</button>
	{/each}
</nav>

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
	/* Inset like <main>'s content, so the tabs line up with it and their focus rings stay on screen */
	nav {
		display: flex;
		gap: 2ch;
		padding: 0.5rem 1rem 0;
		background: var(--paper);
		color: var(--ink);
	}

	/* The size of the year headings. Idle tabs are muted; hovered and active ones are ink. */
	nav button {
		position: relative;
		padding-block: 0.25rem 0.5rem;
		color: var(--muted);
		font-size: 1.25rem;
		white-space: nowrap;
	}

	/* Over the global pressed fill, which the scoping class outranks. States go in :where(), so themes can override them. */
	nav button:where([aria-current="page"], :hover) {
		background: none;
		color: var(--ink);
	}

	/* The active tab's underline, a rounded bar along its bottom edge */
	nav button:where([aria-current="page"])::after {
		content: "";
		position: absolute;
		inset: auto 0 0;
		height: 3px;
		border-radius: 3px;
		background: var(--indigo);
	}

	/* Settings sits at the right edge */
	nav button:where(:last-child) {
		margin-left: auto;
	}

	/* The only part that scrolls. --gutter is its padding, which the pages' pinned filters reach over. Positioned, so
	   absolutely positioned content, such as visually hidden text far down a table, sits in it and scrolls with it,
	   rather than overflowing the window and scrolling the bars away with the page. Isolated, so the pinned filters'
	   z-index stays inside it and can't paint over a focused tab's ring, which reaches just below the nav. */
	main {
		--gutter: 1rem;
		position: relative;
		isolation: isolate;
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
