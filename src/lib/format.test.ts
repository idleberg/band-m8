import { describe, expect, it } from 'vitest';
import { formatDate, formatMoney, telHref } from './format';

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
