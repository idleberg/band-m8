import { invoke } from '@tauri-apps/api/core';

/** Saves an export where the user picks in the system's save dialog, suggesting `band-m8-<kind>-<hash>.<ext>`,
 * `<hash>` being the first seven hex digits of the bytes' SHA-256: the same export gets the same name, and a changed
 * one a new one. Resolves to the name it was saved under, or null if the dialog was cancelled. */
export async function saveExport(kind: string, ext: string, bytes: Uint8Array<ArrayBuffer>) {
	const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
	const hash = Array.from(digest.subarray(0, 4), (byte) => byte.toString(16).padStart(2, '0'))
		.join('')
		.slice(0, 7);

	// Raw bytes, so a large export doesn't travel as a JSON array of numbers
	return invoke<string | null>('save_export', bytes, {
		headers: { name: `band-m8-${kind}-${hash}.${ext}` },
	});
}
