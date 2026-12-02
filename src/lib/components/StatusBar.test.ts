import { describe, expect, it, vi } from 'vitest';
import { formatDateTime } from '../format';
import { statusText } from './StatusBar.svelte';

// The component's own script reads these, which need a window and Tauri
vi.mock('#lib/network.svelte', () => ({ network: {} }));
vi.mock('#lib/syncing.svelte', () => ({ syncing: {} }));

const lastCheck = { at: '2026-12-01T09:30:00.000Z', result: '2 new orders' };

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

	it('shows the last check and its result', () => {
		expect(statusText({ task: null, online: true, lastCheck })).toBe(
			`Last check ${formatDateTime(lastCheck.at)}: 2 new orders`,
		);
	});

	it('is empty before the first check', () => {
		expect(statusText({ task: null, online: true, lastCheck: null })).toBe('');
	});
});
