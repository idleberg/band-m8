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
	import { network } from '#lib/network.svelte';
	import { syncing } from '#lib/syncing.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	const columns: TableColumn<MerchColumn>[] = [
		{ key: 'band', label: 'Band', grouped: true },
		{ key: 'title', label: 'Title', grow: true, grouped: true },
		{ key: 'album', label: 'Album', grouped: true },
		{ key: 'origin', label: 'Ships from', grouped: true },
		{ key: 'option', label: 'Option' },
		{ key: 'sku', label: 'SKU' },
		{ key: 'available', label: 'Available', numeric: true },
		{ key: 'sold', label: 'Sold', numeric: true },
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
	let options = $state<Awaited<ReturnType<typeof merchFilterOptions>>>({ bands: [], origins: [] });

	/** The row and field the edit dialog is open for. */
	let editing = $state<{ row: MerchRow; field: 'stock' | 'sku' } | null>(null);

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
<div class="pinned">
	<div class="buttons toolbar">
		{#if !network.online}
			<span class="muted">Offline: syncing needs a connection</span>
		{:else if syncing.running}
			<span class="muted">syncing…</span>
		{/if}
		<button type="button" disabled={syncing.disabled} onclick={() => syncing.run()}>Sync</button>
	</div>

	<search class="filters">
		<input type="search" spellcheck="false" aria-label="Search merch" placeholder="Search merch" bind:value={filters.search} />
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
	</search>

	<div class="count">
		<p role="status">{formatNumber(rows.length)} {rows.length === 1 ? 'row' : 'rows'}{#if filters.packageId !== undefined} of one merch item{/if}</p>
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
>
	{#snippet cell(row, column)}
		{#if column === 'band'}
			{row.band}
		{:else if column === 'title'}
			{row.title}
		{:else if column === 'album'}
			{row.album_title}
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
	   Sticky offsets count from inside that padding, hence the negative top. Above focused buttons in the rows, which are
	   lifted to 1. */
	.pinned {
		position: sticky;
		top: calc(-1 * var(--gutter));
		z-index: 2;
		margin: calc(-1 * var(--gutter)) calc(-1 * var(--gutter)) 0;
		padding: var(--gutter) var(--gutter) 0.5rem;
		background: var(--paper);
	}

	.toolbar {
		justify-content: flex-end;
	}

	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 2ch;
		margin-block: 1rem;
	}

	label {
		display: flex;
		gap: 1ch;
		align-items: baseline;
		text-transform: var(--case);
	}

	input {
		width: 24ch;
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
