/** Every order item and sales report field that names, reaches or locates a buyer. Country stays: the tables filter
 * by it. */
const replacements = {
	buyer_name: (n: number) => `Buyer ${n}`,
	buyer_email: (n: number) => `buyer${n}@example.com`,
	buyer_phone: () => '+1 555 0100',
	buyer_note: (n: number) => `Note from buyer ${n}`,
	ship_notes: () => 'Ship note',
	ship_to_name: (n: number) => `Buyer ${n}`,
	ship_to_street: (n: number) => `${n} Example Street`,
	ship_to_street_2: () => 'Flat 1',
	ship_to_city: () => 'Exampletown',
	ship_to_state: () => 'EX',
	ship_to_zip: () => '00000',
	ship_to_phone: () => '+1 555 0100',
	paypal_id: (n: number) => `PAYPAL${n}`,
	paypal_transaction_id: (n: number) => `PAYPAL${n}`,
	region_or_state: () => 'EX',
	city: () => 'Exampletown',
} as const;

/** Replaces buyer details in recorded order items and sales report rows. One buyer, by email, keeps one stand-in
 * across them. A detail that was empty stays empty, so the fixtures keep the gaps real data has. */
export function anonymize<T extends Record<string, unknown>>(items: T[]): T[] {
	const buyers = new Map<unknown, number>();

	return items.map((item) => {
		if (!buyers.has(item.buyer_email)) {
			buyers.set(item.buyer_email, buyers.size + 1);
		}

		const n = buyers.get(item.buyer_email) as number;
		const copy: Record<string, unknown> = { ...item };

		for (const [key, replace] of Object.entries(replacements)) {
			if (copy[key]) {
				copy[key] = replace(n);
			}
		}

		return copy as T;
	});
}
