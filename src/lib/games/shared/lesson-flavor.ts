import { lessonFlavors, type LessonFlavor } from '../../engine/rewards/flavor';
import azertyDecouverte from '../../../../content/fr/progression/azerty-decouverte.json';

/**
 * The flavour of the lessons of the progressions shipped (2026-12-14), read in their data: a game
 * knows its lesson by the identifier of its exercise, nothing else. A progression added to the play
 * route is added here too (`lesson-flavor.test.ts` checks both lists).
 */
const FLAVORS = lessonFlavors([azertyDecouverte]);

/** Rank and world theme of a lesson; `undefined` for an exercise that is no lesson of a progression. */
export function flavorOfLesson(lessonId: string): LessonFlavor | undefined {
	return FLAVORS.get(lessonId);
}

/** Rank of a lesson in its progression; 0 for an exercise that is no lesson of a progression. */
export function lessonRankOf(lessonId: string): number {
	return FLAVORS.get(lessonId)?.rank ?? 0;
}

/** Every lesson whose flavour is known, in the order of the progressions. */
export function flavoredLessonIds(): readonly string[] {
	return [...FLAVORS.keys()];
}
