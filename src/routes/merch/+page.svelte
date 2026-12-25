<script lang="ts">
	import Flyout from '#lib/components/Flyout.svelte';
	import MerchDialog from '#lib/components/MerchDialog.svelte';
	import Table, { type TableColumn } from '#lib/components/Table.svelte';
	import { db } from '#lib/db';
	import { errors } from '#lib/errors.svelte';
	import { formatNumber } from '#lib/format';
	import {
		defaultMerchSort,
		listMerch,
		type MerchColumn,
		type MerchFilters,
		type MerchRow,
		merchFilterOptions,
	} from '#lib/merch';
	import { syncing } from '#lib/syncing.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	const allColumns: TableColumn<MerchColumn>[] = [
		{ key: 'band', label: 'Band', hint: 'Band the merch belongs to', grouped: true },
		{ key: 'title', label: 'Title', hint: 'Merch title', grow: true, grouped: true },
		{ key: 'origin', label: 'Ships from', hint: 'Where the item ships from', grouped: true },
		{ key: 'option', label: 'Option', hint: 'Size, color or other variant' },
		{ key: 'sku', label: 'SKU', hint: 'Stock keeping unit' },
		{ key: 'available', label: 'Available', hint: 'Units in stock', numeric: true },
		{ key: 'sold', label: 'Sold', hint: 'Units sold', numeric: true },
	];

	/** Every row, or the merch item or band the palette opened. */
	function opened(params: Pick<URLSearchParams, 'get'>): MerchFilters {
		const item = params.get('item');
		const band = params.get('band');

		if (item) {
			return { packageId: Number(item) };
		}

		return band ? { bandId: Number(band) } : {};
	}

	let filters = $state<MerchFilters>(opened(page.url.searchParams));

	// The palette opens another merch item on this same page, which doesn't mount it again
	$effect(() => {
		filters = opened(page.url.searchParams);
	});

	let sort = $state(defaultMerchSort);
	let rows = $state<MerchRow[]>([]);

	/** Without any options in the rows shown, that column would be empty. */
	const columns = $derived(rows.some((row) => row.option) ? allColumns : allColumns.filter((column) => column.key !== 'option'));

	let options = $state<Awaited<ReturnType<typeof merchFilterOptions>>>({ bands: [], origins: [] });

	/** The row and field the edit dialog is open for. */
	let editing = $state<{ row: MerchRow; field: 'stock' | 'sku' } | null>(null);

	/** The pinned block's height, which the table's heading row sticks below. */
	let pinnedHeight = $state(0);

	/** Unlimited rows add nothing to `available`, but the total is then only a lower bound. */
	const total = $derived({
		available: rows.reduce((sum, row) => sum + (row.available ?? 0), 0),
		sold: rows.reduce((sum, row) => sum + row.sold, 0),
		unlimited: rows.some((row) => row.available === null),
	});

	/** Counts queries, so an answer that arrives after a newer query's is dropped. */
	let latest = 0;

	$effect(() => {
		const query = $state.snapshot(filters);
		const order = $state.snapshot(sort);
		latest += 1;
		const current = latest;

		// biome-ignore lint/suspicious/noUnusedExpressions: read so the rows reload after each sync
		syncing.version;

		listMerch(db, query, order)
			.then((loaded) => {
				if (current === latest) {
					rows = loaded;
				}
			})
			.catch(errors.report);
	});

	$effect(() => {
		// biome-ignore lint/suspicious/noUnusedExpressions: read so the choices reload after each sync
		syncing.version;

		merchFilterOptions(db)
			.then((loaded) => {
				options = loaded;
			})
			.catch(errors.report);
	});
</script>

<!-- The active tab shows the name already -->
<h1 class="visually-hidden">Merch</h1>

<!-- Pinned above the table while it scrolls -->
<div class="pinned" bind:offsetHeight={pinnedHeight}>
	<search class="filters">
		<input type="search" spellcheck="false" aria-label="Search merch" placeholder="Search merch" bind:value={filters.search} />
		<div class="selects">
			<label>
				Band
				<select bind:value={filters.bandId}>
					<option value={undefined}>All</option>
					{#each options.bands as band (band.band_id)}
						<option value={band.band_id}>{band.name}</option>
					{/each}
				</select>
			</label>
			<label>
				Ships from
				<select bind:value={filters.originId}>
					<option value={undefined}>All</option>
					{#each options.origins as origin (origin.origin_id)}
						<option value={origin.origin_id}>{origin.name}</option>
					{/each}
				</select>
			</label>
			<label>
				Stock
				<select bind:value={filters.inStock}>
					<option value={undefined}>All</option>
					<option value={true}>In stock</option>
					<option value={false}>Sold out</option>
				</select>
			</label>
		</div>
	</search>

	<div class="count">
		<p role="status">{formatNumber(rows.length)} {rows.length === 1 ? 'row' : 'rows'}{#if filters.packageId !== undefined}{' '}of one merch item{/if}</p>
		{#if filters.packageId !== undefined}
			<button type="button" onclick={() => goto('/merch')}>Show all</button>
		{/if}
	</div>
</div>

<Table
	label="Merch"
	{columns}
	{rows}
	key={(row) => `${row.origin_id}:${row.package_id}:${row.option_id}`}
	group={(row) => `${row.origin_id}:${row.package_id}`}
	bind:sort
	headTop="calc({pinnedHeight}px - var(--gutter))"
>
	{#snippet cell(row, column)}
		{#if column === 'band'}
			{row.band}
		{:else if column === 'title'}
			<div class="line">{row.title}</div>
			{#if row.album_title}
				<div class="line muted">{row.album_title}</div>
			{/if}
		{:else if column === 'origin'}
			{row.origin}
		{:else if column === 'option'}
			{row.option}
		{:else if column === 'sku'}
			{row.sku}
		{:else if column === 'available'}
			{row.available === null ? 'unlimited' : formatNumber(row.available)}
		{:else if column === 'sold'}
			{formatNumber(row.sold)}
		{/if}
	{/snippet}
	{#snippet foot(column)}
		{#if column === 'band'}
			Total
		{:else if column === 'available'}
			{formatNumber(total.available)}{total.unlimited ? '+' : ''}
		{:else if column === 'sold'}
			{formatNumber(total.sold)}
		{/if}
	{/snippet}
	{#snippet actions(row)}
		<Flyout>
			<button type="button" role="menuitem" onclick={() => {
				editing = { row, field: 'stock' };
			}}>Edit stock</button>
			<button type="button" role="menuitem" onclick={() => {
				editing = { row, field: 'sku' };
			}}>Edit SKU</button>
		</Flyout>
	{/snippet}
</Table>

{#if editing}
	<MerchDialog row={editing.row} field={editing.field} onclose={() => {
		editing = null;
	}} />
{/if}

<style>
	/* Over <main>'s padding, so it sits flush with the top and covers the rows right up to the edges as they scroll under.
	   Sticky offsets count from inside that padding, hence the negative top. Above the table's heading row, at 2, which
	   comes later and would otherwise slide over it as the table scrolls away. */
	.pinned {
		position: sticky;
		top: calc(-1 * var(--gutter));
		z-index: 3;
		margin: calc(-1 * var(--gutter)) calc(-1 * var(--gutter)) 0;
		padding: var(--gutter) var(--gutter) 0.5rem;
		background: var(--paper);
	}

	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 2ch;
		margin: 0 0 1rem;
	}

	.selects {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 2ch;
	}

	label {
		display: flex;
		gap: 1ch;
		align-items: baseline;
		text-transform: var(--case);
	}

	input {
		flex: 1 1 24ch;
		border: none;
		border-bottom: 1px solid currentColor;
		padding: 0;
		background: none;
	}

	.count {
		display: flex;
		gap: 2ch;
		align-items: baseline;
	}

	.count p {
		margin: 0;
		color: var(--muted);
	}

	.muted {
		color: var(--muted);
	}
</style>
