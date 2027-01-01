<script lang="ts">
	import { invoke } from '@tauri-apps/api/core';
	import { appearance } from '#lib/appearance.svelte';
	import { copy } from '#lib/clipboard';
	import OrderExportDialog from '#lib/components/OrderExportDialog.svelte';
	import ShipmentDialog, { type ShippingOrder } from '#lib/components/ShipmentDialog.svelte';
	import { db } from '#lib/db';
	import { errors } from '#lib/errors.svelte';
	import { listOrderItems, shippingAddress } from '#lib/orders';
	import { type Command, Palette, type PaletteEntry, ran } from '#lib/palette';
	import { syncing } from '#lib/syncing.svelte';
	import { goto } from '$app/navigation';

	interface Action {
		label: string;
		run: () => unknown;
	}

	const id = $props.id();
	const palette = new Palette();

	let dialog: HTMLDialogElement;
	let input = $state('');
	let active = $state(0);

	/** The subject whose palette actions are listed, after Tab. */
	let subject = $state<PaletteEntry | null>(null);

	/** The order "Mark shipped" opened the shipment dialog for. */
	let shipping = $state<ShippingOrder[] | null>(null);

	/** Whether "Export orders" opened the export dialog. */
	let exporting = $state(false);

	/** Bumped once the palette is rebuilt, which can find other entries for the same input. */
	let loads = $state(0);

	/** The commands run last, newest first. */
	let history = $state<Command[]>(JSON.parse(localStorage.getItem('command-history') ?? '[]'));

	const results = $derived.by(() => {
		// biome-ignore lint/suspicious/noUnusedExpressions: read so the results follow a rebuilt palette
		loads;

		return palette.search(input, history);
	});
	const actions = $derived(subject ? actionsOf(subject) : []);
	const count = $derived(subject ? actions.length : results.length);

	// Rebuilt after every sync, order check and edit, which all bump the version, and once at launch
	$effect(() => {
		// biome-ignore lint/suspicious/noUnusedExpressions: read so the palette is rebuilt after each change
		syncing.version;

		palette
			.load(db)
			.then(() => {
				loads += 1;

				// A rebuild can shorten the list under the active option
				active = 0;
			})
			.catch(errors.report);
	});

	const commandRuns: Record<Command, () => unknown> = {
		sync: () => syncing.run(),
		fullResync: () => syncing.run({ full: true }),
		orders: () => goto('/'),
		merch: () => goto('/merch'),
		settings: () => goto('/settings'),
		appearance: () => appearance.toggle(),
		exportOrders: () => {
			exporting = true;
		},
	};

	/** An order item of the order, for what only the database has, such as the address. */
	async function orderItem(paymentId: number) {
		const [found] = await listOrderItems(db, { paymentId });

		if (!found) {
			throw new Error(`Order ${paymentId} is no longer in the database`);
		}

		return found;
	}

	/** What can be done to an entry, its default action first. */
	function actionsOf(entry: PaletteEntry): Action[] {
		switch (entry.kind) {
			case 'order':
				return [
					{ label: 'Open', run: () => goto(`/order?id=${entry.paymentId}`) },
					{
						label: 'Mark shipped',
						run: () => {
							shipping = [{ paymentId: entry.paymentId, name: `${entry.buyer}'s order` }];
						},
					},
					{
						label: 'Copy buyer email',
						run: async () => copy((await orderItem(entry.paymentId)).buyer_email, 'Buyer email'),
					},
					{
						label: 'Copy address',
						run: async () => copy(shippingAddress(await orderItem(entry.paymentId)), 'Address'),
					},
				];
			case 'merch':
				return [{ label: 'Open', run: () => goto(`/merch?item=${entry.packageId}`) }];
			case 'band':
				return [
					{ label: 'Open orders', run: () => goto(`/?band=${entry.bandId}`) },
					{ label: 'Open merch', run: () => goto(`/merch?band=${entry.bandId}`) },
					{
						label: 'Open on bandcamp.com',
						run: () => invoke('plugin:opener|open_url', { url: `https://${entry.subdomain}.bandcamp.com` }),
					},
				];
			default:
				return [{ label: entry.text, run: commandRuns[entry.command] }];
		}
	}

	/** Opens with `typed` in the field, such as the `>` that limits it to commands. */
	export function open(typed = '') {
		input = typed;
		active = 0;
		subject = null;
		dialog.showModal();
	}

	/** Closes first, so focus is back where it was before an action opens a dialog or another page. Remembers what was
	 * picked for what was typed, and the commands run. */
	async function pick(entry: PaletteEntry, action: Action) {
		const typed = input;

		dialog.close();

		if (entry.kind === 'command') {
			history = ran(history, entry.command);
			localStorage.setItem('command-history', JSON.stringify(history));
		}

		try {
			await palette.learn(db, typed, entry);
			await action.run();
		} catch (e) {
			errors.report(e);
		}
	}

	function choose(index: number) {
		if (subject) {
			const action = actions[index];

			if (action) {
				pick(subject, action);
			}

			return;
		}

		const result = results[index];
		const action = result && actionsOf(result.entry)[0];

		if (result && action) {
			pick(result.entry, action);
		}
	}

	function keydown(event: KeyboardEvent) {
		const result = results[active];

		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			active = (active + (event.key === 'ArrowDown' ? 1 : -1) + count) % Math.max(count, 1);
		} else if (event.key === 'Enter') {
			event.preventDefault();
			choose(active);
		} else if (event.key === 'Tab' && !event.shiftKey && !subject && result && result.entry.kind !== 'command') {
			// A command has no other actions, so Tab moves on as usual
			event.preventDefault();
			subject = result.entry;
			active = 0;
		} else if ((event.key === 'Escape' || (event.key === 'Tab' && event.shiftKey)) && subject) {
			// Back to the results, rather than closing the palette
			event.preventDefault();
			subject = null;
			active = 0;
		} else if (event.key === 'Tab' && subject) {
			// The actions are the last step: focus stays in the field
			event.preventDefault();
		}
	}

	/** Runs of marked and unmarked characters, so a match reads as one `<mark>`. Positions count code points. */
	function segments(text: string, marks: number[]) {
		const marked = new Set(marks);
		const runs: { text: string; marked: boolean }[] = [];

		for (const [i, character] of Array.from(text).entries()) {
			const last = runs.at(-1);

			if (last?.marked === marked.has(i)) {
				last.text += character;
			} else {
				runs.push({ text: character, marked: marked.has(i) });
			}
		}

		return runs;
	}

	/** ⌘ on macOS, Ctrl elsewhere, as in VS Code */
	const mac = navigator.userAgent.includes('Mac');

	// Keeps the active option in view as the arrow keys move it
	$effect(() => {
		document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: 'nearest' });
	});
</script>

<!-- VS Code's shortcuts: ⇧⌘P / Ctrl+Shift+P opens the commands, ⌘P / Ctrl+P everything. Not over another dialog,
     which holds focus of its own. -->
<svelte:window
	onkeydown={(event) => {
		if ((mac ? event.metaKey : event.ctrlKey) && event.key.toLowerCase() === 'p' && !document.querySelector('dialog[open]')) {
			event.preventDefault();
			open(event.shiftKey ? '>' : '');
		}
	}}
/>

<!-- A modal: focus stays inside, Esc or a press outside closes it, and the page behind is inert -->
<dialog
	bind:this={dialog}
	class="palette"
	aria-label="Palette"
	onmousedown={(event) => {
		// The backdrop's events target the dialog itself. Not on click, which a text selection dragged out of the field fires too.
		if (event.target === dialog) {
			// Keeps the focus that closing restores
			event.preventDefault();
			dialog.close();
		}
	}}
>
	<input
		type="text"
		role="combobox"
		aria-label={subject ? `Actions for ${subject.text}` : 'Find an order, merch item, band or command'}
		aria-expanded="true"
		aria-controls="{id}-listbox"
		aria-autocomplete="list"
		aria-activedescendant={count > 0 ? `${id}-option-${active}` : undefined}
		spellcheck="false"
		autocomplete="off"
		placeholder="> command   o: order   m: merch   b: band"
		bind:value={input}
		oninput={() => {
			active = 0;
			subject = null;
		}}
		onkeydown={keydown}
	/>

	{#if subject}
		<p class="subject">{subject.text}</p>
	{/if}

	<div id="{id}-listbox" class="listbox" role="listbox" aria-label={subject ? 'Actions' : 'Results'}>
		{#if subject}
			{#each actions as action, i (action.label)}
				<!-- The combobox keeps focus and handles the keyboard, pointing at the active option (ARIA 1.2) -->
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<!-- biome-ignore lint/a11y/useKeyWithClickEvents: the combobox handles the keyboard -->
				<div id="{id}-option-{i}" class="option" role="option" tabindex="-1" aria-selected={i === active} onclick={() => choose(i)}>
					{action.label}
				</div>
			{/each}
		{:else}
			{#each results as result, i (result.entry.key)}
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<!-- biome-ignore lint/a11y/useKeyWithClickEvents: the combobox handles the keyboard -->
				<div
					id="{id}-option-{i}"
					class={['option', { divided: !result.recent && results[i - 1]?.recent }]}
					role="option"
					tabindex="-1"
					aria-selected={i === active}
					onclick={() => choose(i)}
				>
					<span class="kind">{result.entry.kind}</span>
					<span class="text">
						{#each segments(result.entry.text, result.marks) as run, j (j)}{#if run.marked}<mark>{run.text}</mark>{:else}{run.text}{/if}{/each}
					</span>
				</div>
			{/each}
		{/if}
	</div>

	<p class="visually-hidden" role="status">
		{count} {subject ? 'action' : 'result'}{count === 1 ? '' : 's'}
	</p>
</dialog>

{#if shipping}
	<ShipmentDialog orders={shipping} onclose={() => {
		shipping = null;
	}} />
{/if}

{#if exporting}
	<OrderExportDialog onclose={() => {
		exporting = false;
	}} />
{/if}

<style>
	dialog {
		width: min(72ch, calc(100vw - 4rem));
		margin-top: 15vh;
		border: 1px solid currentColor;
		padding: 0;

		/* Only the list scrolls: a modal dialog scrolls itself by default, here for the status' margin */
		overflow: hidden;
		background: var(--paper);
		color: var(--ink);
		text-transform: var(--case);
	}

	input {
		box-sizing: border-box;
		width: 100%;
		border: none;
		border-bottom: 1px solid currentColor;
		padding: 0.5rem 1ch;
		background: none;
		font: inherit;
		color: inherit;
	}

	/* The field holds focus while the palette is open, so the caret is indicator enough and the line stays 1px */
	input:focus-visible {
		outline: none;
	}

	.subject {
		margin: 0;
		padding: 0.25rem 1ch;
		font-weight: 700;
	}

	.listbox {
		max-height: 50vh;
		overflow-y: auto;
	}

	/* A plain ink bar from the input's line down, instead of the inset native one */
	.listbox::-webkit-scrollbar {
		width: 1ch;
	}

	/* The paper border keeps the bar apart from the active option */
	.listbox::-webkit-scrollbar-thumb {
		border-left: 1px solid var(--paper);
		background: var(--ink);
	}

	.option {
		display: flex;
		gap: 2ch;
		padding: 0.25rem 1ch;
		cursor: default;
		white-space: nowrap;
	}

	/* Divides the commands run recently from the rest */
	.divided {
		border-top: 1px solid currentColor;
	}

	/* The active option is inverted, like the active tab */
	.option[aria-selected="true"] {
		background: var(--ink);
		color: var(--paper);
	}

	.kind {
		flex: none;
		width: 8ch;
	}

	.text {
		overflow: hidden;
		text-overflow: ellipsis;
	}

	/* Matched characters: bold and underlined, so they stand out without a colour of their own */
	mark {
		background: none;
		color: inherit;
		font-weight: 700;
		text-decoration: underline;
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
