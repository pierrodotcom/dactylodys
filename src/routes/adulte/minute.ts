import { nextMinuteText, parseMinuteTexts, type MinuteText } from '$lib/engine/minute-copy';
import { learnedChars, lessonIds } from '$lib/engine/progression/definition';
import { isLessonPassed } from '$lib/engine/progression/progress';
import type { ProgressionDefinition } from '$lib/engine/progression/types';
import type { KeyboardSample, Profile } from '$lib/state/types';
import minuteData from '../../../content/fr/adult/minute-texts.json';

export const MINUTE_TEXTS = parseMinuteTexts(minuteData);

/** The text to copy now, or the lesson after which the child knows enough keys for one. */
export type NextMinute =
	{ readonly text: MinuteText } | { readonly text: null; readonly afterLessonId: string | null };

/** From the lessons passed: a world the adult opened ahead says nothing of the keys known. */
export function nextMinute(
	progression: ProgressionDefinition,
	profile: Pick<Profile, 'progress' | 'keyboardSamples'>
): NextMinute {
	const ids = lessonIds(progression);
	const textAt = (lessonId: string) =>
		nextMinuteText(MINUTE_TEXTS, learnedChars(progression, lessonId), profile.keyboardSamples);
	const last = ids.findLast((id) => isLessonPassed(progression.rules, profile.progress, id));
	const text = last === undefined ? null : textAt(last);
	return text === null
		? { text, afterLessonId: ids.find((id) => textAt(id) !== null) ?? null }
		: { text };
}

/** The profile with one more minute of copying, after the others. */
export function withKeyboardSample(profile: Profile, sample: KeyboardSample): Profile {
	return { ...profile, keyboardSamples: [...profile.keyboardSamples, sample] };
}
