import { isVisitOver, visitOf, withPartDone } from '$lib/engine/journey/state';
import type { PartKind } from '$lib/engine/journey/types';
import type { Exercise, ProgressionDefinition } from '$lib/engine/progression/types';
import type { RewardCatalogue } from '$lib/engine/rewards';
import { withEarnedRewards, withJourney } from '$lib/state/profile';
import type { Profile } from '$lib/state/types';
import type { EarnedRewards } from './companion';
import type { StopFace } from './flow';
import { recordFreePractice, type FinishedFreePractice } from './free-practice';

/**
 * A part of a stop on its way, as its screen made it: the stops themselves are fetched with those
 * screens, and the page only plays and keeps.
 */
export interface JourneyRun {
	readonly stop: StopFace;
	readonly kind: PartKind;
	readonly seenId: string;
	readonly souvenirId: string;
	/** `JourneyRules.keptCopies`. */
	readonly keptCopies: number;
	/** Lines of the text asked, for a text to copy. */
	readonly lineCount?: number;
}

/** A part played in a game. */
export interface JourneyGame extends JourneyRun {
	readonly gameId: string;
	readonly exercise: Exercise;
}

/**
 * The profile after a part of a stop. Played in a game, its keystrokes count in the results of the
 * keys and its day is counted, as in a free practice; no lesson is played. The third part, whatever
 * the results, brings the keepsake announced at the start. What the child wrote is never given here.
 */
export function recordJourneyPart(
	profile: Profile,
	progression: ProgressionDefinition,
	catalogue: RewardCatalogue | undefined,
	run: JourneyRun,
	play: FinishedFreePractice | null
): EarnedRewards {
	const practised =
		play === null
			? { profile, announced: [] }
			: recordFreePractice(profile, progression, catalogue, play);
	const journey = withPartDone(
		practised.profile.journey,
		{
			stopId: run.stop.id,
			kind: run.kind,
			seenId: run.seenId,
			gameId: play?.gameId ?? null,
			...(play !== null && run.kind === 'copy'
				? {
						copy: {
							finishedAt: play.finishedAt,
							correctCharsPerMinute: play.metrics.correctCharsPerMinute,
							accuracy: play.metrics.accuracy,
							lineCount: run.lineCount ?? null
						}
					}
				: {})
		},
		run.keptCopies
	);
	const next = withJourney(practised.profile, journey);
	const brought =
		isVisitOver(visitOf(journey, run.stop.id)) &&
		catalogue?.rewards.some(({ id }) => id === run.souvenirId) === true;
	return {
		profile: brought ? withEarnedRewards(next, [run.souvenirId]) : next,
		announced: practised.announced
	};
}
