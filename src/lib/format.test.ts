import { describe, expect, it } from 'vitest';
import { formatDate, formatMoney, mapHref, telHref } from './format';

describe('formatDate', () => {
	it("shows the system's day as YYYY-MM-DD", () => {
		expect(formatDate(new Date(2026, 0, 2, 23, 30).toISOString())).toBe('2026/01/02');
	});
});

describe('formatMoney', () => {
	it('shows the currency symbol rather than the code', () => {
		expect(formatMoney(25, 'EUR')).toContain('€');
		expect(formatMoney(25, 'EUR')).not.toContain('EUR');
	});
});

describe('telHref', () => {
	it('leaves spaces and punctuation out of the number', () => {
		expect(telHref('+1 (555) 123-4567')).toBe('tel:+15551234567');
	});
});

describe('mapHref', () => {
	const address = 'A & B\nHauptstraße 1\n10115 Berlin';
	const query = 'A%20%26%20B%2C%20Hauptstra%C3%9Fe%201%2C%2010115%20Berlin';

	it('searches Apple Maps by default, with the address on one line, encoded', () => {
		expect(mapHref(address)).toBe(`https://maps.apple.com/?q=${query}`);
	});

	it('searches Google Maps', () => {
		expect(mapHref(address, 'Google Maps')).toBe(
			`https://www.google.com/maps/search/?api=1&query=${query}`,
		);
	});

	it('searches OpenStreetMap', () => {
		expect(mapHref(address, 'OpenStreetMap')).toBe(
			`https://www.openstreetmap.org/search?query=${query}`,
		);
	});
});
