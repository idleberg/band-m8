import { type SellerAddress, sellerAddresses } from '#lib/appOwned';
import { db } from '#lib/db';
import { errors } from '#lib/errors.svelte';
import { syncing } from '#lib/syncing.svelte';

/** Stored as `seller-addresses`: the seller address last picked for each band, by band ID. */
const storageKey = 'seller-addresses';

/**
 * The From/Return-to address of a band's paper, and the pick between the seller addresses.
 * Call while a component initializes, since it sets up an effect.
 */
export function senderPicker(bandId: () => number | undefined) {
	let addresses = $state<SellerAddress[]>([]);

	let picks = $state<Record<number, number>>(JSON.parse(localStorage.getItem(storageKey) ?? '{}'));

	$effect(() => {
		// biome-ignore lint/suspicious/noUnusedExpressions: read so an import's addresses show
		syncing.version;

		sellerAddresses(db)
			.then((loaded) => {
				addresses = loaded;
			})
			.catch(errors.report);
	});

	return {
		get addresses() {
			return addresses;
		},

		/** The band's last pick, or the default, which stands in for a pick since deleted too. */
		get sender() {
			const id = bandId();

			return (
				addresses.find((address) => id !== undefined && address.id === picks[id]) ?? addresses[0]
			);
		},

		pick(id: number) {
			const band = bandId();

			if (band === undefined) {
				return;
			}

			picks[band] = id;
			localStorage.setItem(storageKey, JSON.stringify(picks));
		},
	};
}
