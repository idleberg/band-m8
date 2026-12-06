<script lang="ts">
	import { listen } from '@tauri-apps/api/event';
	import { getCurrentWindow } from '@tauri-apps/api/window';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Palette from '#lib/components/Palette.svelte';
	import StatusBar from '#lib/components/StatusBar.svelte';
	import UpdateBanner from '#lib/components/UpdateBanner.svelte';
	import Welcome from '#lib/components/Welcome.svelte';
	import { backUp, db } from '#lib/db';
	import { errors } from '#lib/errors.svelte';
	import { openOrders } from '#lib/orders';
	import { demo, session, setDemo } from '#lib/session';
	import { syncing } from '#lib/syncing.svelte';
	import { toast } from '#lib/toast.svelte';
	import { updates } from '#lib/updates.svelte';
	import { afterNavigate, goto, onNavigate } from '$app/navigation';
	import { page } from '$app/state';

	let { children } = $props();

	/** The built app launches at tauri://localhost, a custom scheme, whose URL has an empty path rather than "/" */
	const pathname = $derived(page.url.pathname || '/');

	/** The tab marked current: an order, or its stickers or receipts, belong to Orders, so their pages keep that tab
	 * underlined. */
	const tab = $derived(['/order', '/sticker', '/receipts'].includes(pathname) ? '/' : pathname);

	/** The first launch: nothing ever synced, and either nothing connected or the first sync running, so the tabs and
	 * status bar have nothing to show. */
	const welcome = $derived(!syncing.lastCheck && (!session.connected || syncing.task === 'sync'));

	const tabs = [
		['/', 'Orders'],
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

	// The dock badge counts open orders, and follows every change to the data, with the window hidden too. None at 0.
	$effect(() => {
		syncing.version;
		openOrders(db)
			.then((open) => getCurrentWindow().setBadgeCount(open || undefined))
			.catch(errors.report);
	});

	// A clicked notification about new orders, once Rust brought the window forward: the order's page, or the Orders tab
	// for the summary
	listen<number | null>('open-orders', ({ payload }) => goto(payload ? `/order?id=${payload}` : '/')).catch(
		errors.report,
	);

	/** Where the underline was before a navigation, so the new one can slide in from there */
	let from: DOMRect | undefined;

	onNavigate(() => {
		from = document.querySelector('nav .underline')?.getBoundingClientRect();
	});

	// Starts on the old tab and slides home. Only the transform moves, which the compositor runs by itself, so the new
	// page's rendering can't stall it. Skipped with reduced motion, and the underline just jumps.
	afterNavigate(() => {
		const to = document.querySelector('nav .underline');

		if (!(from && to ) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return;
		}

		const { left, width } = to.getBoundingClientRect();

		to.animate(
			[{ transform: `translateX(${from.left - left}px) scaleX(${from.width / width})` }, { transform: 'none' }],
			{ duration: 250, easing: 'ease' },
		);
	});
</script>

<!-- With Tauri's file drop off, a dropped file would otherwise open in the window. ⌘K / Ctrl+K focus the page's
     search, but not over a dialog, which holds focus of its own. -->
<svelte:window
	ondragover={(event) => event.dataTransfer?.types.includes('Files') && event.preventDefault()}
	ondrop={(event) => event.dataTransfer?.types.includes('Files') && event.preventDefault()}
	onkeydown={(event) => {
		const mac = navigator.userAgent.includes('Mac');
		const search = document.querySelector<HTMLInputElement>('main input[type="search"]');

		if ((mac ? event.metaKey : event.ctrlKey) && event.key.toLowerCase() === 'k' && search && !document.querySelector('dialog[open]')) {
			event.preventDefault();
			search.focus();
			search.select();
		}
	}}
/>

<!-- Topmost, on every page, while the app runs on the sample data. Near-black on one yellow in both appearances. -->
{#if demo}
	<aside class="demo-banner" role="status">
		<span>Demo mode: sample data, and nothing is sent to Bandcamp</span>
		<div class="buttons">
			<button type="button" onclick={() => setDemo(false)}>Exit demo</button>
		</div>
	</aside>
{/if}

<!-- Above the tabs, which sit right on the page. White on one red in both appearances. -->
{#if errors.message}
	<p class="error-banner" role="alert">
		{errors.message}
		<button type="button" class="icon" aria-label="Dismiss" title="Dismiss" onclick={errors.clear}>
			<Icon name="x" />
		</button>
	</p>
{/if}

{#if welcome}
	<Welcome />
{:else}
	<nav>
		{#each tabs as [path, label] (path)}
			<button type="button" class="plain"
				aria-current={tab === path ? 'page' : undefined}
				onclick={() => pathname !== path && goto(path, { reset: false })}
			>{label}{#if tab === path}<span class="underline"></span>{/if}</button>
		{/each}
	</nav>

	<UpdateBanner />

	<main>
		{@render children()}
	</main>

	<StatusBar />
{/if}

<!-- Opened with ⌘P / Ctrl+P from any tab, or ⇧⌘P / Ctrl+Shift+P for the commands -->
{#if !welcome}
	<Palette />
{/if}

<!-- Asks before a destructive action, one question at a time -->
<ConfirmDialog />

<!-- Always in the page, so screen readers announce a new message -->
<p class="toast" role="status" hidden={!toast.message}>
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
		padding: 0.25rem 0 0.5rem;
		border-inline-width: 0;
		color: var(--muted);
		font-size: 1.25rem;
		white-space: nowrap;
	}

	/* Over the global pressed fill, which the scoping class outranks. States go in :where(), so themes can override them. */
	nav button:where([aria-current="page"], :hover) {
		background: none;
		color: var(--ink);
	}

	/* The active tab's underline, a rounded bar along its bottom edge. Scaled from its left edge as it slides in. */
	.underline {
		position: absolute;
		inset: auto 0 0;
		height: 3px;
		border-radius: 3px;
		background: var(--indigo);
		transform-origin: left;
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

	.demo-banner {
		display: flex;
		gap: 1rem;
		align-items: center;
		justify-content: space-between;
		padding: 0.5rem 1rem;
		/* Redefined, so the text and tint are near-black on yellow */
		--ink: var(--on-demo);
		--paper: var(--demo);
		background: var(--paper);
		color: var(--ink);
		text-transform: var(--case);
	}

	.error-banner {
		display: flex;
		gap: 1rem;
		align-items: center;
		justify-content: space-between;
		margin: 0;
		padding: 0.5rem 1rem;
		/* Selectable, so an error can be copied into a bug report */
		-webkit-user-select: text;
		/* Redefined, so the text and tint are white on red */
		--ink: white;
		--paper: var(--accent);
		background: var(--paper);
		color: var(--ink);
	}
</style>
