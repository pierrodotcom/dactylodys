import { describe, expect, it } from 'vitest';
import { lessonIds } from '$lib/engine/progression/definition';
import type { SessionMetrics } from '$lib/engine/types';
import type { GameOutcome } from '$lib/games/types';
import { createProfile, withAdultWords } from '$lib/state/profile';
import { progressionFor } from './content';
import { resultOfPlay, unrecordedResult, type LessonPlay } from './play-result';
import { rewardCatalogueFor } from './rewards';
import { storyFor } from './story';

const profile = createProfile({ id: 'a', name: 'Lou', now: 10, platform: 'pc' });
const progression = progressionFor(profile.settings.layoutId);
if (!progression) throw new Error('no progression for the default keyboard');
const [FIRST = ''] = lessonIds(progression);
const FINISHED_AT = 1_700_000_000_000;

function outcome(accuracy: number): GameOutcome {
	const metrics: SessionMetrics = {
		elapsedMs: 3000,
		totalKeystrokes: 20,
		correctKeystrokes: accuracy / 5,
		errorCount: 20 - accuracy / 5,
		accuracy,
		correctCharsPerMinute: 200,
		wordsPerMinute: 40,
		perChar: { f: { attempts: 20, errors: 20 - accuracy / 5, meanLatencyMs: 300 } }
	};
	return { metrics, pace: [{ correctChars: 20, activeMs: 3000 }] };
}

function play(changes: Partial<LessonPlay> = {}): LessonPlay {
	return {
		progression: progression as LessonPlay['progression'],
		catalogue: rewardCatalogueFor(progression as LessonPlay['progression']),
		story: storyFor(progression as LessonPlay['progression']),
		lessonId: FIRST,
		gameId: 'hatching',
		outcome: outcome(100),
		finishedAt: FINISHED_AT,
		putOff: [],
		nameLater: false,
		...changes
	};
}

describe('resultOfPlay', () => {
	it('records the lesson, its session and its game, once each', () => {
		const { view, record } = resultOfPlay(profile, play());
		const after = record(profile);
		expect(view).toMatchObject({ lessonId: FIRST, stars: 3, passed: true, hasOpenNext: true });
		expect(after.progress.lessons[FIRST]).toMatchObject({ stars: 3, attempts: 1 });
		expect(after.sessions.map((session) => session.lessonId)).toEqual([FIRST]);
		expect(after.gamePlays).toEqual({ hatching: 1 });
	});

	it('records on the profile the device holds, whatever the one on screen was', () => {
		const { record } = resultOfPlay(profile, play());
		const held = withAdultWords(profile, ['chat']);
		expect(record(held).adultWords).toEqual(held.adultWords);
		expect(record(held).sessions).toHaveLength(1);
	});

	it('puts one more play first after a first success with mistakes on the new keys, then never again', () => {
		const first = resultOfPlay(profile, play({ outcome: outcome(90) }));
		expect(first.view).toMatchObject({ passed: true, tameFirst: true });
		expect(first.view.tame).not.toEqual([]);

		const second = resultOfPlay(first.record(profile), play({ outcome: outcome(90) }));
		expect(second.view.tameFirst).toBe(false);

		// Not one mistake: « Leçon suivante » first, even the first time.
		expect(resultOfPlay(profile, play()).view.tameFirst).toBe(false);
	});

	it('leaves the next lesson closed and wins nothing under the threshold', () => {
		const { view } = resultOfPlay(profile, play({ outcome: outcome(40) }));
		expect(view).toMatchObject({ stars: 0, passed: false, hasOpenNext: false, askName: false });
		expect(view.rewards).toEqual([]);
	});

	it('sets a lesson aside after two aided plays under the threshold: the next one opens (D-08)', () => {
		let current = profile;
		const results = Array.from({ length: 5 }, () => {
			const { view, record } = resultOfPlay(current, play({ outcome: outcome(40) }));
			current = record(current);
			return view;
		});
		const [, SECOND = ''] = lessonIds(progression);

		expect(results.map((view) => view.setAside)).toEqual([false, false, false, true, false]);
		expect(results.map((view) => view.hasOpenNext)).toEqual([false, false, false, true, true]);
		expect(results[3]).toMatchObject({ passed: false, stars: 0, rewards: [], askName: false });
		expect(current.keptOpenLessonIds).toEqual([SECOND]);
		expect(current.setAsideLessonIds).toEqual([FIRST]);
		expect(current.progress.lessons[FIRST]?.stars).toBe(0);

		// Passed later, it gives its stars as any other.
		const { view, record } = resultOfPlay(current, play());
		expect(view).toMatchObject({ stars: 3, hasOpenNext: true, setAside: false });
		expect(record(current).progress.lessons[FIRST]?.stars).toBe(3);
	});

	it('sets nothing aside once the lesson was passed', () => {
		let current = resultOfPlay(profile, play()).record(profile);
		for (let index = 0; index < 6; index++) {
			current = resultOfPlay(current, play({ outcome: outcome(40) })).record(current);
		}
		expect(current.setAsideLessonIds).toEqual([]);
		expect(current.keptOpenLessonIds).toEqual([]);
	});

	it('tells first what the play before won of the story', () => {
		const putOff = [{ worldId: 'w', art: 'kept', text: 'kept' }] as unknown as LessonPlay['putOff'];
		const { view } = resultOfPlay(profile, play({ putOff }));
		expect(view.story[0]).toBe(putOff[0]);
	});

	it('never decides the break: it depends on the time played when the result opens', () => {
		expect(resultOfPlay(profile, play()).view.suggestBreak).toBe(false);
	});
});

describe('unrecordedResult', () => {
	it('shows the stars of the play, wins nothing and says it is not kept', () => {
		expect(unrecordedResult(play().progression, FIRST, outcome(100))).toMatchObject({
			stars: 3,
			passed: true,
			hasOpenNext: false,
			saveFailed: true,
			rewards: []
		});
	});
});
