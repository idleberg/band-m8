import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { db } from './db';
import { errors } from './errors.svelte';
import { syncMerch } from './merch';
import { network } from './network.svelte';
import { checkDue, deleteMirrored, check as findNewOrders, notifications, sync } from './orders';
import { sample, session } from './session';

/** The sample data's last check is kept apart, so leaving demo mode opens the app as if it never happened. */
const lastCheckKey = sample ? 'sampleLastCheck' : 'lastCheck';

/** When the last order check started (ISO 8601), and how it went: in full for Settings, and whether it failed for the
 * status bar. A sync counts as one. */
export interface LastCheck {
	at: string;
	result: string;
	/** Missing from checks stored before it was added, which count as successful */
	failed?: boolean;
}

/** What's running: a sync, or an order check. */
export type Task = 'sync' | 'check';

/** A setting kept in the webview's storage, like Appearance. One that can't be read is its default, rather than an app
 * that doesn't start. */
function stored<T>(key: string, fallback: T): T {
	try {
		return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback;
	} catch {
		return fallback;
	}
}

function store(key: string, value: unknown) {
	localStorage.setItem(key, JSON.stringify(value));
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Runs syncs and order checks one at a time, and tells the tables when the database changed. */
class Syncing {
	task = $state<Task | null>(null);

	/** Bumped whenever the mirrored data may have changed, so the tables reload. */
	version = $state(0);

	/** Minutes between order checks, from Settings. 0 is off. */
	checkInterval = $state(stored('orderChecks', 30));

	lastCheck = $state<LastCheck | null>(stored(lastCheckKey, null));

	/** Keep running in the menu bar or tray when the window closes. On by default, as in Rinse M8. */
	keepRunning = $state(stored('keepRunning', true));

	/** Rust asks once a minute whether an order check is due. */
	constructor() {
		listen('order-check', this.check).catch(errors.report);
		this.setKeepRunning(this.keepRunning);
	}

	get running() {
		return this.task !== null;
	}

	/** Whether a sync can't start now: offline, not connected, or one already running. */
	get disabled() {
		return this.running || !network.online || !session.connected;
	}

	// Arrow functions, so they can be passed as callbacks

	/** A failure keeps the previous data, and shows Bandcamp's message in the error banner, unless Bandcamp was
	 * disconnected while it ran. Offline, it doesn't start. */
	run = async ({ full = false } = {}) => {
		if (this.disabled) {
			return;
		}

		const at = new Date().toISOString();

		this.task = 'sync';

		try {
			await sync(db, session.call, { full });

			// Merch is always fetched in full, after the orders left the bands it's fetched for
			await syncMerch(db, session.call);
			this.#checked(at, 'synced');
		} catch (e) {
			// Disconnected while it ran: the status bar already says so
			if (!session.connected) {
				return;
			}

			errors.report(`Sync failed: ${message(e)}`);
			this.#checked(at, `sync failed: ${message(e)}`, true);
		} finally {
			this.task = null;
			this.version += 1;
		}
	};

	/** An order check, when one is due, notifying about each new paid order. Never during a sync, and a failure shows
	 * only in Settings, and not at all if Bandcamp was disconnected while it ran. */
	check = async () => {
		if (this.disabled || !checkDue(this.lastCheck?.at ?? null, this.checkInterval)) {
			return;
		}

		const at = new Date().toISOString();

		this.task = 'check';

		try {
			const orders = await findNewOrders(db, session.call);

			for (const notification of notifications(orders)) {
				await invoke('notify', notification);
			}

			const counts = ['no new orders', '1 new order'];

			this.#checked(at, counts[orders.length] ?? `${orders.length} new orders`);
		} catch (e) {
			if (!session.connected) {
				return;
			}

			this.#checked(at, `failed: ${message(e)}`, true);
		} finally {
			this.task = null;
			this.version += 1;
		}
	};

	#checked(at: string, result: string, failed = false) {
		this.lastCheck = { at, result, failed };
		store(lastCheckKey, this.lastCheck);
	}

	setCheckInterval = (minutes: number) => {
		this.checkInterval = minutes;
		store('orderChecks', minutes);
	};

	/** Rust adds or removes the icon, whose presence makes closing the window hide it. */
	setKeepRunning = (enable: boolean) => {
		this.keepRunning = enable;
		store('keepRunning', enable);
		invoke('set_keep_running', { enable }).catch(errors.report);
	};

	/** Not during a sync, which would write back what it fetched. */
	deleteMirrored = async () => {
		if (this.running) {
			return;
		}

		await deleteMirrored(db);

		// Nothing left to have checked, which is also what brings back the welcome view when disconnected
		this.lastCheck = null;
		localStorage.removeItem(lastCheckKey);
		this.version += 1;
	};
}

export const syncing = new Syncing();
