const tooManyRequests = 429;
const attempts = 5;
const millisecondsPerSecond = 1000;

const sleep = (milliseconds: number) =>
	new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

/** Wraps `fetch` so Bandcamp's HTTP 429 is retried: after Retry-After's seconds when it says, else after 1, 2, 4 and 8
 * seconds. The last 429 is passed on, so the package reports Bandcamp's message. */
export function retrying(
	fetch: typeof globalThis.fetch,
	{ wait = sleep } = {},
): typeof globalThis.fetch {
	return async (input, init) => {
		for (let attempt = 1; ; attempt += 1) {
			const response = await fetch(input, init);

			if (response.status !== tooManyRequests || attempt === attempts) {
				return response;
			}

			const retryAfter = Number(response.headers.get('Retry-After'));

			await wait((retryAfter > 0 ? retryAfter : 2 ** (attempt - 1)) * millisecondsPerSecond);
		}
	};
}
