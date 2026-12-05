import { invoke } from '@tauri-apps/api/core';
import { fetch } from '@tauri-apps/plugin-http';
import { type CredentialStore, type Credentials, Session } from './bandcamp.svelte';
import { retrying } from './retry';

/** Dev mode, started with `pnpm tauri:fixtures`: recorded responses instead of Bandcamp. */
export const fixtures = import.meta.env.VITE_FIXTURES === '1';

/** Demo mode, entered from the welcome view: the same recorded responses, kept across restarts until it's exited. */
export const demo = localStorage.getItem('demo') === 'true';

/** Dev mode or demo mode: recorded responses, no keychain, and a database of their own. */
export const sample = fixtures || demo;

/** Enters or leaves demo mode. The session and database are chosen at launch, so the window reloads, on Orders. */
export function setDemo(on: boolean) {
	if (on) {
		localStorage.setItem('demo', 'true');
	} else {
		localStorage.removeItem('demo');
	}

	location.replace('/');
}

/** The OS keychain, through the Rust commands. */
const keychain: CredentialStore = {
	load: () => invoke<Credentials | null>('load_credentials'),
	save: (credentials) => invoke('save_credentials', { credentials }),
	remove: () => invoke('delete_credentials'),
};

/** Dev and demo mode start connected, and never touch the keychain, so real credentials stay as they are. */
function memoryStore(): CredentialStore {
	let saved: Credentials | null = { id: 'fixture', secret: 'fixture', refreshToken: 'fixture' };

	return {
		load: () => Promise.resolve(saved),
		save: (credentials) => {
			saved = credentials;

			return Promise.resolve();
		},
		remove: () => {
			saved = null;

			return Promise.resolve();
		},
	};
}

/** Bandcamp's API is for servers, so requests go through Rust rather than the webview (ADR 0002). */
export const session = sample
	? new Session({ fetch: (await import('./fixtures')).fixtureFetch, store: memoryStore() })
	: new Session({ fetch: retrying(fetch), store: keychain });
