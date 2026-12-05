import { beforeEach, expect, it, vi } from 'vitest';
import { errors } from './errors.svelte';
import { syncing } from './syncing.svelte';

/** The session, and what Bandcamp does with the next request. */
const fake = vi.hoisted(() => {
	const storage = new Map<string, string>();

	vi.stubGlobal('localStorage', {
		getItem: (key: string) => storage.get(key) ?? null,
		setItem: (key: string, value: string) => storage.set(key, value),
		removeItem: (key: string) => storage.delete(key),
	});

	const state = {
		session: { connected: true },

		/** Whether Disconnect is clicked while the request runs. */
		disconnectDuring: false as boolean,

		fail: () => {
			if (state.disconnectDuring) {
				state.session.connected = false;
			}

			return Promise.reject(new Error('503 Service Unavailable'));
		},
	};

	return state;
});

vi.mock('@tauri-apps/api/core', () => ({ invoke: () => Promise.resolve() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: () => Promise.resolve() }));
vi.mock('./db', () => ({ db: {} }));
vi.mock('./network.svelte', () => ({ network: { online: true } }));
vi.mock('./session', () => ({ sample: false, session: fake.session }));
vi.mock('./merch', () => ({ syncMerch: () => Promise.resolve() }));

vi.mock('./orders', () => ({
	checkDue: () => true,
	notifications: () => [],
	sync: fake.fail,
	check: fake.fail,
}));

beforeEach(() => {
	fake.session.connected = true;
	fake.disconnectDuring = false;
	errors.clear();
	syncing.lastCheck = null;
});

it('shows a sync that fails while connected in the banner', async () => {
	await syncing.run({ full: true });

	expect(errors.message).toBe('Sync failed: 503 Service Unavailable');
	expect(syncing.lastCheck?.failed).toBe(true);
});

it('ends a sync quietly when Bandcamp is disconnected during it', async () => {
	fake.disconnectDuring = true;
	await syncing.run({ full: true });

	expect(errors.message).toBe('');
	expect(syncing.lastCheck).toBeNull();
});

it('records an order check that fails while connected', async () => {
	await syncing.check();

	expect(syncing.lastCheck?.result).toBe('failed: 503 Service Unavailable');
});

it('records no failed check when Bandcamp is disconnected during it', async () => {
	fake.disconnectDuring = true;
	await syncing.check();

	expect(syncing.lastCheck).toBeNull();
});
