<script lang="ts">
	import type { SellerAddress } from '#lib/appOwned';
	import { type StickerTemplate, slotPosition } from '#lib/stickers';

	/** A sheet of address stickers, with the buyer's address on the first slot and the seller address, small, above it.
	 * The URL of the seller address's logo, if it has one, goes beside it. */
	let {
		template,
		address,
		band,
		sender,
		logo,
	}: { template: StickerTemplate; address: string; band: string; sender?: SellerAddress; logo?: string } = $props();

	const position = $derived(slotPosition(template, 0));
</script>

<!-- On screen as a sheet of paper, and alone when printed -->
<article
	class="sheet"
	aria-label="Sticker sheet"
	style:width="{template.page.width}mm"
	style:height="{template.page.height}mm"
>
	<div
		class="sticker"
		style:left="{position.left}mm"
		style:top="{position.top}mm"
		style:width="{template.sticker.width}mm"
		style:height="{template.sticker.height}mm"
	>
		<!-- The band's name stands in for an empty one -->
		<div class="from">
			<address><strong>{sender?.name || band}</strong>{#if sender?.address}<br />{sender.address}{/if}</address>
			{#if logo}
				<img src={logo} alt="" />
			{/if}
		</div>
		<address class="to">{address}</address>
	</div>
</article>

<style>
	/* Light whatever the appearance, so dark appearance neither shows nor prints pale ink */
	.sheet {
		position: relative;
		box-sizing: border-box;
		overflow: hidden;
		color-scheme: light;
		color: black;
		page: sticker;
	}

	@media screen {
		.sheet {
			margin-top: 1rem;
			background: white;
			box-shadow: 0 1px 4px rgb(0 0 0 / 30%);
		}
	}

	/* Nothing but the sheet, at its real size: no page margin, so the sticker lands on its label */
	@media print {
		@page sticker {
			size: 210mm 297mm;
			margin: 0;
		}

		/* biome-ignore-start lint/complexity/noImportantStyles: outranks [data-theme] and the layout's scoped rules */
		:global(:root) {
			color-scheme: light !important;
		}

		:global(body *:not(:has(.sheet), .sheet, .sheet *)) {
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

	.sticker {
		position: absolute;
		display: flex;
		flex-direction: column;
		gap: 6mm;
		box-sizing: border-box;
		padding: 6mm;
	}

	address {
		font-style: normal;
		white-space: pre-line;
	}

	/* The logo sits out of the flow, so the address alone sets the height it matches */
	.from {
		position: relative;
		font-size: 8pt;
	}

	img {
		position: absolute;
		top: 0;
		right: 0;
		height: 100%;
		max-width: 40%;
		object-fit: contain;
		object-position: right top;
	}

	/* What the sticker is for, so it's read at arm's length */
	.to {
		font-size: 14pt;
		line-height: 1.3;
	}
</style>
