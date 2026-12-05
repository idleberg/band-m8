<script module lang="ts">
	import type { Order } from '#lib/orders';

	/** A page on the way to this one. The last crumb is this page, so its address goes unused. */
	export type Crumb = { label: string; href?: string };

	/** An order's crumb, named for its buyer once it has loaded. */
	export function orderCrumb(paymentId: number, order?: Order | null): Crumb {
		const buyer = order?.items[0]?.buyer_name;

		return { label: buyer ? `Order from ${buyer}` : 'Order', href: `/order?id=${paymentId}` };
	}

	/** A sticker or receipt page's crumbs: the order and the printout for one order, the count for several. */
	export function printoutCrumbs(
		printout: 'Sticker' | 'Receipt',
		paymentIds: number[],
		orders?: (Order | null)[],
	): Crumb[] {
		const [paymentId] = paymentIds;

		if (paymentIds.length === 1 && paymentId !== undefined) {
			return [orderCrumb(paymentId, orders?.[0]), { label: printout }];
		}

		return [{ label: `${printout}s (${paymentIds.length})` }];
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';

	/** The crumbs after Overview, where every trail starts, and the page's buttons, which go on the right. */
	let { crumbs, children }: { crumbs: Crumb[]; children?: Snippet } = $props();

	const trail = $derived([{ label: 'Overview', href: '/' }, ...crumbs]);
</script>

<!-- Between the tabs and the page: Back and the trail on the left, the page's buttons on the right -->
<div class="bar">
	<button type="button" class="large" onclick={() => history.back()}><Icon name="chevron-left" /> Back</button>
	<nav aria-label="Breadcrumb">
		<ol>
			{#each trail as crumb, i (i)}
				<li>
					{#if i < trail.length - 1}
						<a href={crumb.href}>{crumb.label}</a>
					{:else}
						<span aria-current="page">{crumb.label}</span>
					{/if}
				</li>
			{/each}
		</ol>
	</nav>
	<div class="buttons">
		{@render children?.()}
	</div>
</div>

<style>
	/* The buttons wrap below the trail when the window is too narrow for both */
	.bar {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 2ch;
		align-items: center;
	}

	/* The crumbs on one line, without the list's numbers */
	ol {
		display: flex;
		flex-wrap: wrap;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* Drawn, so screen readers announce the list instead of the arrows */
	li + li::before {
		content: '›' / '';
		padding: 0 1ch;
		color: var(--muted);
	}

	/* On the right, with selects and large buttons centred on each other */
	.buttons {
		align-items: center;
		margin-left: auto;
	}
</style>
