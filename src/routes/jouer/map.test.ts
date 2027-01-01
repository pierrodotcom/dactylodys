import { describe, expect, it } from 'vitest';
import { applyLessonResult, emptyProgress } from '$lib/engine/progression/progress';
import { lessonIds } from '$lib/engine/progression/definition';
import { loadShippedProgressions } from '$lib/engine/progression/test-support';
import type {
	LessonDefinition,
	ProgressionDefinition,
	ProgressState,
	StarCount
} from '$lib/engine/progression/types';
import type { SessionMetrics } from '$lib/engine/types';
import {
	companionSpot,
	focusLessonId,
	foldedOnArrival,
	followingLessonId,
	isFoldedOnArrival,
	isOpenOnMap,
	layoutMap,
	lessonStars,
	lessonStatus,
	mapMoveForKey,
	mapWorldOf,
	moveOnMap,
	nextLessonId,
	showsKeysHint,
	tourOfWorld,
	worldOfLesson,
	worldStars,
	worldsToCome,
	type LessonStatus,
	type MapWorld,
	type WorldMapLayout
} from './map';

const [{ progression }] = loadShippedProgressions() as [
	ReturnType<typeof loadShippedProgressions>[number]
];
const IDS = lessonIds(progression);

function metrics(accuracy: number): SessionMetrics {
	return {
		elapsedMs: 1000,
		totalKeystrokes: 100,
		correctKeystrokes: accuracy,
		errorCount: 100 - accuracy,
		accuracy,
		correctCharsPerMinute: 0,
		wordsPerMinute: 0,
		perChar: {}
	};
}

function played(progress: ProgressState, lessonId: string, accuracy: number, stars: StarCount) {
	return applyLessonResult(
		progress,
		{
			lessonId,
			metrics: metrics(accuracy),
			evaluation: { stars, unlocksNext: accuracy >= progression.rules.unlockAccuracy },
			completedAt: 1
		},
		progression.rules
	);
}

describe('lessonStatus', () => {
	it('opens the first lesson and closes the others for a new player', () => {
		const statuses = IDS.map((id) => lessonStatus(progression, emptyProgress(), id, []));

		expect(statuses[0]).toBe('current');
		expect(statuses.slice(1).every((status) => status === 'locked')).toBe(true);
	});

	it('marks a passed lesson as done and opens the next one', () => {
		const progress = played(emptyProgress(), IDS[0] as string, 100, 3);

		expect(lessonStatus(progression, progress, IDS[0] as string, [])).toBe('done');
		expect(lessonStatus(progression, progress, IDS[1] as string, [])).toBe('current');
		expect(lessonStatus(progression, progress, IDS[2] as string, [])).toBe('locked');
	});

	it('keeps a lesson open, not done, when it was played below the unlock accuracy', () => {
		const progress = played(emptyProgress(), IDS[0] as string, 40, 0);

		expect(lessonStatus(progression, progress, IDS[0] as string, [])).toBe('current');
		expect(lessonStatus(progression, progress, IDS[1] as string, [])).toBe('locked');
	});

	it('treats the exact unlock accuracy as passed', () => {
		const progress = played(emptyProgress(), IDS[0] as string, progression.rules.unlockAccuracy, 1);

		expect(lessonStatus(progression, progress, IDS[0] as string, [])).toBe('done');
	});
});

describe('lessonStars', () => {
	it('returns the best stars of a lesson, zero when never played', () => {
		const progress = played(emptyProgress(), IDS[0] as string, 100, 3);

		expect(lessonStars(progress, IDS[0] as string)).toBe(3);
		expect(lessonStars(progress, IDS[1] as string)).toBe(0);
	});
});

describe('nextLessonId', () => {
	it('returns the lesson that follows, null after the last one or for an unknown lesson', () => {
		expect(nextLessonId(progression, IDS[0] as string)).toBe(IDS[1]);
		expect(nextLessonId(progression, IDS[IDS.length - 1] as string)).toBeNull();
		expect(nextLessonId(progression, 'fr.lesson.unknown')).toBeNull();
	});
});

function lessonOf(id: string): LessonDefinition {
	return {
		id,
		title: `Title of ${id}`,
		intro: 'Intro.',
		newChars: ['f'],
		words: [],
		mix: { drills: 1, words: 0, phrases: 0 },
		unlocks: [],
		groupCount: 3,
		targetLength: 10,
		groupLength: [2, 3]
	};
}

/** Three worlds of two lessons each, the second world offering no game list. */
const MANY_WORLDS: ProgressionDefinition = {
	schemaVersion: 1,
	id: 'xx.progression.many',
	locale: 'xx',
	layoutIds: [],
	rules: {
		unlockAccuracy: 80,
		starThresholds: [80, 90, 97],
		newCharWeight: 0.6,
		weakCharBoost: 0,
		themeBoost: 0,
		newCharMinCount: 0,
		recentCharWindow: 30
	},
	worlds: [1, 2, 3].map((index) => ({
		id: `xx.world.${index}`,
		title: `World ${index}`,
		themeId: `theme-${index}`,
		gameIds: ['hatching'],
		lessons: [lessonOf(`xx.lesson.${index}a`), lessonOf(`xx.lesson.${index}b`)]
	}))
};

const MANY_IDS = lessonIds(MANY_WORLDS);

function passed(count: number): ProgressState {
	return MANY_IDS.slice(0, count).reduce(
		(progress, id) =>
			applyLessonResult(
				progress,
				{
					lessonId: id,
					metrics: metrics(100),
					evaluation: { stars: 3, unlocksNext: true },
					completedAt: 1
				},
				MANY_WORLDS.rules
			),
		emptyProgress()
	);
}

describe('layoutMap', () => {
	it('shows every world one after the other, with all their lessons, closed ones too', () => {
		const layout = layoutMap(MANY_WORLDS, emptyProgress(), []);

		expect(layout.worlds.map((world) => world.title)).toEqual(['World 1', 'World 2', 'World 3']);
		expect(layout.worlds.map((world) => world.lessons.length)).toEqual([2, 2, 2]);
		expect(layout.worlds.flatMap((world) => world.lessons.map((lesson) => lesson.status))).toEqual([
			'current',
			'locked',
			'locked',
			'locked',
			'locked',
			'locked'
		]);
	});

	it('numbers the lessons along the whole path, not world by world', () => {
		const layout = layoutMap(MANY_WORLDS, emptyProgress(), []);

		expect(layout.worlds.flatMap((world) => world.lessons.map((lesson) => lesson.number))).toEqual([
			1, 2, 3, 4, 5, 6
		]);
	});

	it('alternates the side of the lessons along the whole path', () => {
		const layout = layoutMap(MANY_WORLDS, emptyProgress(), []);

		expect(layout.worlds.flatMap((world) => world.lessons.map((lesson) => lesson.side))).toEqual([
			0, 1, 0, 1, 0, 1
		]);
	});

	it('marks the first world as current for a new player', () => {
		const layout = layoutMap(MANY_WORLDS, emptyProgress(), []);

		expect(layout.worlds.map((world) => world.current)).toEqual([true, false, false]);
		expect(layout.focusId).toBe('xx.lesson.1a');
	});

	it('marks the world of the most advanced open lesson as current', () => {
		const layout = layoutMap(MANY_WORLDS, passed(3), []);

		expect(layout.worlds.map((world) => world.current)).toEqual([false, true, false]);
		expect(layout.focusId).toBe('xx.lesson.2b');
	});

	it('moves to the next world as soon as its first lesson opens', () => {
		const layout = layoutMap(MANY_WORLDS, passed(2), []);

		expect(layout.worlds.map((world) => world.current)).toEqual([false, true, false]);
		expect(layout.focusId).toBe('xx.lesson.2a');
	});

	it('keeps the last lesson in focus when everything is passed', () => {
		const layout = layoutMap(MANY_WORLDS, passed(MANY_IDS.length), []);

		expect(layout.focusId).toBe('xx.lesson.3b');
		expect(layout.worlds.map((world) => world.current)).toEqual([false, false, true]);
		expect(layout.worlds.flatMap((world) => world.lessons.map((lesson) => lesson.status))).toEqual(
			Array(6).fill('done')
		);
	});

	it('gives the stars of every lesson, in any world', () => {
		const layout = layoutMap(MANY_WORLDS, passed(3), []);

		expect(layout.worlds.flatMap((world) => world.lessons.map((lesson) => lesson.stars))).toEqual([
			3, 3, 3, 0, 0, 0
		]);
	});

	it('handles a progression without world', () => {
		const layout = layoutMap({ ...MANY_WORLDS, worlds: [] }, emptyProgress(), []);

		expect(layout).toEqual({ worlds: [], focusId: null, finished: false });
	});
});

describe('focusLessonId', () => {
	it('is the lesson to play: the open one that is not passed yet', () => {
		expect(focusLessonId(MANY_WORLDS, passed(4), [])).toBe('xx.lesson.3a');
	});
});

/** The same lessons passed, whatever the order they were passed in. */
function passedLessons(...ids: string[]): ProgressState {
	return ids.reduce(
		(progress, id) =>
			applyLessonResult(
				progress,
				{
					lessonId: id,
					metrics: metrics(100),
					evaluation: { stars: 3, unlocksNext: true },
					completedAt: 1
				},
				MANY_WORLDS.rules
			),
		emptyProgress()
	);
}

describe('a child who passed lessons in another order (ADR-075)', () => {
	// The first world, then the first lesson of the third: the second world came after it then.
	const progress = passedLessons('xx.lesson.1a', 'xx.lesson.1b', 'xx.lesson.3a');

	it('finds every lesson up to the furthest passed one open, and what was passed done', () => {
		const layout = layoutMap(MANY_WORLDS, progress, []);
		expect(layout.worlds.flatMap((world) => world.lessons.map((lesson) => lesson.status))).toEqual([
			'done',
			'done',
			'current',
			'current',
			'done',
			'current'
		]);
		expect(layout.worlds.flatMap((world) => world.lessons.map((lesson) => lesson.stars))).toEqual([
			3, 3, 0, 0, 3, 0
		]);
	});

	it('is led to the first lesson on the way not passed yet, not to the furthest one', () => {
		const layout = layoutMap(MANY_WORLDS, progress, []);
		expect(layout.focusId).toBe('xx.lesson.2a');
		expect(layout.worlds.map((world) => world.current)).toEqual([false, true, false]);
	});

	it('goes on from a world the adult opened ahead, while it has a lesson to play', () => {
		expect(focusLessonId(MANY_WORLDS, progress, ['xx.world.3'])).toBe('xx.lesson.3b');
		const done = passedLessons('xx.lesson.1a', 'xx.lesson.1b', 'xx.lesson.3a', 'xx.lesson.3b');
		expect(focusLessonId(MANY_WORLDS, done, ['xx.world.3'])).toBe('xx.lesson.2a');
	});

	it('keeps open a lesson kept open by the profile, without being led there', () => {
		const kept = ['xx.lesson.2a'];
		const fresh = passedLessons('xx.lesson.1a');
		expect(lessonStatus(MANY_WORLDS, fresh, 'xx.lesson.2a', [])).toBe('locked');
		expect(lessonStatus(MANY_WORLDS, fresh, 'xx.lesson.2a', [], kept)).toBe('current');
		expect(lessonStatus(MANY_WORLDS, fresh, 'xx.lesson.2b', [], kept)).toBe('locked');
		const layout = layoutMap(MANY_WORLDS, fresh, [], kept);
		expect(layout.focusId).toBe('xx.lesson.1b');
		expect(isOpenOnMap(layout, 'xx.lesson.2a')).toBe(true);
		expect(focusLessonId(MANY_WORLDS, fresh, [], kept)).toBe('xx.lesson.1b');
	});
});

describe('followingLessonId', () => {
	it('is the lesson after this one for a child who follows the way', () => {
		expect(followingLessonId(MANY_WORLDS, passed(3), 'xx.lesson.2a', [])).toBe('xx.lesson.2b');
		// Playing an old lesson again leads to the one after it, passed or not.
		expect(followingLessonId(MANY_WORLDS, passed(4), 'xx.lesson.1a', [])).toBe('xx.lesson.1b');
		expect(followingLessonId(MANY_WORLDS, passed(6), 'xx.lesson.3b', [])).toBeNull();
		expect(followingLessonId(MANY_WORLDS, passed(6), 'xx.lesson.unknown', [])).toBeNull();
	});

	it('leads to the closed lesson after this one when this one is not passed: nothing opens', () => {
		expect(followingLessonId(MANY_WORLDS, passed(2), 'xx.lesson.2a', [])).toBe('xx.lesson.2b');
	});

	it('does not send a child on while a lesson that now comes before waits to be played', () => {
		// The first world and the whole third: the second world came after it when they were passed.
		const progress = passedLessons('xx.lesson.1a', 'xx.lesson.1b', 'xx.lesson.3a');
		const further = passedLessons('xx.lesson.1a', 'xx.lesson.1b', 'xx.lesson.3a', 'xx.lesson.3b');
		// From a lesson further on, to the first one that waits; then from one to the next.
		expect(followingLessonId(MANY_WORLDS, progress, 'xx.lesson.3a', [])).toBe('xx.lesson.2a');
		const caughtUp = passedLessons('xx.lesson.1a', 'xx.lesson.1b', 'xx.lesson.3a', 'xx.lesson.2a');
		expect(followingLessonId(MANY_WORLDS, caughtUp, 'xx.lesson.2a', [])).toBe('xx.lesson.2b');
		// After the last lesson nothing follows, whatever waits.
		expect(followingLessonId(MANY_WORLDS, further, 'xx.lesson.3b', [])).toBeNull();
	});

	it('goes on in a world the adult opened ahead, whatever waits before it', () => {
		const progress = passedLessons('xx.lesson.1a', 'xx.lesson.3a');
		expect(followingLessonId(MANY_WORLDS, progress, 'xx.lesson.3a', ['xx.world.3'])).toBe(
			'xx.lesson.3b'
		);
		expect(followingLessonId(MANY_WORLDS, progress, 'xx.lesson.3a', [])).toBe('xx.lesson.1b');
	});
});

describe('detours on the map', () => {
	/** The second world ends with two detours: x, then y. */
	const WITH_DETOURS: ProgressionDefinition = {
		...MANY_WORLDS,
		worlds: MANY_WORLDS.worlds.map((world, index) =>
			index !== 1
				? world
				: {
						...world,
						lessons: [
							...world.lessons,
							{ ...lessonOf('xx.lesson.2x'), optional: true as const },
							{ ...lessonOf('xx.lesson.2y'), optional: true as const }
						]
					}
		)
	};
	const flat = (layout: WorldMapLayout) => layout.worlds.flatMap((world) => world.lessons);

	it('gives a detour no number, and misses none along the way', () => {
		const layout = layoutMap(WITH_DETOURS, emptyProgress(), []);
		expect(flat(layout).map((lesson) => lesson.number)).toEqual([1, 2, 3, 4, null, null, 5, 6]);
		expect(flat(layout).map((lesson) => lesson.detour)).toEqual([
			false,
			false,
			false,
			false,
			true,
			true,
			false,
			false
		]);
		expect(flat(layout).map((lesson) => lesson.side)).toEqual([0, 1, 0, 1, 0, 1, 0, 1]);
	});

	it('opens the next world and the first detour together, and proposes the world', () => {
		const layout = layoutMap(WITH_DETOURS, passed(4), []);
		expect(flat(layout).map((lesson) => lesson.status)).toEqual([
			'done',
			'done',
			'done',
			'done',
			'current',
			'locked',
			'current',
			'locked'
		]);
		expect(layout.focusId).toBe('xx.lesson.3a');
		expect(layout.worlds.map((world) => world.current)).toEqual([false, false, true]);
	});

	it('walks through the detours with the arrows, like any open lesson', () => {
		const layout = layoutMap(WITH_DETOURS, passed(4), []);
		expect(moveOnMap(layout, 'xx.lesson.2b', 'next')).toBe('xx.lesson.2x');
		expect(moveOnMap(layout, 'xx.lesson.2x', 'next')).toBe('xx.lesson.3a');
		expect(moveOnMap(layout, 'xx.lesson.3a', 'previous')).toBe('xx.lesson.2x');
	});

	it('never proposes a detour, even once the whole way is passed', () => {
		const wayDone = passedLessons(...MANY_IDS);
		const layout = layoutMap(WITH_DETOURS, wayDone, []);
		expect(layout.focusId).toBe('xx.lesson.3b');
		expect(lessonStatus(WITH_DETOURS, wayDone, 'xx.lesson.2x', [])).toBe('current');
	});

	it('leads from a lesson on the way to the next one on the way, and through the detours in order', () => {
		expect(nextLessonId(WITH_DETOURS, 'xx.lesson.2b')).toBe('xx.lesson.3a');
		expect(nextLessonId(WITH_DETOURS, 'xx.lesson.2x')).toBe('xx.lesson.2y');
		expect(nextLessonId(WITH_DETOURS, 'xx.lesson.2y')).toBe('xx.lesson.3a');
		expect(nextLessonId(WITH_DETOURS, 'xx.lesson.3b')).toBeNull();
	});

	it('never holds the child in a detour: the way goes on while the next detour is closed', () => {
		const closed = (id: string) => id !== 'xx.lesson.2y';
		expect(nextLessonId(WITH_DETOURS, 'xx.lesson.2x', closed)).toBe('xx.lesson.3a');
		expect(nextLessonId(WITH_DETOURS, 'xx.lesson.2x', () => true)).toBe('xx.lesson.2y');
		// What is open changes nothing on the way, nor after the last detour.
		expect(nextLessonId(WITH_DETOURS, 'xx.lesson.2b', () => false)).toBe('xx.lesson.3a');
		expect(nextLessonId(WITH_DETOURS, 'xx.lesson.2y', () => false)).toBe('xx.lesson.3a');
	});

	it('offers the way after a detour that is not passed, and the next detour after a passed one', () => {
		const wayDone = passedLessons(...MANY_IDS.slice(0, 4));
		expect(followingLessonId(WITH_DETOURS, wayDone, 'xx.lesson.2x', [])).toBe('xx.lesson.3a');
		const first = passedLessons(...MANY_IDS.slice(0, 4), 'xx.lesson.2x');
		expect(followingLessonId(WITH_DETOURS, first, 'xx.lesson.2x', [])).toBe('xx.lesson.2y');
		expect(followingLessonId(WITH_DETOURS, wayDone, 'xx.lesson.2b', [])).toBe('xx.lesson.3a');
	});
});

describe('grand tours on the map (ADR-075, choice 3)', () => {
	/** The second world ends with a detour x, then its grand tour t. */
	const WITH_TOUR: ProgressionDefinition = {
		...MANY_WORLDS,
		worlds: MANY_WORLDS.worlds.map((world, index) =>
			index !== 1
				? world
				: {
						...world,
						lessons: [
							...world.lessons,
							{ ...lessonOf('xx.lesson.2x'), optional: true as const },
							{
								...lessonOf('xx.lesson.2t'),
								newChars: [],
								optional: true as const,
								tour: { worldId: world.id }
							}
						]
					}
		)
	};
	const flat = (layout: WorldMapLayout) => layout.worlds.flatMap((world) => world.lessons);
	const TOUR = 'xx.lesson.2t';

	it('places the tour at the end of its world, without a number, apart from the detours', () => {
		const lessons = flat(layoutMap(WITH_TOUR, emptyProgress(), []));
		expect(lessons.map((lesson) => lesson.number)).toEqual([1, 2, 3, 4, null, null, 5, 6]);
		expect(lessons.map((lesson) => lesson.tour)).toEqual([
			false,
			false,
			false,
			false,
			false,
			true,
			false,
			false
		]);
		expect(lessons.find((lesson) => lesson.id === TOUR)?.detour).toBe(true);
	});

	it('opens once the way of its world is passed, its detour left aside', () => {
		expect(lessonStatus(WITH_TOUR, passed(3), TOUR, [])).toBe('locked');
		expect(lessonStatus(WITH_TOUR, passed(4), TOUR, [])).toBe('current');
		expect(lessonStatus(WITH_TOUR, passed(4), 'xx.lesson.2x', [])).toBe('current');
	});

	it('is never proposed: neither by the companion, nor by "next lesson"', () => {
		const wayDone = passedLessons(...MANY_IDS);
		expect(layoutMap(WITH_TOUR, passed(4), []).focusId).toBe('xx.lesson.3a');
		expect(layoutMap(WITH_TOUR, wayDone, []).focusId).toBe('xx.lesson.3b');
		expect(nextLessonId(WITH_TOUR, 'xx.lesson.2b')).toBe('xx.lesson.3a');
		// After the detour before it, the way goes on.
		expect(nextLessonId(WITH_TOUR, 'xx.lesson.2x')).toBe('xx.lesson.3a');
		expect(
			followingLessonId(
				WITH_TOUR,
				passedLessons(...MANY_IDS.slice(0, 4), 'xx.lesson.2x'),
				'xx.lesson.2x',
				[]
			)
		).toBe('xx.lesson.3a');
		// After the tour itself, the next world.
		expect(nextLessonId(WITH_TOUR, TOUR)).toBe('xx.lesson.3a');
	});

	it('can be played again and again: once passed, it stays open, and done', () => {
		const after = passedLessons(...MANY_IDS.slice(0, 4), TOUR);
		expect(lessonStatus(WITH_TOUR, after, TOUR, [])).toBe('done');
		expect(isOpenOnMap(layoutMap(WITH_TOUR, after, []), TOUR)).toBe(true);
	});
});

describe('a world opened by the adult', () => {
	const OPENED = ['xx.world.3'];

	it('opens its first lesson on the map and takes the focus there', () => {
		const layout = layoutMap(MANY_WORLDS, emptyProgress(), OPENED);
		const statuses = layout.worlds.flatMap((world) => world.lessons.map((lesson) => lesson.status));
		expect(statuses).toEqual(['current', 'locked', 'locked', 'locked', 'current', 'locked']);
		expect(layout.focusId).toBe('xx.lesson.3a');
		expect(layout.worlds.map((world) => world.current)).toEqual([false, false, true]);
	});

	it('lets the arrows walk between the lessons it opened and the others', () => {
		const layout = layoutMap(MANY_WORLDS, emptyProgress(), OPENED);
		expect(moveOnMap(layout, 'xx.lesson.1a', 'next')).toBe('xx.lesson.3a');
		expect(moveOnMap(layout, 'xx.lesson.3a', 'previous')).toBe('xx.lesson.1a');
		expect(isOpenOnMap(layout, 'xx.lesson.3b')).toBe(false);
	});
});

describe('worlds folded on arrival (audit E-19)', () => {
	const worldIds = progression.worlds.map((world) => world.id);
	const wayOf = (index: number) =>
		(progression.worlds[index]?.lessons ?? [])
			.filter((lesson) => lesson.optional !== true)
			.map((lesson) => lesson.id);
	const passing = (ids: readonly string[]) =>
		ids.reduce((progress, id) => played(progress, id, 100, 3), emptyProgress());
	const folded = (progress: ProgressState, opened: readonly string[] = []) => [
		...foldedOnArrival(layoutMap(progression, progress, opened))
	];

	it('folds nothing for a new player', () => {
		expect(folded(emptyProgress())).toEqual([]);
	});

	it('folds the worlds already finished, and opens the world under way and those after it', () => {
		const progress = passing([...wayOf(0), ...wayOf(1), ...wayOf(2).slice(0, 1)]);
		const layout = layoutMap(progression, progress, []);

		expect(folded(progress)).toEqual(worldIds.slice(0, 2));
		expect(layout.worlds[2]?.current).toBe(true);
		expect(layout.worlds.slice(2).map(isFoldedOnArrival)).toEqual(
			Array(worldIds.length - 2).fill(false)
		);
	});

	it('folds a finished world whose detours and grand tour were never played', () => {
		const layout = layoutMap(progression, passing(wayOf(0)), []);
		const first = layout.worlds[0] as MapWorld;

		expect(first.lessons.some((lesson) => lesson.detour && lesson.status === 'current')).toBe(true);
		expect(isFoldedOnArrival(first)).toBe(true);
	});

	it('folds every world but the last when everything is passed: the last one is still the world to play', () => {
		const everything = passing(IDS);

		expect(folded(everything)).toEqual(worldIds.slice(0, -1));
		expect(layoutMap(progression, everything, []).worlds.at(-1)?.current).toBe(true);
	});

	it('leaves a world the adult opened ahead whole while it is not finished', () => {
		const ahead = worldIds[3] as string;
		const progress = passing(wayOf(0));

		expect(folded(progress, [ahead])).toEqual([worldIds[0]]);
	});

	it('never folds a world without a lesson on the way', () => {
		const empty: MapWorld = { id: 'w', title: 'W', current: false, lessons: [] };
		expect(isFoldedOnArrival(empty)).toBe(false);
	});

	const toCome = (progress: ProgressState, opened: readonly string[] = [], kept: string[] = []) => [
		...worldsToCome(layoutMap(progression, progress, opened, kept)).keys()
	];

	it('keeps every world but the first one as a postcard for a new player, after the one before', () => {
		const cards = worldsToCome(layoutMap(progression, emptyProgress(), []));

		expect([...cards.keys()]).toEqual(worldIds.slice(1));
		expect([...cards.values()]).toEqual(
			progression.worlds.slice(0, -1).map((world) => world.title)
		);
	});

	it('never keeps as a postcard a world with a lesson open: the adult or an older order opened it', () => {
		const ahead = worldIds[3] as string;
		const kept = wayOf(4)[0] as string;

		expect(toCome(emptyProgress(), [ahead])).not.toContain(ahead);
		expect(toCome(emptyProgress(), [], [kept])).not.toContain(worldIds[4]);
	});

	it('shows whole the world of a lesson set aside, and that of the lesson after it', () => {
		const way = [...wayOf(0), ...wayOf(1)];
		const aside = wayOf(0).at(-1) as string;
		const next = wayOf(1)[0] as string;
		const progress = passing(way.slice(0, way.indexOf(aside)));
		const layout = layoutMap(progression, progress, [], [next], [aside]);

		expect(layout.focusId).toBe(next);
		expect([...worldsToCome(layout).keys(), ...foldedOnArrival(layout)]).toEqual(worldIds.slice(2));
	});

	it('says the way is finished once every lesson on it is passed, detours apart', () => {
		const way = worldIds.flatMap((_, index) => wayOf(index));

		expect(layoutMap(progression, passing(way), []).finished).toBe(true);
		expect(layoutMap(progression, passing(way.slice(0, -1)), []).finished).toBe(false);
	});

	it('counts the stars of every lesson of a world, and finds its grand tour', () => {
		const world = mapOf([['done', 'done', 'current']]).worlds[0] as MapWorld;
		const starred: MapWorld = {
			...world,
			lessons: world.lessons.map((lesson, index) => ({
				...lesson,
				stars: ([3, 2, 0] as const)[index] ?? 0,
				tour: index === 2
			}))
		};

		expect(worldStars(starred)).toBe(5);
		expect(tourOfWorld(starred)).toBe('l3');
		expect(tourOfWorld(world)).toBeNull();
	});

	it('finds the world of a lesson of the map', () => {
		const layout = layoutMap(MANY_WORLDS, emptyProgress(), []);
		expect(mapWorldOf(layout, 'xx.lesson.2b')?.id).toBe('xx.world.2');
		expect(mapWorldOf(layout, 'xx.lesson.unknown')).toBeUndefined();
	});
});

describe('mapMoveForKey', () => {
	it('moves forward with Right and Down, back with Left and Up, to the ends with Home and End', () => {
		expect(
			['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].map(mapMoveForKey)
		).toEqual(['next', 'next', 'previous', 'previous', 'first', 'last']);
	});

	it('ignores the other keys, Enter and Space included', () => {
		expect(['Enter', ' ', 'Tab', 'a', 'toString', 'PageDown'].map(mapMoveForKey)).toEqual(
			Array(6).fill(null)
		);
	});
});

/** A map whose open lessons are given by status, to try a locked lesson between two open ones. */
function mapOf(statuses: readonly (readonly LessonStatus[])[]): WorldMapLayout {
	let number = 0;
	return {
		focusId: null,
		finished: false,
		worlds: statuses.map((world, worldIndex) => ({
			id: `w${worldIndex}`,
			title: `World ${worldIndex}`,
			current: false,
			lessons: world.map((status) => {
				number += 1;
				return {
					id: `l${number}`,
					title: `Lesson ${number}`,
					number,
					detour: false,
					tour: false,
					status,
					stars: 0,
					side: 0
				};
			})
		}))
	};
}

describe('moveOnMap', () => {
	const layout = layoutMap(MANY_WORLDS, passed(3), []);

	it('goes to the next and the previous open lesson, from one world to the next', () => {
		expect(moveOnMap(layout, 'xx.lesson.1a', 'next')).toBe('xx.lesson.1b');
		expect(moveOnMap(layout, 'xx.lesson.1b', 'next')).toBe('xx.lesson.2a');
		expect(moveOnMap(layout, 'xx.lesson.2a', 'previous')).toBe('xx.lesson.1b');
	});

	it('stays at the ends of the open path, without going round', () => {
		expect(moveOnMap(layout, 'xx.lesson.2b', 'next')).toBeNull();
		expect(moveOnMap(layout, 'xx.lesson.1a', 'previous')).toBeNull();
	});

	it('goes to the first and the last open lesson', () => {
		expect(moveOnMap(layout, 'xx.lesson.2a', 'first')).toBe('xx.lesson.1a');
		expect(moveOnMap(layout, 'xx.lesson.1a', 'last')).toBe('xx.lesson.2b');
		expect(moveOnMap(layout, null, 'last')).toBe('xx.lesson.2b');
	});

	it('steps over locked lessons, inside a world and across worlds', () => {
		const gapped = mapOf([['done', 'locked'], ['locked', 'current', 'locked'], ['current']]);

		expect(moveOnMap(gapped, 'l1', 'next')).toBe('l4');
		expect(moveOnMap(gapped, 'l4', 'next')).toBe('l6');
		expect(moveOnMap(gapped, 'l6', 'previous')).toBe('l4');
		expect(moveOnMap(gapped, 'l4', 'previous')).toBe('l1');
		expect(moveOnMap(gapped, 'l1', 'last')).toBe('l6');
	});

	it('does not move from an unknown lesson, and finds nothing on a map without open lesson', () => {
		expect(moveOnMap(layout, 'xx.lesson.unknown', 'next')).toBeNull();
		const closed = mapOf([['locked', 'locked']]);
		expect(moveOnMap(closed, 'l1', 'next')).toBeNull();
		expect(moveOnMap(closed, null, 'first')).toBeNull();
		expect(moveOnMap(closed, null, 'last')).toBeNull();
	});

	it('always leads to an open lesson of the map', () => {
		const moves = ['next', 'previous', 'first', 'last'] as const;
		for (let count = 0; count <= MANY_IDS.length; count++) {
			const map = layoutMap(MANY_WORLDS, passed(count), []);
			for (const from of MANY_IDS) {
				for (const move of moves) {
					const target = moveOnMap(map, from, move);
					if (target !== null) expect(isOpenOnMap(map, target)).toBe(true);
				}
			}
		}
	});
});

describe('isOpenOnMap', () => {
	it('tells an open lesson from a locked or unknown one', () => {
		const layout = layoutMap(MANY_WORLDS, passed(1), []);

		expect(isOpenOnMap(layout, 'xx.lesson.1b')).toBe(true);
		expect(isOpenOnMap(layout, 'xx.lesson.2a')).toBe(false);
		expect(isOpenOnMap(layout, 'xx.lesson.unknown')).toBe(false);
	});
});

describe('showsKeysHint', () => {
	it('hides the hint while a single lesson is open: the arrows would move nothing', () => {
		expect(showsKeysHint(layoutMap(MANY_WORLDS, emptyProgress(), []))).toBe(false);
		expect(showsKeysHint(mapOf([]))).toBe(false);
	});

	it('shows the hint from two open lessons on, in any world', () => {
		expect(showsKeysHint(layoutMap(MANY_WORLDS, passed(1), []))).toBe(true);
		expect(showsKeysHint(mapOf([['current'], ['locked', 'done']]))).toBe(true);
	});
});

describe('companionSpot', () => {
	const trail = { left: 100, top: 1000, width: 600, height: 2000 };
	const room = { left: 120, top: 1200, width: 560, height: 400 };
	const companion = { width: 40, height: 50 };

	it('stands in the middle of the free room after a lesson on the first side', () => {
		const lesson = { left: 120, top: 1300, width: 480, height: 70 };

		expect(companionSpot(trail, room, lesson, companion, 0)).toEqual({ x: 520, y: 310 });
	});

	it('stands in the middle of the free room before a lesson on the second side', () => {
		const lesson = { left: 200, top: 1300, width: 480, height: 70 };

		expect(companionSpot(trail, room, lesson, companion, 1)).toEqual({ x: 40, y: 310 });
	});
});

describe('worldOfLesson', () => {
	it('finds the world a lesson belongs to', () => {
		expect(worldOfLesson(MANY_WORLDS, 'xx.lesson.2b')?.id).toBe('xx.world.2');
		expect(worldOfLesson(MANY_WORLDS, 'xx.lesson.unknown')).toBeUndefined();
	});
});

describe('a lesson set aside after several aided plays (D-08)', () => {
	const ASIDE = ['xx.lesson.1b'];
	const OPENED = ['xx.lesson.2a'];

	it('leaves the map on the lesson opened after it, until nothing else is to play', () => {
		const progress = passedLessons('xx.lesson.1a');
		expect(focusLessonId(MANY_WORLDS, progress, [], OPENED, ASIDE)).toBe('xx.lesson.2a');
		expect(focusLessonId(MANY_WORLDS, progress, [], OPENED)).toBe('xx.lesson.1b');

		const others = ['1a', '2a', '2b', '3a', '3b'].map((id) => `xx.lesson.${id}`);
		const rest = passedLessons(...others);
		expect(focusLessonId(MANY_WORLDS, rest, [], OPENED, ASIDE)).toBe('xx.lesson.1b');
	});

	it('leads on from it, and never sends the child back to it', () => {
		const before = passedLessons('xx.lesson.1a');
		expect(followingLessonId(MANY_WORLDS, before, 'xx.lesson.1b', [], OPENED, ASIDE)).toBe(
			'xx.lesson.2a'
		);
		const after = passedLessons('xx.lesson.1a', 'xx.lesson.2a');
		expect(followingLessonId(MANY_WORLDS, after, 'xx.lesson.2a', [], OPENED, ASIDE)).toBe(
			'xx.lesson.2b'
		);
	});
});
