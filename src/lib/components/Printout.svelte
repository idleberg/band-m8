<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { SellerAddress } from '#lib/appOwned';

	/** A page printed for one order, such as a receipt: who it's from, its title, then the rest. */
	let {
		title,
		band,
		sender,
		logo,
		controls,
		children,
	}: { title: string; band: string; sender?: SellerAddress; logo?: string; controls?: Snippet; children: Snippet } = $props();
</script>

<!-- On screen as a sheet of paper, and alone when printed -->
<article class="printout" aria-label={title}>
	<!-- Controls for the sheet, such as a picker for who it's from: on screen only, so they're never printed -->
	{#if controls}
		<div class="controls">{@render controls()}</div>
	{/if}
	<!-- The band's name stands in for an empty one -->
	<div class="from">
		<address class="sender"><strong>{sender?.name || band}</strong>{#if sender?.address}<br />{sender.address}{/if}</address>
		<!-- As tall as the address, whatever the logo's own size -->
		{#if logo}
			<img src={logo} alt="" />
		{/if}
	</div>
	<h1>{title}</h1>
	{@render children()}
</article>

<style>
	/* Light whatever the appearance, so dark appearance neither shows nor prints pale ink */
	.printout {
		color-scheme: light;
		color: black;
		font-size: 11pt;
	}

	/* A4 at its real size, with the print margins. ponytail: A4 only, Letter (216 × 279mm) prints a little wider; size by
	   locale if that matters. */
	@media screen {
		.printout {
			box-sizing: border-box;
			width: 210mm;
			min-height: 297mm;
			margin-top: 1rem;
			padding: 15mm;
			background: white;
			box-shadow: 0 1px 4px rgb(0 0 0 / 30%);
		}
	}

	/* Nothing but the printout: every element that neither holds it nor sits in it goes, and the app's window layout
	   lets the page flow onto paper. */
	@media print {
		@page {
			margin: 15mm;
		}

		/* biome-ignore-start lint/complexity/noImportantStyles: outranks [data-theme] and the layout's scoped rules */
		:global(:root) {
			color-scheme: light !important;
		}

		:global(body *:not(:has(.printout), .printout, .printout *)) {
			display: none !important;
		}

		:global(body) {
			display: block !important;
			height: auto !important;
			background: none !important;
		}

		:global(main) {
			overflow: visible !important;
			padding: 0 !important;
		}
		/* biome-ignore-end lint/complexity/noImportantStyles: outranks [data-theme] and the layout's scoped rules */
	}

	.controls {
		margin-bottom: 1rem;
	}

	/* Several printed together, such as a batch of receipts, each on a page of its own */
	@media print {
		.controls {
			display: none;
		}

		.printout:not(:first-of-type) {
			break-before: page;
		}
	}

	/* The logo sits out of the flow, so the address alone sets the height it matches */
	.from {
		position: relative;
	}

	img {
		position: absolute;
		top: 0;
		right: 0;
		height: 100%;
		max-width: 50%;
		object-fit: contain;
		object-position: right top;
	}

	/* The address on as many lines as it has */
	.sender {
		margin: 0;
		font-style: normal;
		white-space: pre-line;
	}

	h1 {
		margin: 1rem 0;
		font-size: 1.5em;
	}

	/* The rest comes from the printout using this one, styled here once for all of them. Labels in a column of their
	   own, the address on as many lines as it has, as on a parcel. */
	.printout :global(dl) {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.25rem 2ch;
		margin: 0 0 1.5rem;
	}

	.printout :global(dt) {
		font-weight: 700;
	}

	.printout :global(dd) {
		margin: 0;
		white-space: pre-line;
	}

	.printout :global(table) {
		width: 100%;
		border-collapse: collapse;
	}

	/* A long order breaks between order items, never through one */
	.printout :global(tr) {
		break-inside: avoid;
	}

	.printout :global(:is(th, td)) {
		padding: 0.25rem 1ch 0.25rem 0;
		border-bottom: 1px solid;
		text-align: left;
		vertical-align: top;
	}

	.printout :global(.numeric) {
		padding-right: 0;
		text-align: right;
	}
</style>
