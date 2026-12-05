import { describe, expect, it } from 'vitest';
import { Session } from './bandcamp.svelte';
import { fixtureFetch } from './fixtures';

/** A session connected to the recorded sample data, the way dev mode starts. */
async function connectedSession() {
	const credentials = { id: 'fixture', secret: 'fixture', refreshToken: 'fixture' };
	const store = {
		load: () => Promise.resolve(credentials),
		save: () => Promise.resolve(),
		remove: () => Promise.resolve(),
	};
	const connected = new Session({ fetch: fixtureFetch, store });

	await connected.init();

	return connected;
}

describe('fixtureFetch', () => {
	it('answers the update endpoints the way Bandcamp does', async () => {
		const session = await connectedSession();

		await expect(
			session.call((api, token) =>
				api.updateShipped(token, [{ id: 1, id_type: 's', shipped: true }]),
			),
		).resolves.toEqual({ success: true });
		await expect(
			session.call((api, token) =>
				api.updateQuantities(token, [
					{ id: 1, id_type: 'p', quantity_sold: 0, quantity_available: 5 },
				]),
			),
		).resolves.toEqual({ success: true });
		await expect(
			session.call((api, token) => api.updateSKU(token, [{ id: 1, id_type: 'p', sku: 'NEW' }])),
		).resolves.toEqual({ success: true });
	});

	it('still fails endpoints without a recorded answer', async () => {
		const session = await connectedSession();

		await expect(
			session.call((api, token) =>
				api.markDateRangeAsShipped(token, { band_id: 1, end_time: '2026-01-01' }),
			),
		).rejects.toThrow('No fixture for /api/merchorders/mark_date_range_as_shipped');
	});
});
