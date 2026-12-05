/**
 * Records dev and demo mode's fixtures from the live API, with buyer details replaced. Reads BANDCAMP_CLIENT_ID and
 * BANDCAMP_CLIENT_SECRET from the environment or `.env`, and overwrites `src/lib/fixtures/`. Read-only: it changes
 * nothing on Bandcamp. Check the diff before committing it: the fixtures ship in the app for demo mode, and only buyer
 * details are replaced, so band and merch names are the recording account's own.
 */
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import Bandcamp from '@nutriot/bandcamp-api';
import { anonymize } from './anonymize.ts';

const id = process.env.BANDCAMP_CLIENT_ID;
const secret = process.env.BANDCAMP_CLIENT_SECRET;

if (!(id && secret)) {
	throw new Error('Set BANDCAMP_CLIENT_ID and BANDCAMP_CLIENT_SECRET');
}

function unwrap<T>(result: T | { error: true; message: string }): T {
	if (result && typeof result === 'object' && 'error' in result && result.error === true) {
		throw new Error(result.message);
	}

	return result as T;
}

function save(name: string, data: unknown) {
	writeFileSync(
		new URL(`../src/lib/fixtures/${name}.json`, import.meta.url),
		`${JSON.stringify(data, null, '\t')}\n`,
	);
}

const api = new Bandcamp({ id, secret });
const { access_token: token } = unwrap(await api.getClientCredentials());
const myBands = unwrap(await api.getMyBands(token));

// A year back is enough to show every state an order can be in, without recording the whole history
const year = 365 * 24 * 60 * 60 * 1000;
const since = new Date(Date.now() - year);
const orders: Record<string, unknown>[] = [];
const report: Record<string, unknown>[] = [];
const merch: unknown[] = [];

// A label's orders and merch cover its member bands. Its sales report doesn't, and a member band can't fetch one.
for (const { band_id } of myBands.bands) {
	orders.push(...unwrap(await api.getOrders(token, { band_id, start_time: since })).items);
	report.push(...unwrap(await api.getSalesReport(token, { band_id, start_time: since })).report);
	merch.push(
		...unwrap(await api.getMerchDetails(token, { band_id, start_time: '2000-01-01' })).items,
	);
}

// One pass over both, so a buyer keeps one stand-in across their order items and report rows
const anonymized = anonymize([...orders, ...report]);

save('my_bands', myBands);
save('get_orders', { success: true, items: anonymized.slice(0, orders.length) });
save('get_sales_report', { report: anonymized.slice(orders.length) });
save('get_merch_details', { success: true, items: merch });
save('get_shipping_origin_details', unwrap(await api.getShippingOriginDetails(token)));

console.info(
	`Recorded ${orders.length} order items, ${report.length} sales report rows and ${merch.length} merch items`,
);
