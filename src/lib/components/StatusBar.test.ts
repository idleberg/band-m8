import { describe, expect, it, vi } from 'vitest';
import { formatDateTime } from '../format';
import { statusText } from './StatusBar.svelte';

// The component's own script reads these, which need a window and Tauri
vi.mock('#lib/network.svelte', () => ({ network: {} }));
vi.mock('#lib/session', () => ({ session: {} }));
vi.mock('#lib/syncing.svelte', () => ({ syncing: {} }));

const lastCheck = { at: '2026-12-01T09:30:00.000Z', result: '2 new orders', failed: false };

describe('statusText', () => {
	it('says a sync is running', () => {
		expect(statusText({ task: 'sync', online: true, lastCheck })).toBe('Syncing…');
	});

	it('says an order check is running', () => {
		expect(statusText({ task: 'check', online: true, lastCheck })).toBe('Checking for new orders…');
	});

	it('says syncing needs a connection when offline', () => {
		expect(statusText({ task: null, online: false, lastCheck })).toBe(
			'Offline: syncing needs a connection',
		);
	});

	it('shows when the last check was, and that it succeeded', () => {
		expect(statusText({ task: null, online: true, lastCheck })).toBe(
			`Last check ${formatDateTime(lastCheck.at)} – Successful`,
		);
	});

	it('shows that the last check failed, without the error', () => {
		const failed = {
			at: lastCheck.at,
			result: 'sync failed: 503 Service Unavailable',
			failed: true,
		};

		expect(statusText({ task: null, online: true, lastCheck: failed })).toBe(
			`Last check ${formatDateTime(lastCheck.at)} – Failed`,
		);
	});

	it('is empty before the first check', () => {
		expect(statusText({ task: null, online: true, lastCheck: null })).toBe('');
	});
});
