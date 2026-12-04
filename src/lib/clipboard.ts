import { errors } from '#lib/errors.svelte';
import { toast } from '#lib/toast.svelte';

/** Copies the text, confirming it in a toast named for `what`, such as "Buyer email". */
export async function copy(text: string, what: string) {
	try {
		await navigator.clipboard.writeText(text);
	} catch (e) {
		errors.report(e);

		return;
	}

	toast.show(`${what} copied to clipboard`);
}
