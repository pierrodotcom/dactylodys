import { CHARS_PER_WORD } from '../metrics';
import { median } from '../progression/pace';
import type {
	JourneyCopy,
	JourneyDefinition,
	JourneyRules,
	JourneyText,
	StopDefinition
} from './types';

/**
 * What the profile keeps of the copies, oldest first: the `count` most recent ones, and the first and
 * the last one of every text, so that no page of the notebook is ever lost.
 */
export function keptCopiesOf(copies: readonly JourneyCopy[], count: number): JourneyCopy[] {
	const recentFrom = copies.length - count;
	return copies.filter(
		({ textId }, i) =>
			i >= recentFrom ||
			copies.findIndex((copy) => copy.textId === textId) === i ||
			copies.findLastIndex((copy) => copy.textId === textId) === i
	);
}

/** A copy as its page shows it. */
export interface NotebookCopy {
	readonly lines: readonly string[];
	readonly correctCharsPerMinute: number;
	readonly accuracy: number;
}

/** A page of the notebook: a text the child copied, its last copy and, once done again, its first. */
export interface NotebookPage {
	readonly stop: StopDefinition;
	readonly text: JourneyText;
	readonly latest: NotebookCopy;
	readonly first: NotebookCopy | null;
}

/** The pages in the order the texts were first copied; a text the journey no longer holds has none. */
export function notebookPages(
	{ stops }: Pick<JourneyDefinition, 'stops'>,
	copies: readonly JourneyCopy[]
): NotebookPage[] {
	const pages: NotebookPage[] = [];
	copies.forEach((first, i) => {
		if (copies.findIndex(({ textId }) => textId === first.textId) !== i) return;
		for (const stop of stops) {
			const text = stop.parts.copy.texts.find(({ id }) => id === first.textId);
			if (text === undefined) continue;
			const latest = copies.findLast(({ textId }) => textId === text.id) as JourneyCopy;
			// A copy that does not say how many lines it had: the least it can have been.
			const shown = ({ lineCount, correctCharsPerMinute, accuracy }: JourneyCopy) => ({
				lines: text.lines.slice(0, lineCount ?? text.ends[0]),
				correctCharsPerMinute,
				accuracy
			});
			pages.push({
				stop,
				text,
				latest: shown(latest),
				first: latest === first ? null : shown(first)
			});
		}
	});
	return pages;
}

/**
 * The copies of a text the child did not have in its fingers: met for the first time, or after
 * `freshAfterCopies` copies since. One done again at once says nothing of the pace in class.
 */
export function freshCopies(
	copies: readonly JourneyCopy[],
	{ freshAfterCopies }: Pick<JourneyRules, 'freshAfterCopies'>
): JourneyCopy[] {
	return copies.filter(({ textId }, i) => {
		const before = copies.slice(0, i).findLastIndex((copy) => copy.textId === textId);
		return before === -1 || i - before > freshAfterCopies;
	});
}

/** How the child copies a new text at the keyboard: medians of its most recent ones. */
export interface CopyingPace {
	readonly wordsPerMinute: number;
	readonly accuracy: number;
	/** Copies it is read from. */
	readonly count: number;
}

/** `null` before the first copy. */
export function copyingPace(
	copies: readonly JourneyCopy[],
	rules: Pick<JourneyRules, 'freshAfterCopies' | 'paceCopies'>
): CopyingPace | null {
	const read = freshCopies(copies, rules).slice(-rules.paceCopies);
	if (read.length === 0) return null;
	return {
		wordsPerMinute: median(read.map((copy) => copy.correctCharsPerMinute)) / CHARS_PER_WORD,
		accuracy: median(read.map((copy) => copy.accuracy)),
		count: read.length
	};
}
