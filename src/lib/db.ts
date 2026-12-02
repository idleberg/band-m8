import { invoke } from '@tauri-apps/api/core';
import Database from '@tauri-apps/plugin-sql';
import { today } from './format';
import { fixtures } from './session';

/** The local copy of Bandcamp's data and Band M8's own (ADR 0003). Dev mode has a database of its own. */
export const db = await Database.load(
	fixtures ? 'sqlite:band-m8-fixtures.db' : 'sqlite:band-m8.db',
);

/** On launch, a copy of the database once a day, of which Rust keeps the last 7. Dev mode's fixtures get none. */
export async function backUp() {
	if (fixtures) {
		return;
	}

	const path = await invoke<string | null>('backup_path', { day: today() });

	if (path) {
		await db.execute('VACUUM INTO ?', [path]);
	}
}
