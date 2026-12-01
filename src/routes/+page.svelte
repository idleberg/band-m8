<script lang="ts">
	import Flyout from '#lib/components/Flyout.svelte';
	import Table, { type TableColumn } from '#lib/components/Table.svelte';
	import { db } from '#lib/db';
	import { errors } from '#lib/errors.svelte';
	import { formatDate, formatMoney, formatNumber } from '#lib/format';
	import { network } from '#lib/network.svelte';
	import {
		defaultSort,
		type Filters,
		filterOptions,
		listOrderItems,
		type OrderRow,
		type PaymentState,
		type SortColumn,
	} from '#lib/orders';
	import { syncing } from '#lib/syncing.svelte';
	import { toast } from '#lib/toast.svelte';

	const columns: TableColumn<SortColumn>[] = [
		{ key: 'date', label: 'Date', grouped: true },
		{ key: 'band', label: 'Band', grouped: true },
		{ key: 'buyer', label: 'Buyer', grouped: true },
		{ key: 'item', label: 'Item', grow: true },
		{ key: 'quantity', label: 'Qty', numeric: true },
		{ key: 'amount', label: 'Amount', numeric: true },
		{ key: 'payment', label: 'Payment', grouped: true },
		{ key: 'country', label: 'Ship to', grouped: true },
		{ key: 'shipped', label: 'Shipped' },
	];

	const paymentStates: PaymentState[] = ['pending', 'paid', 'failed', 'refunded'];

	/** Opens on the work still to do. */
	let filters = $state<Filters>({ shipped: false });
	let sort = $state(defaultSort);
	let rows = $state<OrderRow[]>([]);
	let options = $state<Awaited<ReturnType<typeof filterOptions>>>({ bands: [], countries: [] });

	/** Counts queries, so an answer that arrives after a newer query's is dropped. */
	let latest = 0;

	$effect(() => {
		const query = $state.snapshot(filters);
		const order = $state.snapshot(sort);
		latest += 1;
		const current = latest;

		// biome-ignore lint/suspicious/noUnusedExpressions: read so the rows reload after each sync
		syncing.version;

		listOrderItems(db, query, order)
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

		filterOptions(db)
			.then((loaded) => {
				options = loaded;
			})
			.catch(errors.report);
	});

	async function copy(text: string, what: string) {
		try {
			await navigator.clipboard.writeText(text);
		} catch (e) {
			errors.report(e);

			return;
		}

		toast.show(`${what} copied to clipboard`);
	}

	const address = (row: OrderRow) =>
		[
			row.ship_to_name,
			row.ship_to_street,
			row.ship_to_street_2,
			[row.ship_to_zip, row.ship_to_city].filter(Boolean).join(' '),
			row.ship_to_state,
			row.ship_to_country,
		]
			.filter(Boolean)
			.join('\n');
</script>

<div class="toolbar">
	<h1>Orders</h1>
	<div class="buttons">
		{#if !network.online}
			<span class="muted">Offline: syncing needs a connection</span>
		{:else if syncing.running}
			<span class="muted">syncing…</span>
		{/if}
		<button type="button" disabled={syncing.disabled} onclick={() => syncing.run()}>Sync</button>
	</div>
</div>

<search class="filters">
	<label>
		Table search
		<input type="search" spellcheck="false" bind:value={filters.search} />
	</label>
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
		Payment
		<select bind:value={filters.paymentState}>
			<option value={undefined}>All</option>
			{#each paymentStates as state (state)}
				<option value={state}>{state}</option>
			{/each}
		</select>
	</label>
	<label>
		Shipped
		<select bind:value={filters.shipped}>
			<option value={undefined}>All</option>
			<option value={false}>Unshipped</option>
			<option value={true}>Shipped</option>
		</select>
	</label>
	<label>
		From
		<input type="date" bind:value={filters.from} />
	</label>
	<label>
		To
		<input type="date" bind:value={filters.to} />
	</label>
	<label>
		Ship to
		<select bind:value={filters.country}>
			<option value={undefined}>All</option>
			{#each options.countries as country (country.code)}
				<option value={country.code}>{country.name}</option>
			{/each}
		</select>
	</label>
</search>

<p class="count" role="status">{formatNumber(rows.length)} order {rows.length === 1 ? 'item' : 'items'}</p>

<Table label="Orders" {columns} {rows} key={(row) => row.sale_item_id} group={(row) => row.payment_id} bind:sort>
	{#snippet cell(row, column)}
		{#if column === 'date'}
			{formatDate(row.order_date)}
		{:else if column === 'band'}
			{row.band}
		{:else if column === 'buyer'}
			{row.buyer_name}
		{:else if column === 'item'}
			{row.item_name}{#if row.option}<span class="muted"> ({row.option})</span>{/if}
		{:else if column === 'quantity'}
			{formatNumber(row.quantity)}
		{:else if column === 'amount'}
			{formatMoney(row.order_total, row.currency)}
		{:else if column === 'payment'}
			{row.payment_state}
		{:else if column === 'country'}
			{row.ship_to_country}
		{:else if column === 'shipped'}
			{row.ship_date ? formatDate(row.ship_date) : 'no'}
		{/if}
	{/snippet}
	{#snippet actions(row)}
		<Flyout>
			<button type="button" role="menuitem" onclick={() => copy(row.buyer_email, 'Buyer email')}>Copy buyer email</button>
			<button type="button" role="menuitem" onclick={() => copy(address(row), 'Address')}>Copy address</button>
		</Flyout>
	{/snippet}
</Table>

<style>
	.toolbar {
		display: flex;
		flex-wrap: wrap;
		gap: 1ch;
		align-items: baseline;
		justify-content: space-between;
	}

	h1 {
		margin: 0;
		font-size: 1.25rem;
		text-transform: var(--case);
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
		border: none;
		border-bottom: 1px solid currentColor;
		padding: 0;
		background: none;
	}

	input[type="search"] {
		width: 24ch;
	}

	.count {
		margin: 0 0 0.5rem;
		color: var(--muted);
	}

	.muted {
		color: var(--muted);
	}
</style>
