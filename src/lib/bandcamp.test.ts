import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Credentials, Session } from './bandcamp.svelte';

const myBands = {
	bands: [
		{
			band_id: 1,
			name: 'Label',
			subdomain: 'label',
			member_bands: [{ band_id: 2, name: 'Member', subdomain: 'member' }],
		},
		{ band_id: 3, name: 'Artist', subdomain: 'artist' },
	],
};

/** Bandcamp as far as these tests need it: tokens that last an hour, and `my_bands`. */
function bandcamp() {
	const requests: { path: string; body: string }[] = [];
	let issued = 0;

	const fetch = (input: RequestInfo | URL, init?: RequestInit) => {
		const path = new URL(String(input)).pathname;

		requests.push({ path, body: String(init?.body ?? '') });

		if (path === '/oauth_token') {
			issued += 1;

			return Promise.resolve(
				Response.json({
					ok: true,
					access_token: `access-${issued}`,
					refresh_token: `refresh-${issued}`,
					expires_in: 3600,
					token_type: 'bearer',
				}),
			);
		}

		return Promise.resolve(Response.json(myBands));
	};

	return { fetch: fetch as typeof globalThis.fetch, requests };
}

function memoryStore(initial: Credentials | null = null) {
	const store = {
		saved: initial,
		load: () => Promise.resolve(store.saved),
		save: (credentials: Credentials) => {
			store.saved = credentials;

			return Promise.resolve();
		},
		remove: () => {
			store.saved = null;

			return Promise.resolve();
		},
	};

	return store;
}

describe('connect', () => {
	it('saves the client and refresh token, and lists every band including member bands', async () => {
		const { fetch } = bandcamp();
		const store = memoryStore();
		const session = new Session({ fetch, store });

		await session.connect('client', 'secret');

		expect(store.saved).toEqual({ id: 'client', secret: 'secret', refreshToken: 'refresh-1' });
		expect(session.connected).toBe(true);
		expect(session.bands.map((band) => band.name)).toEqual(['Label', 'Member', 'Artist']);
	});

	it('saves nothing when Bandcamp rejects the client', async () => {
		const fetch = (async () =>
			Response.json(
				{ error: 'invalid_client', error_description: 'Invalid client secret' },
				{ status: 401 },
			)) as typeof globalThis.fetch;
		const store = memoryStore();
		const session = new Session({ fetch, store });

		await expect(session.connect('client', 'wrong')).rejects.toThrow('Invalid client secret');
		expect(store.saved).toBeNull();
		expect(session.connected).toBe(false);
	});
});

describe('a stored connection', () => {
	const stored = { id: 'client', secret: 'secret', refreshToken: 'stored' };

	it('is connected at launch, without a request', async () => {
		const { fetch, requests } = bandcamp();
		const session = new Session({ fetch, store: memoryStore(stored) });

		await session.init();

		expect(session.connected).toBe(true);
		expect(requests).toEqual([]);
	});

	it('gets its first access token with the stored refresh token, and saves the new one', async () => {
		const { fetch, requests } = bandcamp();
		const store = memoryStore(stored);
		const session = new Session({ fetch, store });

		await session.init();
		const { bands } = await session.call((api, token) => api.getMyBands(token));

		expect(bands).toHaveLength(2);
		expect(requests.map((request) => request.path)).toEqual([
			'/oauth_token',
			'/api/account/1/my_bands',
		]);
		expect(requests[0]?.body).toContain('grant_type=refresh_token');
		expect(requests[0]?.body).toContain('refresh_token=stored');
		expect(store.saved?.refreshToken).toBe('refresh-1');
	});
});

describe('disconnect', () => {
	it('removes the stored credentials and forgets the access token and bands', async () => {
		const { fetch } = bandcamp();
		const store = memoryStore();
		const session = new Session({ fetch, store });

		await session.connect('client', 'secret');
		await session.disconnect();

		expect(store.saved).toBeNull();
		expect(session.connected).toBe(false);
		expect(session.bands).toEqual([]);
		await expect(session.call((api, token) => api.getMyBands(token))).rejects.toThrow(
			'Not connected',
		);
	});
});

describe('disconnect while a refresh is on its way', () => {
	it('keeps the keychain empty', async () => {
		const { fetch } = bandcamp();
		let answer: () => void = () => undefined;
		const slow = ((...args: Parameters<typeof fetch>) =>
			new Promise<void>((resolve) => {
				answer = resolve;
			}).then(() => fetch(...args))) as typeof globalThis.fetch;
		const store = memoryStore({ id: 'client', secret: 'secret', refreshToken: 'stored' });
		const session = new Session({ fetch: slow, store });

		await session.init();
		const call = session.call((api, token) => api.getMyBands(token));

		await session.disconnect();
		answer();

		await expect(call).rejects.toThrow('Disconnected');
		expect(store.saved).toBeNull();
	});
});

describe('an expired access token', () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it('is kept while it lasts', async () => {
		vi.useFakeTimers({ now: 0, toFake: ['Date'] });
		const { fetch, requests } = bandcamp();
		const session = new Session({ fetch, store: memoryStore() });

		await session.connect('client', 'secret');
		vi.setSystemTime(30 * 60 * 1000);
		await session.call((api, token) => api.getMyBands(token));

		expect(requests.filter((request) => request.path === '/oauth_token')).toHaveLength(1);
	});

	it('is refreshed once, even for calls made at the same time', async () => {
		vi.useFakeTimers({ now: 0, toFake: ['Date'] });
		const { fetch, requests } = bandcamp();
		const store = memoryStore();
		const session = new Session({ fetch, store });

		await session.connect('client', 'secret');
		vi.setSystemTime(61 * 60 * 1000);
		await Promise.all([
			session.call((api, token) => api.getMyBands(token)),
			session.call((api, token) => api.getMyBands(token)),
		]);

		const tokenRequests = requests.filter((request) => request.path === '/oauth_token');

		expect(tokenRequests).toHaveLength(2);
		expect(tokenRequests[1]?.body).toContain('refresh_token=refresh-1');
		expect(requests.at(-1)?.path).toBe('/api/account/1/my_bands');
		expect(store.saved?.refreshToken).toBe('refresh-2');
	});
});
