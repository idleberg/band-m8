import { expect, it } from 'vitest';
import { confirm, confirmation } from './confirm.svelte';

const question = {
	title: 'Disconnect',
	message: 'Disconnect from Bandcamp?',
	action: 'Disconnect',
};

it('shows the question until it is confirmed', async () => {
	const answer = confirm(question);

	expect(confirmation.question).toEqual(question);
	confirmation.answer(true);
	expect(await answer).toBe(true);
	expect(confirmation.question).toBeNull();
});

it('resolves false when declined', async () => {
	const answer = confirm(question);

	confirmation.answer(false);
	expect(await answer).toBe(false);
	expect(confirmation.question).toBeNull();
});

it('unchecks the option whenever a question shows', () => {
	confirmation.checked = true;
	confirm({ ...question, option: 'Also delete all mirrored data' });

	expect(confirmation.checked).toBe(false);
	confirmation.answer(true);
});

it('declines a second question while one is showing', async () => {
	const first = confirm(question);

	expect(await confirm({ ...question, title: 'Other' })).toBe(false);
	expect(confirmation.question).toEqual(question);
	confirmation.answer(true);
	expect(await first).toBe(true);
});
