import { describe, expect, it } from 'vitest';
import { toggleAll } from './Table.svelte';

describe('toggleAll', () => {
	it.each([
		{ ticked: 'all', start: [1, 2, 3], first: [], second: [1, 2, 3] },
		{ ticked: 'none', start: [], first: [1, 2, 3], second: [] },
		{ ticked: 'some', start: [2], first: [1, 2, 3], second: [] },
	])(
		'alternates between all and none on repeated clicks with $ticked ticked',
		({ start, first, second }) => {
			const selected = new Set<string | number>(start);

			toggleAll(selected, [1, 2, 3]);
			expect(selected).toEqual(new Set(first));

			toggleAll(selected, [1, 2, 3]);
			expect(selected).toEqual(new Set(second));

			toggleAll(selected, [1, 2, 3]);
			expect(selected).toEqual(new Set(first));
		},
	);

	it('leaves ticked rows outside the shown set as they were', () => {
		const selected = new Set<string | number>([1, 2, 9]);

		toggleAll(selected, [1, 2]);
		expect(selected).toEqual(new Set([9]));

		toggleAll(selected, [1, 2]);
		expect(selected).toEqual(new Set([1, 2, 9]));
	});
});
