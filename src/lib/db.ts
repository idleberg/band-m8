import Database from '@tauri-apps/plugin-sql';
import { fixtures } from './session';

/** The local copy of Bandcamp's data and Band M8's own (ADR 0003). Dev mode has a database of its own. */
export const db = await Database.load(
	fixtures ? 'sqlite:band-m8-fixtures.db' : 'sqlite:band-m8.db',
);
