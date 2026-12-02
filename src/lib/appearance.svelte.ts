import { getCurrentWindow } from '@tauri-apps/api/window';

export type Appearance = 'light' | 'dark';

/** Light, dark, or following the system. Shared by the toggle in Settings and the palette's command. */
class AppearanceSetting {
	/** `undefined` follows the system appearance. Stored as `theme`, which app.html reads before the first paint. */
	current = $state(document.documentElement.dataset.theme as Appearance | undefined);

	set = (value: Appearance | undefined) => {
		this.current = value;

		if (value) {
			document.documentElement.dataset.theme = value;
			localStorage.setItem('theme', value);
		} else {
			delete document.documentElement.dataset.theme;
			localStorage.removeItem('theme');
		}

		// The title bar follows the window's theme, not the page's
		getCurrentWindow()
			.setTheme(value ?? null)
			.catch(console.error);
	};

	/** Switches to the opposite of what shows now, the system's appearance included. */
	toggle = () => {
		const dark = this.current
			? this.current === 'dark'
			: matchMedia('(prefers-color-scheme: dark)').matches;

		this.set(dark ? 'light' : 'dark');
	};
}

export const appearance = new AppearanceSetting();
