/** The biggest logo file accepted. */
const maxSize = 1_000_000;

const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** The format of a logo file's bytes, `png` or `svg`, judged by what's in it, not by its name. Throws the reason when
 * it's neither or too big. */
export function checkLogo(bytes: Uint8Array): 'png' | 'svg' {
	if (bytes.length > maxSize) {
		throw new Error(`The logo is bigger than ${maxSize / 1_000_000} MB`);
	}

	if (pngSignature.every((byte, i) => bytes[i] === byte)) {
		return 'png';
	}

	if (/<svg[\s>]/u.test(new TextDecoder().decode(bytes.subarray(0, 4096)))) {
		return 'svg';
	}

	throw new Error('The logo must be an SVG or PNG image');
}
