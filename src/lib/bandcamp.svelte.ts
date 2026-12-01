import Bandcamp from '@nutriot/bandcamp-api';

/** What the keychain holds. The access token never leaves memory. */
export interface Credentials {
	id: string;
	secret: string;
	refreshToken: string;
}

export interface CredentialStore {
	load: () => Promise<Credentials | null>;
	save: (credentials: Credentials) => Promise<void>;
	remove: () => Promise<void>;
}

export interface Band {
	band_id: number;
	name: string;
	subdomain: string;
	/** Set on a label's member band: its orders are fetched through the label. */
	label_id?: number;
}

const earlySeconds = 60;
const millisecondsPerSecond = 1000;

/** How the package reports a failed request, instead of throwing. */
interface Failure {
	error: true;
	message: string;
}

/** Unwraps the package's failures into thrown errors. */
function unwrap<T>(result: T | Failure): T {
	if (result && typeof result === 'object' && 'error' in result && result.error === true) {
		throw new Error(result.message);
	}

	return result as T;
}

/** A label's member bands follow it, since every band appears in every table. */
export function flatten(bands: (Band & { member_bands?: Band[] })[]): Band[] {
	return bands.flatMap(({ member_bands = [], ...band }) => [
		band,
		...member_bands.map((member) => ({ ...member, label_id: band.band_id })),
	]);
}

/** The connection to Bandcamp: credentials in the store, the access token in memory. */
export class Session {
	connected = $state(false);
	bands = $state<Band[]>([]);

	readonly #fetch: typeof globalThis.fetch;
	readonly #store: CredentialStore;
	#credentials: Credentials | null = null;
	#accessToken: string | null = null;
	#expiresAt = 0;

	/** Shared by calls that find the token expired at the same time, so they refresh once. */
	#refreshing: Promise<void> | null = null;

	constructor({ fetch, store }: { fetch: typeof globalThis.fetch; store: CredentialStore }) {
		this.#fetch = fetch;
		this.#store = store;
	}

	#api({ id, secret }: Pick<Credentials, 'id' | 'secret'>) {
		return new Bandcamp({ id, secret, fetch: this.#fetch });
	}

	/** Reads the stored credentials. The first `call` fetches an access token. */
	init = async () => {
		this.#credentials = await this.#store.load();
		this.connected = this.#credentials !== null;
	};

	/** Fetches a token, then the bands, and saves the credentials only once both worked. */
	connect = async (id: string, secret: string) => {
		const api = this.#api({ id, secret });
		const token = unwrap(await api.getClientCredentials());
		const { bands } = unwrap(await api.getMyBands(token.access_token));

		this.#credentials = { id, secret, refreshToken: token.refresh_token };
		this.#setAccessToken(token);
		await this.#store.save(this.#credentials);

		this.bands = flatten(bands);
		this.connected = true;
	};

	/** Removes only the credentials: the database stays, so connecting again finds it. */
	disconnect = async () => {
		await this.#store.remove();

		this.#credentials = null;
		this.#accessToken = null;
		this.bands = [];
		this.connected = false;
	};

	/** For Settings, which lists them. Not fetched at launch, so the app opens offline too. */
	loadBands = async () => {
		const { bands } = await this.call((api, token) => api.getMyBands(token));

		this.bands = flatten(bands);
	};

	/** Runs one API request with a valid access token, and returns its unwrapped result. */
	call = async <T>(
		request: (api: Bandcamp, accessToken: string) => Promise<T | Failure>,
	): Promise<T> => {
		const credentials = this.#credentials;

		if (!credentials) {
			throw new Error('Not connected to Bandcamp');
		}

		if (!this.#accessToken || Date.now() >= this.#expiresAt) {
			this.#refreshing ??= this.#refresh(credentials).finally(() => {
				this.#refreshing = null;
			});
			await this.#refreshing;
		}

		return unwrap(await request(this.#api(credentials), this.#accessToken as string));
	};

	/** Bandcamp replaces the refresh token too, so the new one is saved before anything else asks. A disconnect while
	 * it ran wins: nothing is saved back to the keychain. */
	async #refresh(credentials: Credentials) {
		const token = unwrap(await this.#api(credentials).refreshToken(credentials.refreshToken));

		if (this.#credentials !== credentials) {
			throw new Error('Disconnected from Bandcamp');
		}

		this.#credentials = { ...credentials, refreshToken: token.refresh_token };
		this.#setAccessToken(token);
		await this.#store.save(this.#credentials);
	}

	/** Treated as expired a minute early, so a request doesn't start with a token that runs out on the way. */
	#setAccessToken({ access_token, expires_in }: { access_token: string; expires_in: number }) {
		this.#accessToken = access_token;
		this.#expiresAt = Date.now() + (expires_in - earlySeconds) * millisecondsPerSecond;
	}
}
