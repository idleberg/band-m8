import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Db } from './orders';

const migrations = new URL('../../src-tauri/migrations/', import.meta.url);

/** For tests: the real schema in memory, every migration in order, behind the same two methods tauri-plugin-sql's
 * `Database` has. */
export function database(): Db {
	const db = new DatabaseSync(':memory:');

	for (const file of readdirSync(migrations).sort()) {
		db.exec(readFileSync(new URL(file, migrations), 'utf8'));
	}

	return {
		execute: (sql, params = []) =>
			Promise.resolve(db.prepare(sql).run(...(params as SQLInputValue[]))),
		select: <T>(sql: string, params: unknown[] = []) =>
			Promise.resolve(db.prepare(sql).all(...(params as SQLInputValue[])) as T),
	};
}
