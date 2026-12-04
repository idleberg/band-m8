import { afterEach, expect, it, vi } from 'vitest';
import { copy } from './clipboard';
import { errors } from './errors.svelte';
import { toast } from './toast.svelte';

afterEach(() => {
	vi.unstubAllGlobals();
	toast.hide();
	errors.clear();
});

it('copies the text and confirms it in a toast', async () => {
	const writeText = vi.fn(async () => {});

	vi.stubGlobal('navigator', { clipboard: { writeText } });
	await copy('ana@example.com', 'Buyer email');
	expect(writeText).toHaveBeenCalledWith('ana@example.com');
	expect(toast.message).toBe('Buyer email copied to clipboard');
	expect(errors.message).toBe('');
});

it('reports a failed copy as an error, without the toast', async () => {
	vi.stubGlobal('navigator', {
		clipboard: {
			writeText: async () => {
				throw new Error('Clipboard denied');
			},
		},
	});
	await copy('ana@example.com', 'Buyer email');
	expect(errors.message).toBe('Error: Clipboard denied');
	expect(toast.message).toBe('');
});
