import { describe, expect, it } from 'vitest';
import { PART_KINDS, visitOf } from '$lib/engine/journey/state';
import type { PartKind } from '$lib/engine/journey/types';
import { ownedRewards } from '$lib/engine/rewards';
import type { SessionMetrics } from '$lib/engine/types';
import { LAYOUT_IDS } from '$lib/keyboard/layout-ids';
import { createProfile, parseProfile } from '$lib/state/profile';
import type { Profile } from '$lib/state/types';
import { progressionFor } from './content';
import { recordJourneyPart, type JourneyRun } from './journey';
import { JOURNEY } from './journey-data';
import { REWARD_CATALOGUE } from './rewards';

const found = progressionFor(LAYOUT_IDS[0]);
if (!found) throw new Error('no progression for the first layout');
const progression = found;
const PHARE = JOURNEY.stops[0]!;
const FINISHED_AT = Date.parse('2026-12-05T09:00:00Z');
const METRICS: SessionMetrics = {
	elapsedMs: 20_000,
	totalKeystrokes: 9,
	correctKeystrokes: 3,
	errorCount: 6,
	accuracy: 100 / 3,
	correctCharsPerMinute: 9,
	wordsPerMinute: 1.8,
	perChar: { l: { attempts: 9, errors: 6, meanLatencyMs: 300 } }
};

const child = () => createProfile({ id: 'kid', name: 'Kid', now: 1, platform: 'pc' });
const run = (kind: PartKind): JourneyRun => ({
	stop: PHARE,
	kind,
	seenId: `fr.journey-text.${kind}`,
	souvenirId: PHARE.souvenirId,
	keptCopies: JOURNEY.rules.keptCopies,
	...(kind === 'copy' ? { lineCount: 3 } : {})
});

function finish(profile: Profile, kind: PartKind): Profile {
	const play =
		kind === 'write'
			? null
			: { metrics: METRICS, gameId: 'tower', finishedAt: FINISHED_AT, utcOffsetMinutes: 60 };
	return recordJourneyPart(profile, progression, REWARD_CATALOGUE, run(kind), play).profile;
}

describe('recordJourneyPart', () => {
	it('counts the keys, the game and the day, but plays no lesson and keeps no session', () => {
		const profile = finish(child(), 'copy');
		expect(profile.progress.lessons).toEqual({});
		expect(profile.progress.chars['l']).toMatchObject({ attempts: 9, errors: 6 });
		expect(profile.gamePlays).toEqual({ tower: 1 });
		expect(profile.practiceDays).toEqual(['2026-12-05']);
		expect(profile.sessions).toEqual([]);
		expect(profile.journey.copies).toEqual([
			{
				textId: 'fr.journey-text.copy',
				finishedAt: FINISHED_AT,
				correctCharsPerMinute: 9,
				accuracy: 100 / 3,
				lineCount: 3
			}
		]);
	});

	it('only keeps that something was written', () => {
		const before = child();
		const { journey, ...rest } = finish(before, 'write');
		expect({ ...rest, journey: before.journey }).toEqual(before);
		expect(visitOf(journey, PHARE.id)?.done).toEqual(['write']);
	});

	it('brings the keepsake with the third part, whatever the accuracy and the speed', () => {
		const owned = (profile: Profile) =>
			ownedRewards(REWARD_CATALOGUE, progression, profile.progress, profile.earnedRewardIds);
		let profile = child();
		for (const kind of PART_KINDS) {
			expect(owned(profile).has(PHARE.souvenirId)).toBe(false);
			profile = finish(profile, kind);
		}
		expect(owned(profile).has(PHARE.souvenirId)).toBe(true);
		expect(profile.earnedRewardIds.filter((id) => id === PHARE.souvenirId)).toHaveLength(1);
		expect(finish(profile, 'copy').earnedRewardIds).toEqual(profile.earnedRewardIds);
		expect(parseProfile(JSON.parse(JSON.stringify(profile)))).toEqual(profile);
	});
});
