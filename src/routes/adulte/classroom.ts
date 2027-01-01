import type { CopyingPace } from '$lib/engine/journey/notebook';
import type { ClassroomRules } from './adult-rules';

/** `unknown`: something is still to be measured; never a « no ». */
export type SignState = 'met' | 'not-yet' | 'unknown';

/** What the three signs are read from. */
export interface ClassroomFacts {
	/** On the new texts of the journey, `null` before the first. */
	readonly pace: CopyingPace | null;
	/** Words a minute by hand, `null` before the first measure. */
	readonly hand: number | null;
	/** The child may play without any keyboard on the screen: then it helps with nothing. */
	readonly keyboardShown: boolean;
	/** Learned keys, and those whose letter is no longer written; `null` when nothing fades. */
	readonly keys: { readonly faded: number; readonly total: number } | null;
}

export interface ClassroomSigns {
	readonly pace: SignState;
	readonly accuracy: SignState;
	readonly keyboard: SignState;
}

const sign = (met: boolean): SignState => (met ? 'met' : 'not-yet');

export function classroomSigns(
	{ pace, hand, keyboardShown, keys }: ClassroomFacts,
	rules: ClassroomRules
): ClassroomSigns {
	return {
		pace: pace === null || hand === null ? 'unknown' : sign(pace.wordsPerMinute >= hand),
		accuracy: pace === null ? 'unknown' : sign(pace.accuracy >= rules.minAccuracy),
		keyboard: !keyboardShown
			? 'met'
			: keys === null || keys.total === 0
				? 'unknown'
				: sign(keys.faded / keys.total >= rules.minFadedShare)
	};
}
