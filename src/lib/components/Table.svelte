<script module lang="ts">
	export interface TableColumn<Key extends string> {
		key: Key;
		label: string;
		/** Tooltip on the heading, spelling out abbreviations. */
		hint: string;
		/** Right-aligned, so digits line up. */
		numeric?: boolean;
		/** Takes the width the others leave, truncating what doesn't fit. */
		grow?: boolean;
		/** Shown once per group: rows after the first leave it to screen readers. */
		grouped?: boolean;
	}

	export interface TableSort<Key extends string> {
		column: Key;
		ascending: boolean;
	}

	/** Ticks every key in `keys`, or unticks them all when each one already is, leaving other keys in `selected` alone. */
	export function toggleAll(selected: Set<string | number>, keys: (string | number)[]) {
		// Read once up front, since unticking the first key would otherwise make the rest look partly ticked
		const allSelected = keys.length > 0 && keys.every((key) => selected.has(key));

		for (const key of keys) {
			if (allSelected) {
				selected.delete(key);
			} else {
				selected.add(key);
			}
		}
	}
</script>

<script lang="ts" generics="Row, Key extends string">
	import type { Snippet } from 'svelte';
	import type { SvelteSet } from 'svelte/reactivity';

	let {
		label,
		columns,
		rows,
		key,
		group,
		selected,
		selectable = () => true,
		rowName,
		sort = $bindable(),
		cell,
		foot,
		actions,
		onopen,
		headTop = '0px',
	}: {
		/** The table's accessible name. */
		label: string;
		columns: TableColumn<Key>[];
		/** Every one is rendered, already filtered and sorted by `sort`. */
		rows: Row[];
		key: (row: Row) => string | number;
		/** Rows next to each other with the same group share their grouped cells. */
		group?: (row: Row) => unknown;
		/** The keys of the rows ticked in a first column of checkboxes, which shows only when this is set. */
		selected?: SvelteSet<string | number>;
		/** Whether a row has a checkbox. Select all ticks only those that do. */
		selectable?: (row: Row) => boolean;
		/** Names a row for its checkbox, such as by its item. */
		rowName?: (row: Row) => string;
		/** Set by clicking a heading: the same one flips the direction, another sorts ascending. Without it, the headings are
		 * plain text. */
		sort?: TableSort<Key>;
		cell: Snippet<[Row, Key]>;
		/** A footer row's cell in each column, such as a total. Without it, there's no footer. */
		foot?: Snippet<[Key]>;
		/** The last cell, which holds the flyout trigger. */
		actions?: Snippet<[Row]>;
		/** Run on a click anywhere in a row but on its controls and checkbox. Mouse only: a link in a cell does the same for
		 * the keyboard. */
		onopen?: (row: Row) => void;
		/** Where the heading row sticks while the rows scroll under it, such as below a pinned block. A CSS length. */
		headTop?: string;
	} = $props();

	const direction = $derived(sort?.ascending ? 'ascending' : 'descending');

	/** The rows shown that can be ticked, by key. */
	const selectableKeys = $derived(rows.filter(selectable).map(key));

	/** Whether every one of them is ticked, which the heading's checkbox shows and toggles. */
	const allSelected = $derived(
		selectableKeys.length > 0 && selectableKeys.every((rowKey) => selected?.has(rowKey)),
	);

	/** Whether the row at `index` belongs to the same group as the one at `other`. */
	const sameGroup = (index: number, other: number) =>
		group !== undefined && rows[other] !== undefined && group(rows[index] as Row) === group(rows[other]);
</script>

<table aria-label={label} style:--head-top={headTop}>
	<thead>
		<tr>
			{#if selected}
				<th>
					<input type="checkbox" aria-label="Select all" checked={allSelected} disabled={selectableKeys.length === 0} onchange={() => toggleAll(selected, selectableKeys)} />
				</th>
			{/if}
			{#each columns as column (column.key)}
				<th title={column.hint} class={{ numeric: column.numeric, grow: column.grow }} aria-sort={sort?.column === column.key ? direction : undefined}>
					{#if sort}
						<button type="button" class="plain sort" onclick={() => {
							sort = { column: column.key, ascending: sort?.column === column.key ? !sort.ascending : true };
						}}>
							{column.label}
							{#if sort.column === column.key}
								<span aria-hidden="true">{sort.ascending ? '↑' : '↓'}</span>
							{/if}
						</button>
					{:else}
						{column.label}
					{/if}
				</th>
			{/each}
			{#if actions}
				<th><span class="visually-hidden">Actions</span></th>
			{/if}
		</tr>
	</thead>
	<tbody>
		{#each rows as row, i (key(row))}
			{@const continued = sameGroup(i, i - 1)}
			<!-- Not from a control, its cell, or the end of a text selection -->
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
			<tr class={{ continues: sameGroup(i, i + 1), opens: onopen }} onclick={onopen && ((event) => {
				if (!((event.target as Element).closest('a, button, label, td:has(input)') || getSelection()?.toString())) {
					onopen(row);
				}
			})}>
				{#if selected}
					<td>
						{#if selectable(row)}
							<input type="checkbox" aria-label="Select {rowName?.(row) ?? 'row'}" checked={selected.has(key(row))} onchange={(event) => {
								if (event.currentTarget.checked) {
									selected.add(key(row));
								} else {
									selected.delete(key(row));
								}
							}} />
						{/if}
					</td>
				{/if}
				{#each columns as column (column.key)}
					<td class={{ numeric: column.numeric, grow: column.grow, grouped: column.grouped }}>
						{#if column.grouped && continued}
							<span class="visually-hidden">{@render cell(row, column.key)}</span>
						{:else}
							{@render cell(row, column.key)}
						{/if}
					</td>
				{/each}
				{#if actions}
					<td>
						<div class="buttons">
							{@render actions(row)}
						</div>
					</td>
				{/if}
			</tr>
		{/each}
	</tbody>
	{#if foot}
		<tfoot>
			<tr>
				{#if selected}
					<td></td>
				{/if}
				{#each columns as column (column.key)}
					<td class={{ numeric: column.numeric, grow: column.grow }}>{@render foot(column.key)}</td>
				{/each}
				{#if actions}
					<td></td>
				{/if}
			</tr>
		</tfoot>
	{/if}
</table>

<style>
	table {
		width: 100%;
		border-collapse: collapse;
		text-transform: var(--case);
	}

	th,
	td {
		padding: 0.25rem 1ch;
		text-align: left;
		white-space: nowrap;
	}

	/* Stuck at the top while the rows scroll under it, so sorting stays in reach. Above focused buttons in the rows, which
	   are lifted to 1. The line is a shadow, since a collapsed border stays behind in the table when its cell sticks.
	   Room for a focused sort button's outline, which sits 4px outside it, so it clears both lines by 3px like a focused
	   button in a row, with one more pixel below for the line inside the padding. */
	th {
		position: sticky;
		top: var(--head-top);
		z-index: 2;
		padding-block: calc(0.25rem + 3px) calc(0.25rem + 4px);
		background: var(--paper);
		box-shadow: inset 0 -1px currentColor;
		font-weight: 700;
	}

	/* A row of `-` characters: a 1ch-wide tile, mostly dash, repeated along the bottom edge */
	td {
		background: linear-gradient(to right, currentColor 60%, transparent 0) left bottom / 1ch 1px repeat-x;
		/* One more pixel below, since the line sits inside the padding, so a focused button is as far from it as from the row above */
		padding-bottom: calc(0.25rem + 1px);
		/* On the first line's baseline, where a cell has two */
		vertical-align: baseline;
	}

	/* Set apart by weight and the same solid line as under the head, which replaces the last row's dashed one */
	tfoot td {
		background: none;
		box-shadow: inset 0 1px currentColor;
		font-weight: 700;
	}

	/* Within a group, the shared cells drop their line, so they read as one cell spanning the group's rows */
	.continues td.grouped {
		background: none;
	}

	/* The outer columns sit on the content edges, so their text and buttons line up with the headings and bars */
	th:first-child,
	td:first-child {
		padding-left: 0;
	}

	th:last-child,
	td:last-child {
		padding-right: 0;
	}

	table:has(tfoot) tbody tr:last-child td {
		background: none;
	}

	/* Right-aligned, so digits line up */
	.numeric {
		text-align: right;
	}

	/* max-width: 0 stops a long value from widening the table, so it truncates instead of pushing out the actions */
	.grow {
		width: 100%;
	}

	td.grow {
		max-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	/* A cell snippet's lines, such as a title over its artist, each truncating on its own */
	td.grow :global(.line) {
		overflow: hidden;
		text-overflow: ellipsis;
	}

	tr.opens {
		cursor: pointer;
	}

	.sort {
		font-weight: inherit;
		text-transform: inherit;
	}

	.buttons {
		justify-content: flex-end;
		align-items: center;
	}
</style>
