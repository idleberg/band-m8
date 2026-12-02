import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type Rgb = [number, number, number];

/** WCAG 2.2 AA for normal text. */
const minimum = 4.5;

const css = ['../app.css', './helvetic.css']
	.map((file) => readFileSync(new URL(file, import.meta.url), 'utf8'))
	.join('\n');

const whitespace = /\s+/u;

function rgb(value: string): Rgb {
	return value.split(whitespace).map(Number) as Rgb;
}

const comment = /\/\*[\s\S]*?\*\//gu;

/** A rule without nested blocks. A rule inside @media matches on its own, without the at-rule. */
const rule = /(?<selectors>[^{}]+)\{(?<body>[^{}]*)\}/gu;

const declaration =
	/--(?<name>[\w-]+):\s*(?:light-dark\(rgb\((?<light>[\d ]+)\),\s*rgb\((?<dark>[\d ]+)\)\)|rgb\((?<both>[\d ]+)\)|var\(--(?<alias>[\w-]+)\))/gu;

/** The selectors that set the page's tokens: Base's, then Helvetic's on top. Parts like the toast redefine them for
 * themselves only. The inverted Settings page swaps light and dark, so the two appearances cover it too. */
const rootSelectors = new Set([':root', ':root[data-skin="helvetic"]']);

/** Each token as [light, dark], from its last root declaration, so Helvetic's override wins over Base. An alias such
 * as `var(--info)` takes the value of the token it names. */
function tokens() {
	const found = new Map<string, [Rgb, Rgb]>();
	const bodies = [...css.replaceAll(comment, '').matchAll(rule)]
		.filter(({ groups }) =>
			groups?.selectors?.split(',').some((selector) => rootSelectors.has(selector.trim())),
		)
		.map(({ groups }) => groups?.body ?? '')
		.join('\n');

	for (const { groups } of bodies.matchAll(declaration)) {
		const { name, light, dark, both, alias } = groups as Record<string, string>;
		const aliased = alias ? found.get(alias) : undefined;

		if (aliased) {
			found.set(name, aliased);
		} else if (light || both) {
			found.set(name, both ? [rgb(both), rgb(both)] : [rgb(light), rgb(dark)]);
		}
	}

	return found;
}

function luminance(color: Rgb) {
	const [r, g, b] = color.map((channel) => {
		const c = channel / 255;

		return c <= 0.040_45 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	}) as Rgb;

	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb) {
	const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];

	return (lighter + 0.05) / (darker + 0.05);
}

const white: [Rgb, Rgb] = [
	[255, 255, 255],
	[255, 255, 255],
];

/** Helvetic's toast text, light paper in both appearances. */
const offWhite: [Rgb, Rgb] = [
	[246, 245, 242],
	[246, 245, 242],
];

const all = tokens();

function token(name: string) {
	const value = all.get(name);

	if (!value) {
		throw new Error(`--${name} isn't declared`);
	}

	return value;
}

/** Text on its background, as the shell uses them. */
const pairs: [string, [Rgb, Rgb], [Rgb, Rgb]][] = [
	['ink on paper', token('ink'), token('paper')],
	['muted text on paper', token('muted'), token('paper')],
	['hovered tabs', token('on-highlight'), token('highlight')],
	['the error banner', white, token('accent')],
	['the update banner', white, token('notice')],
	['the status bar', white, token('status')],
	["the status bar's quieter text", token('on-status'), token('status')],
	['the toast', offWhite, token('toast')],
];

describe.each([
	['light', 0],
	['dark', 1],
] as const)('the %s appearance', (_, index) => {
	it.each(pairs)('has AA contrast for %s', (_name, text, background) => {
		expect(contrast(text[index], background[index])).toBeGreaterThanOrEqual(minimum);
	});
});
