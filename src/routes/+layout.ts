import '@fontsource/mulish/400.css';
import '@fontsource/mulish/700.css';
import '@fontsource/sofia-sans/400.css';
import '@fontsource/sofia-sans/700.css';
import '@fontsource/lextrall/400.css';
import '@fontsource/lextrall/700.css';
import '@fontsource/epilogue/400.css';
import '@fontsource/epilogue/700.css';
import '../app.css';
import '../themes/helvetic.css';
import { redirect } from '@sveltejs/kit';
import { errors } from '#lib/errors.svelte';
import { session } from '#lib/session';
import { syncing } from '#lib/syncing.svelte';

// Tauri doesn't have a Node.js server to do proper SSR, so adapter-static serves an SPA fallback instead
// See: https://v2.tauri.app/start/frontend/sveltekit/ for more info
export const ssr = false;

/** Runs once at launch. The very first launch shows the welcome view, where Connect is. Without credentials after that, the app opens Settings. A keychain that can't be read
 * leaves the app disconnected, with the error in the banner, rather than without a page. Connected, a sync starts in
 * the background, and the tables show the local copy meanwhile. */
export const load = async ({ untrack, url }) => {
	try {
		await session.init();
	} catch (e) {
		errors.report(e);
	}

	syncing.run();

	if (!session.connected && syncing.lastCheck && untrack(() => url.pathname) !== '/settings') {
		redirect(307, '/settings');
	}
};
