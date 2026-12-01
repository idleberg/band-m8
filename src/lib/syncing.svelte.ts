import { db } from './db';
import { network } from './network.svelte';
import { deleteMirrored, sync } from './orders';
import { session } from './session';
import { toast } from './toast.svelte';

const dismiss = { label: 'Dismiss', run: () => undefined };

/** Runs syncs one at a time, and tells the tables when the database changed. */
class Syncing {
	running = $state(false);

	/** Bumped whenever the mirrored data may have changed, so the tables reload. */
	version = $state(0);

	/** Whether a sync can't start now: offline, not connected, or one already running. */
	get disabled() {
		return this.running || !network.online || !session.connected;
	}

	// Arrow functions, so they can be passed as callbacks

	/** A failure keeps the previous data, and shows Bandcamp's message until dismissed. Offline, it doesn't start. */
	run = async ({ full = false } = {}) => {
		if (this.disabled) {
			return;
		}

		this.running = true;

		try {
			await sync(db, session.call, { full });
		} catch (e) {
			toast.show(`Sync failed: ${e instanceof Error ? e.message : String(e)}`, null, dismiss);
		} finally {
			this.running = false;
			this.version += 1;
		}
	};

	/** Not during a sync, which would write back what it fetched. */
	deleteMirrored = async () => {
		if (this.running) {
			return;
		}

		await deleteMirrored(db);
		this.version += 1;
	};
}

export const syncing = new Syncing();
