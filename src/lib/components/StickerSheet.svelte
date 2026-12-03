<script lang="ts">
	import type { SellerAddress } from '#lib/appOwned';
	import { paginate, type StickerTemplate, slotPosition } from '#lib/stickers';

	/** Sheets of address stickers, one slot each from the first on, with the buyer's address and the seller address, small,
	 * above it. The URL of the seller address's logo, if it has one, goes beside it. */
	let {
		template,
		stickers,
		sender,
		logo,
		start = 0,
	}: {
		template: StickerTemplate;
		stickers: { address: string; band: string }[];
		sender?: SellerAddress;
		logo?: string;
		/** The slot of the first sticker, counting from 0. */
		start?: number;
	} = $props();
</script>

<!-- On screen as sheets of paper, and alone when printed -->
{#each paginate(template, stickers, start) as sheet, index (index)}
	<article
		class="sheet"
		aria-label="Sticker sheet"
		style:width="{template.page.width}mm"
		style:height="{template.page.height}mm"
	>
		{#each sheet as sticker, slot (slot)}
			{#if sticker}
				{@const position = slotPosition(template, slot)}
				<div
					class="sticker"
					style:left="{position.left}mm"
					style:top="{position.top}mm"
					style:width="{template.sticker.width}mm"
					style:height="{template.sticker.height}mm"
				>
					<!-- The band's name stands in for an empty one -->
					<div class="from">
						<address><strong>{sender?.name || sticker.band}</strong>{#if sender?.address}<br />{sender.address}{/if}</address>
						{#if logo}
							<img src={logo} alt="" />
						{/if}
					</div>
					<address class="to">{sticker.address}</address>
				</div>
			{/if}
		{/each}
	</article>
{/each}

<style>
	/* Light whatever the appearance, so dark appearance neither shows nor prints pale ink */
	.sheet {
		position: relative;
		box-sizing: border-box;
		overflow: hidden;
		color-scheme: light;
		color: black;
		page: sticker;
		break-after: page;
	}

	.sheet:last-of-type {
		break-after: auto;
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
