import type { Update } from '@tauri-apps/plugin-updater';
import { beforeEach, expect, it, vi } from 'vitest';
import { errors } from './errors.svelte';
import { toast } from './toast.svelte';
import { updates } from './updates.svelte';

/** What the updater finds, whether it's offline, and what the app counted. */
const updater = vi.hoisted(() => ({
	found: null as Partial<Update> | null,
	offline: false,
	checks: 0,
	relaunches: 0,
}));

vi.mock('@tauri-apps/plugin-updater', () => ({
	check: () => {
		updater.checks++;

		return updater.offline ? Promise.reject(new Error('offline')) : Promise.resolve(updater.found);
	},
}));

vi.mock('@tauri-apps/plugin-process', () => ({
	relaunch: () => {
		updater.relaunches++;

		return Promise.resolve();
	},
}));

beforeEach(() => {
	updater.found = null;
	updater.offline = false;
	updater.checks = 0;
	updates.dismiss();
	toast.hide();
});

it('offers a found update', async () => {
	updater.found = { version: '2.0.0' };
	await updates.check();

	expect(updates.available).toEqual({ version: '2.0.0', percent: null });
});

it('keeps a dismissed version hidden on the next check', async () => {
	updater.found = { version: '3.0.0' };
	await updates.check();
	updates.dismiss();
	await updates.check();

	expect(updates.available).toBeNull();

	updater.found = { version: '3.0.1' };
	await updates.check();

	expect(updates.available).toEqual({ version: '3.0.1', percent: null });
});

it('stays silent when the check fails', async () => {
	updater.offline = true;
	await updates.check();

	expect(updates.available).toBeNull();
	expect(errors.message).toBe('');
});

it('locks Check now for a minute after it checks', () => {
	vi.useFakeTimers();
	updates.checkNow();

	expect(updater.checks).toBe(1);
	expect(updates.cooling).toBe(true);

	vi.advanceTimersByTime(60_000);

	expect(updates.cooling).toBe(false);
	vi.useRealTimers();
});

it('tells Check now that no update is available', async () => {
	await updates.checkNow();

	expect(toast.message).toBe('No update available, try again in 1 minute');
});

it('tells Check now nothing when an update is found or the check fails', async () => {
	updater.offline = true;
	await updates.checkNow();

	expect(toast.message).toBe('');

	updater.offline = false;
	updater.found = { version: '2.0.3' };
	await updates.checkNow();

	expect(toast.message).toBe('');
});

it('skips the install of a cancelled update and brings the buttons back', async () => {
	let finishDownload = () => undefined;
	let installs = 0;

	updater.found = {
		version: '2.0.2',
		download: () =>
			new Promise<void>((resolve) => {
				finishDownload = resolve as () => undefined;
			}),
		install: () => {
			installs++;

			return Promise.resolve();
		},
	};
	await updates.check();

	const installing = updates.install();

	updates.cancel();

	expect(updates.available).toEqual({ version: '2.0.2', percent: null });

	finishDownload();
	await installing;

	expect(installs).toBe(0);
	expect(updater.relaunches).toBe(0);
	expect(updates.available).toEqual({ version: '2.0.2', percent: null });
});

it('installs a downloaded update and relaunches', async () => {
	updater.found = {
		version: '2.0.4',
		download: (onEvent) => {
			onEvent?.({ event: 'Started', data: { contentLength: 200 } });
			onEvent?.({ event: 'Progress', data: { chunkLength: 100 } });

			expect(updates.available).toEqual({ version: '2.0.4', percent: 50 });

			return Promise.resolve();
		},
		install: () => Promise.resolve(),
	};
	await updates.check();
	await updates.install();

	expect(updater.relaunches).toBe(1);
});
