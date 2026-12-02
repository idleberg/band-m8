import { describe, expect, it } from 'vitest';
import { checkLogo } from './logo';

const bytes = (text: string) => new TextEncoder().encode(text);

describe('logo check', () => {
	it('accepts a PNG and an SVG by their content', () => {
		expect(checkLogo(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe(
			'png',
		);
		expect(checkLogo(bytes('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe(
			'svg',
		);
	});

	it.each([
		['another type', bytes('GIF89a')],
		['an empty file', new Uint8Array()],
		['a file too big', new Uint8Array(1_000_001)],
	])('refuses %s', (_, file) => {
		expect(() => checkLogo(file)).toThrow();
	});
});
