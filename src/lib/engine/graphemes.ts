const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/**
 * Plain text, as nearly all of what is typed: the characters of ASCII and Latin, the quotes, the
 * dashes and the ellipsis. Each one is a grapheme by itself, already in NFC, and no other
 * character here joins it: it is cut without the segmenter, by far the slowest part of a draw.
 */
const PLAIN_PATTERN = /^[\n\u0020-\u007E\u00A0-\u00AC\u00AE-\u024F\u2010-\u2026]*$/u;

export function toGraphemes(text: string): string[] {
	if (PLAIN_PATTERN.test(text)) return text.split('');
	const normalized = text.normalize('NFC').replace(/\r\n?/g, '\n');
	return Array.from(segmenter.segment(normalized), (part) => part.segment);
}
