<script lang="ts">
	import type { SellerAddress } from '#lib/appOwned';
	import { defaultPadding, paginate, type StickerTemplate, slotPosition } from '#lib/stickers';

	/** Sheets of address stickers, one slot each from the first on, with the buyer's address and the seller address, small,
	 * above it. The URL of the seller address's logo, if it has one, goes beside it. */
	let {
		template,
		stickers,
		sender,
		logo,
		start = 0,
		returnAddress = true,
	}: {
		template: StickerTemplate;
		stickers: { address: string; band: string }[];
		sender?: SellerAddress;
		logo?: string;
		/** The slot of the first sticker, counting from 0. */
		start?: number;
		/** Whether the seller address shows above the buyer's. Off, it keeps its space, beside the logo if there is one. */
		returnAddress?: boolean;
	} = $props();
</script>

<!-- Unnamed and only while a sheet is shown, so the receipt keeps its own margin. WebKit (macOS) dropped the sheet with a named page. -->
<svelte:head>
	{@html `<style>@media print{@page{size:${template.page.width}mm ${template.page.height}mm;margin:0}}</style>`}
</svelte:head>

<!-- On screen as sheets of paper, and alone when printed -->
{#each paginate(template, stickers, start) as sheet, index (index)}
	<article
		class="sheet"
		aria-label="Sticker sheet"
		style:width="{template.page.width}mm"
		style:height="{template.page.height}mm"
		style:--print-height="{slotPosition(template, template.columns * template.rows - 1).top + template.sticker.height}mm"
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
					style:padding="{template.padding ?? defaultPadding}mm"
				>
					<!-- The band's name stands in for an empty one. Hidden, it still holds its space, so the buyer's address stays put
					     and the logo keeps its size. -->
					<div class="from">
						<address style:visibility={returnAddress ? undefined : 'hidden'}><strong>{sender?.name || sticker.band}</strong>{#if sender?.address}<br />{sender.address}{/if}</address>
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
		color-scheme: light;
		color: black;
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

		/* The die-cut edges, never printed. Centred on the edge, so two stickers that touch share one line */
		.sticker {
			outline: 1px solid lightgrey;
			outline-offset: -0.5px;
		}
	}

	/* Nothing but the sheet, at its real size: no page margin, so the sticker lands on its label */
	@media print {
		/* biome-ignore-start lint/complexity/noImportantStyles: outranks [data-theme] and the layout's scoped rules */
		:global(:root) {
			color-scheme: light !important;
		}

		:global(body *:not(:has(.sheet), .sheet, .sheet *)) {
			display: none !important;
		}

		/* Down to the last row's bottom edge: the full 297mm overflows the printer's printable area onto an empty page */
		.sheet {
			height: var(--print-height) !important;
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
