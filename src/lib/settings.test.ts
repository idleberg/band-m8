import { describe, expect, it } from 'vitest';
import { filterSettings, linkSettings } from './settings';

const general = {
	heading: 'General',
	settings: [
		'Font Epilogue Lextrall Mulish Sofia Sans',
		'Order checks Off 5 min 1 h notify about new paid orders',
	],
};

describe('filterSettings', () => {
	it('shows a setting whose own text contains the query, ignoring case', () => {
		expect(filterSettings([general], 'MULISH')).toEqual([[true, false]]);
	});

	it('shows every setting in a section whose heading matches', () => {
		const bandcamp = {
			heading: 'Bandcamp',
			settings: ['Bands Rough Trade', 'Connection Disconnect'],
		};

		expect(filterSettings([general, bandcamp], 'bandcamp')).toEqual([
			[false, false],
			[true, true],
		]);
	});

	it('shows every setting for an empty query', () => {
		expect(filterSettings([general], '')).toEqual([[true, true]]);
	});
});

describe('linkSettings', () => {
	const sections = [
		{ id: 'general', settings: [[], ['font']] },
		{ id: 'bandcamp', settings: [['client-id', 'client-secret']] },
	];

	it('shows the whole section a link names', () => {
		expect(linkSettings(sections, 'general')).toEqual([[true, true], [false]]);
	});

	it('shows only the setting with the linked id inside it', () => {
		expect(linkSettings(sections, 'client-secret')).toEqual([[false, false], [true]]);
	});

	it('names nothing for an unknown id', () => {
		expect(linkSettings(sections, 'nonsense')).toBeUndefined();
	});

	it('names nothing without an id, though settings without one have an empty id', () => {
		expect(linkSettings([{ id: '', settings: [['']] }], '')).toBeUndefined();
	});
});
