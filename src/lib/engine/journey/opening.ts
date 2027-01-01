import { isDetour } from '../progression/definition';
import { isLessonPassed } from '../progression/progress';
import type { ProgressionDefinition, ProgressState } from '../progression/types';
import type { JourneyState } from './types';

/** The last lesson on the way: its keys, its helps and its handling of mistakes are those of the journey. */
export function lastLessonId({ worlds }: Pick<ProgressionDefinition, 'worlds'>): string | null {
	return (
		worlds.flatMap(({ lessons }) => lessons).findLast((lesson) => !isDetour(lesson))?.id ?? null
	);
}

/**
 * The journey opens once every lesson on the way of the last world is passed, or was set aside after
 * several aided plays: no lesson keeps a child out. Once started, it never closes again.
 */
export function isJourneyOpen(
	{ rules, worlds }: Pick<ProgressionDefinition, 'rules' | 'worlds'>,
	progress: ProgressState,
	setAsideLessonIds: readonly string[],
	journey: JourneyState
): boolean {
	if (journey.visits.length > 0) return true;
	const way = worlds.at(-1)?.lessons.filter((lesson) => !isDetour(lesson)) ?? [];
	return (
		way.length > 0 &&
		way.every(({ id }) => setAsideLessonIds.includes(id) || isLessonPassed(rules, progress, id))
	);
}
