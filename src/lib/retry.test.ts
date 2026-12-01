import { describe, expect, it } from 'vitest';
import { retrying } from './retry';

/** Answers with `statuses` in turn, recording every request. */
function answering(...statuses: [number, Record<string, string>?][]) {
	const requests: string[] = [];
	const fetch = (input: RequestInfo | URL) => {
		requests.push(String(input));
		const [status, headers] = statuses[requests.length - 1] ?? [200];

		return Promise.resolve(Response.json({ status }, { status, headers }));
	};

	return { fetch: fetch as typeof globalThis.fetch, requests };
}

/** Records each wait instead of waiting. */
function waits() {
	const waited: number[] = [];

	return {
		waited,
		wait: (milliseconds: number) => {
			waited.push(milliseconds);

			return Promise.resolve();
		},
	};
}

describe('HTTP 429', () => {
	it('is retried after the seconds in Retry-After', async () => {
		const { fetch, requests } = answering([429, { 'Retry-After': '7' }], [200]);
		const { waited, wait } = waits();

		const response = await retrying(fetch, { wait })('https://bandcamp.com/api');

		expect(response.status).toBe(200);
		expect(requests).toHaveLength(2);
		expect(waited).toEqual([7000]);
	});

	it('backs off exponentially without Retry-After', async () => {
		const { fetch } = answering([429], [429], [429], [200]);
		const { waited, wait } = waits();

		await retrying(fetch, { wait })('https://bandcamp.com/api');

		expect(waited).toEqual([1000, 2000, 4000]);
	});

	it("gives up after five attempts, answering with Bandcamp's last response", async () => {
		const { fetch, requests } = answering([429], [429], [429], [429], [429], [200]);
		const { wait } = waits();

		const response = await retrying(fetch, { wait })('https://bandcamp.com/api');

		expect(response.status).toBe(429);
		expect(requests).toHaveLength(5);
	});
});

describe('other responses', () => {
	it('are answered at once', async () => {
		const { fetch, requests } = answering([500]);
		const { waited, wait } = waits();

		const response = await retrying(fetch, { wait })('https://bandcamp.com/api');

		expect(response.status).toBe(500);
		expect(requests).toHaveLength(1);
		expect(waited).toEqual([]);
	});
});
