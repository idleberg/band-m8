import { toJsonSchema } from '@valibot/to-json-schema';
import { parse } from 'valibot';
import { describe, expect, it } from 'vitest';
import { Session } from './bandcamp.svelte';
import { fixtureFetch } from './fixtures';
import { markShipped, orderExport, orderExportFile, sync } from './orders';
import { database } from './testing';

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

describe('the order export', () => {
	it('of the recorded order items, physical and digital, passes its JSON Schema with no field more or less', async () => {
		const session = await connectedSession();
		const db = database();

		await sync(db, session.call);
		await markShipped(db, session.call, [{ paymentId: 3_000_000_001, trackingCode: 'JJD01' }], {
			carrier: 'DHL',
			shipDate: '2026-11-30',
			notify: false,
		});

		const file = parse(orderExportFile, await orderExport(db));
		const schema = toJsonSchema(orderExportFile, { target: 'draft-2020-12', typeMode: 'input' });

		// Run `vitest -u` to rewrite the schema file after changing `orderExportFile`.
		await expect(`${JSON.stringify(schema, null, '\t')}\n`).toMatchFileSnapshot(
			'../../docs/order-export.schema.json',
		);
		expect(file.$schema).toBe(schema.$id);
		expect(new Set(file.order_items.map((row) => row.digital))).toEqual(new Set([false, true]));
		expect(file.order_items.filter((row) => row.shipment)).toHaveLength(2);
	});
});
