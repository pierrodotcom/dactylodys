import { toGraphemes } from './graphemes';
import { countsAs } from './typed-equivalents';

/** Fewest texts that make a choice. */
const MIN_OPTIONS = 2;

/** Whether the first character typed is enough to tell the texts apart: each has its own. */
export function haveDistinctStarts(texts: readonly string[]): boolean {
	const starts = texts.map((text) => toGraphemes(text)[0]?.toLocaleLowerCase());
	return !starts.includes(undefined) && new Set(starts).size === texts.length;
}

/** Index of the text that starts with the character typed, -1 when none does. */
export function matchingOption(options: readonly (readonly string[])[], typed: string): number {
	return options.findIndex(([first]) => first !== undefined && countsAs(typed, first));
}

/** The texts to pick from, split into graphemes; `target` is the first of them. */
export function parseOptions(
	target: readonly string[],
	choices: readonly string[]
): readonly (readonly string[])[] {
	if (choices.length < MIN_OPTIONS) throw new RangeError('A choice needs at least two texts');
	if (!haveDistinctStarts(choices)) {
		throw new RangeError('The texts of a choice must each start with their own character');
	}
	const options = choices.map(toGraphemes);
	if (options[0]?.join('') !== target.join('')) {
		throw new RangeError('The text of the session must be the first of its choices');
	}
	return options;
}
