import { relaunch } from '@tauri-apps/plugin-process';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { errors } from './errors.svelte';
import { toast } from './toast.svelte';

const millisecondsPerMinute = 60_000;
const manualCheckCooldown = millisecondsPerMinute;

// ponytail: a fixed interval, where Rinse M8 has a setting for it. Add one if six hours turns out wrong for someone.
/** How often a running app checks again after its launch check. Band M8 may run for days in the menu bar or tray. */
const checkEvery = 6 * 60 * millisecondsPerMinute;

/** App updates, as in Rinse M8: checked at launch and every six hours, then downloaded and installed from the update
 * banner. */
class Updates {
	/** The update banner's version, and its download progress once started. Dismissing it hides that version until
	 * the next launch. */
	available = $state<{ version: string; percent: number | null } | null>(null);
	/** Set while Settings' Check now button waits out its cooldown. */
	cooling = $state(false);
	#found: Update | null = null;
	#dismissed: string | null = null;
	/** Counts installs, so a cancelled one can tell it was. */
	#attempt = 0;

	// Arrow functions, so they can be passed as callbacks such as `onclick={updates.install}`

	/** Resolves to the found update, null when there is none, or undefined when the check failed or was skipped. */
	check = async () => {
		// A running download keeps the update it started with
		if (this.available && this.available.percent !== null) {
			return;
		}

		try {
			const found = await check();

			this.#found = found;

			if (found && found.version !== this.#dismissed) {
				this.available = { version: found.version, percent: null };
			}

			return found;
		} catch {
			// Being offline is normal, so a failed check stays silent
		}
	};

	/** Says so when there is no update, since the disabled button alone doesn't tell. */
	checkNow = async () => {
		this.cooling = true;

		setTimeout(() => {
			this.cooling = false;
		}, manualCheckCooldown);

		if ((await this.check()) === null) {
			const minutes = Math.ceil(manualCheckCooldown / millisecondsPerMinute);

			toast.show(
				`No update available, try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`,
			);
		}
	};

	dismiss = () => {
		this.#dismissed = this.available?.version ?? null;
		this.available = null;
	};

	/** A failed download or install brings the buttons back, so the user can retry or dismiss. */
	install = async () => {
		if (!(this.available && this.#found)) {
			return;
		}

		const { version } = this.available;
		const attempt = ++this.#attempt;
		let total = 0;
		let received = 0;

		errors.clear();
		this.available = { version, percent: 0 };

		try {
			await this.#found.download((event) => {
				if (attempt !== this.#attempt) {
					return;
				}

				if (event.event === 'Started') {
					total = event.data.contentLength ?? 0;
				} else if (event.event === 'Progress' && total) {
					received += event.data.chunkLength;
					this.available = { version, percent: Math.floor((received / total) * 100) };
				}
			});

			// Cancelled while it downloaded
			if (attempt !== this.#attempt) {
				return;
			}

			await this.#found.install();
			await relaunch();
		} catch (e) {
			if (attempt === this.#attempt) {
				errors.report(e);
				this.available = { version, percent: null };
			}
		}
	};

	/** Brings the buttons back and skips the install. The updater can't abort a download, so the running one
	 * finishes unseen. */
	cancel = () => {
		this.#attempt++;

		if (this.available) {
			this.available = { version: this.available.version, percent: null };
		}
	};

	/** Runs for the app's lifetime, from the layout. */
	init() {
		this.check();
		setInterval(this.check, checkEvery);
	}
}

export const updates = new Updates();
