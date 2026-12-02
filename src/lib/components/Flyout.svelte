<script lang="ts">
	import type { Snippet } from 'svelte';
	import { placeFlyout } from '#lib/flyout';

	/** The row's entries, as buttons with `role="menuitem"`. Choosing one closes the flyout. */
	let { children }: { children: Snippet } = $props();

	const label = 'More actions';

	const id = $props.id();

	let trigger: HTMLButtonElement;
	let menu: HTMLDivElement;
	let open = $state(false);

	const entries = () => [...menu.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]:not(:disabled)')];
</script>

<!-- A fixed flyout would drift from its trigger as the page scrolls. Captured, since scroll events from <main> don't
     bubble up to the window. -->
<svelte:window
	onscrollcapture={() => {
		if (open) {
			menu.hidePopover();
		}
	}}
/>

<button
	bind:this={trigger}
	type="button"
	class="icon"
	aria-label={label}
	title={label}
	aria-haspopup="menu"
	aria-controls={id}
	aria-expanded={open}
	popovertarget={id}
>
	<svg viewBox="0 0 16 16" data-icon="more" aria-hidden="true">
		<path d="M3 8h.01M8 8h.01M13 8h.01" stroke-linecap="round" stroke-width="2.5" />
	</svg>
</button>

<!-- A native popover: it sits in the top layer, so the table can't clip it, and Esc or a click outside closes it -->
<!-- Placed from the trigger in script, since WebKitGTK doesn't support CSS anchor positioning reliably -->
<div
	bind:this={menu}
	{id}
	popover="auto"
	role="menu"
	tabindex="-1"
	onbeforetoggle={(event) => {
		if (event.newState === 'open') {
			const { clientWidth, clientHeight } = document.documentElement;

			Object.assign(menu.style, { top: '', bottom: '' }, placeFlyout(trigger.getBoundingClientRect(), { width: clientWidth, height: clientHeight }));
		}
	}}
	ontoggle={(event) => {
		open = event.newState === 'open';

		if (open) {
			entries()[0]?.focus();

			return;
		}

		// Only when focus was in the flyout, so a click outside keeps what it focused
		if (menu.contains(document.activeElement) || document.activeElement === document.body) {
			trigger.focus();
		}
	}}
	onclick={(event) => {
		if (event.target instanceof Element && event.target.closest('[role^="menuitem"]')) {
			trigger.focus();
			menu.hidePopover();
		}
	}}
	onkeydown={(event) => {
		const items = entries();
		const current = items.indexOf(document.activeElement as HTMLButtonElement);
		const next = {
			ArrowDown: current + 1,
			ArrowUp: current - 1,
			Home: 0,
			End: -1,
		}[event.key];

		if (event.key === 'Tab') {
			event.preventDefault();
			menu.hidePopover();
		} else if (next !== undefined && items.length) {
			event.preventDefault();
			items.at(next % items.length)?.focus();
		}
	}}
>
	{@render children()}
</div>

<style>
	/* The UA centres a popover in the window; the insets come from placeFlyout instead */
	[popover] {
		inset: auto;
		margin: 0;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		overflow: hidden;
		padding: 0;
		background: var(--paper);
		color: var(--ink);
		text-transform: var(--case);
	}

	[popover]:popover-open {
		display: flex;
		flex-direction: column;
	}

	/* Each entry is a full-width line of text */
	[popover] :global(button) {
		border: none;
		border-radius: 0;
		padding: 0 1ch;
		text-align: left;
		white-space: nowrap;
	}

	/* Inside the entry, since the flyout clips a ring around it */
	[popover] :global(button:focus-visible) {
		outline-offset: -2px;
	}

	/* Inverted while hovered like any button, unless the theme sets a highlight. The state is in :where(), so themes can
	   override it. */
	[popover] :global(button:where(:hover:not(:disabled))) {
		background: var(--highlight, var(--ink));
		color: var(--on-highlight, var(--paper));
	}
</style>
