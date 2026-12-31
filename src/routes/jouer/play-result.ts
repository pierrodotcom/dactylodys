import type { RaceWinner } from '$lib/engine/ghost/race';
import { isTamingFirst, keysToTame } from '$lib/engine/progression/consolidation';
import { isTour, lessonIds } from '$lib/engine/progression/definition';
import { almostNextStar, isLessonUnlocked } from '$lib/engine/progression/progress';
import { isCloseToPassing } from '$lib/engine/progression/support';
import type { ProgressionDefinition, StarCount } from '$lib/engine/progression/types';
import type { RewardDefinition } from '$lib/engine/rewards';
import { storyAfterLesson, type StoryMoment } from '$lib/engine/story';
import type { GameOutcome } from '$lib/games/types';
import { toSessionRecord, utcOffsetAt, withSessionRecorded } from '$lib/state/journal';
import { JOURNAL_RULES } from '$lib/state/journal-rules';
import { withGamePlayed } from '$lib/state/profile';
import type { Profile } from '$lib/state/types';
import { earnRewards, shouldAskName } from './companion';
import {
	asAccurateAsGhost,
	evaluationOrNone,
	recordLessonOutcome,
	RESULT_RULES,
	withLessonSetAside
} from './lesson-outcome';
import { followingLessonId, worldOfLesson } from './map';
import { summarizeMetrics, type ResultSummary } from './summary';

/** What the result shows of a finished play. */
export interface ResultView {
	readonly lessonId: string;
	readonly stars: StarCount;
	readonly summary: ResultSummary;
	readonly hasOpenNext: boolean;
	readonly worldDone: boolean;
	/** Decided as the result opens, on the time played until then. */
	readonly suggestBreak: boolean;
	/** Stopped just short of the next star. */
	readonly almost: boolean;
	readonly saveFailed: boolean;
	/** What this play earned, announced one card after the other. */
	readonly rewards: readonly RewardDefinition[];
	/** The lesson is passed and the companion has no name yet. */
	readonly askName: boolean;
	/** What this play won of the story, told when the child leaves the result (ADR-042). */
	readonly story: readonly StoryMoment[];
	/** Who was done first, when the child raced the ghost to the end. */
	readonly race: RaceWinner | null;
	/** The play reached the accuracy that opens the next lesson. */
	readonly passed: boolean;
	/** Under that accuracy by a few points only. */
	readonly close: boolean;
	/** New keys of the lesson still to tame (`keysToTame`). */
	readonly tame: readonly string[];
	/** The play to tame them stands out: the first success of the lesson, with mistakes on them. */
	readonly tameFirst: boolean;
	/** This play set the lesson aside: the next one is open all the same. */
	readonly setAside: boolean;
	/** Typed at least as accurately as the play the ghost copies: a race is praised for that. */
	readonly asAccurateAsGhost: boolean;
	/** This play opened the grand tour of its world: one sentence says so, nothing more. */
	readonly tourOpened: boolean;
}

/** A play whose last group is typed, and what it was played with. */
export interface LessonPlay {
	readonly progression: ProgressionDefinition;
	readonly catalogue: Parameters<typeof earnRewards>[1];
	readonly story: Parameters<typeof storyAfterLesson>[0] | undefined;
	readonly lessonId: string;
	readonly gameId: string;
	readonly outcome: GameOutcome;
	readonly finishedAt: number;
	/** What the play before won of the story, kept for after this one. */
	readonly putOff: readonly StoryMoment[];
	/** "Later" was answered to the name of the companion during this visit. */
	readonly nameLater: boolean;
}

export interface PlayResult {
	readonly view: ResultView;
	/** How the play changes a profile: the one on screen now, then the one the device holds. */
	readonly record: (current: Profile) => Profile;
}

/** Prepares the result of a finished play, from the profile as it was before it. */
export function resultOfPlay(before: Profile, play: LessonPlay): PlayResult {
	const { progression, catalogue, story, lessonId, gameId, outcome, finishedAt } = play;
	const { metrics } = outcome;
	const played = (current: Profile) => {
		const recorded = recordLessonOutcome(current, progression.rules, lessonId, outcome, finishedAt);
		const earned = earnRewards(recorded.profile, catalogue, progression);
		const session = toSessionRecord({
			lessonId,
			gameId,
			finishedAt,
			utcOffsetMinutes: utcOffsetAt(finishedAt),
			metrics,
			evaluation: recorded.evaluation
		});
		return {
			evaluation: recorded.evaluation,
			announced: earned.announced,
			profile: withLessonSetAside(
				withSessionRecorded(withGamePlayed(earned.profile, gameId), session, JOURNAL_RULES),
				progression,
				lessonId
			)
		};
	};
	const { evaluation, announced, profile: next } = played(before);

	const isOpenFor = (current: Profile, id: string) =>
		isLessonUnlocked(
			progression,
			current.progress,
			id,
			current.openedWorldIds,
			current.keptOpenLessonIds
		);
	const followingId = followingLessonId(
		progression,
		next.progress,
		lessonId,
		next.openedWorldIds,
		next.keptOpenLessonIds,
		next.setAsideLessonIds
	);
	// The end of a world opens its grand tour: the result says it once, nothing proposes it.
	const tour = worldOfLesson(progression, lessonId)?.lessons.find(isTour);
	const view: ResultView = {
		lessonId,
		stars: evaluation.stars,
		summary: summarizeMetrics(metrics),
		hasOpenNext: followingId !== null && isOpenFor(next, followingId),
		worldDone:
			followingId === null && lessonIds(progression).includes(lessonId) && evaluation.unlocksNext,
		suggestBreak: false,
		almost: almostNextStar(
			progression.rules,
			(100 * metrics.correctKeystrokes) / Math.max(1, metrics.totalKeystrokes),
			evaluation.stars
		),
		saveFailed: false,
		rewards: announced,
		askName: shouldAskName(evaluation.unlocksNext, next.companion.name, play.nameLater),
		story: [
			...play.putOff,
			...(story
				? storyAfterLesson(story, progression, before.progress, next.progress, lessonId)
				: [])
		],
		race: outcome.race ?? null,
		passed: evaluation.unlocksNext,
		close: isCloseToPassing(progression.rules, RESULT_RULES.support, metrics.accuracy),
		tame: keysToTame(progression, next.progress, lessonId, RESULT_RULES.consolidation),
		tameFirst: isTamingFirst(progression, before.progress, lessonId, metrics),
		setAside:
			next.setAsideLessonIds.includes(lessonId) && !before.setAsideLessonIds.includes(lessonId),
		// The ghost raced is the one of the profile before this play: a play passed replaces it.
		asAccurateAsGhost:
			outcome.race === 'child' && asAccurateAsGhost(before, lessonId, metrics.accuracy),
		tourOpened:
			tour !== undefined &&
			tour.id !== lessonId &&
			!isOpenFor(before, tour.id) &&
			isOpenFor(next, tour.id)
	};
	return { view, record: (current) => played(current).profile };
}

/** What is shown of a play that could not be recorded: its stars and its numbers, nothing won. */
export function unrecordedResult(
	progression: ProgressionDefinition,
	lessonId: string,
	outcome: GameOutcome
): ResultView {
	const { stars, unlocksNext } = evaluationOrNone(progression.rules, outcome.metrics);
	return {
		lessonId,
		stars,
		summary: summarizeMetrics(outcome.metrics),
		hasOpenNext: false,
		worldDone: false,
		suggestBreak: false,
		almost: false,
		saveFailed: true,
		rewards: [],
		askName: false,
		story: [],
		race: outcome.race ?? null,
		passed: unlocksNext,
		close: isCloseToPassing(progression.rules, RESULT_RULES.support, outcome.metrics.accuracy),
		tame: [],
		tameFirst: false,
		setAside: false,
		asAccurateAsGhost: false,
		tourOpened: false
	};
}
