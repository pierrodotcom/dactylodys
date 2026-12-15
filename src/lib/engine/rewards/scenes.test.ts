import fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GAMES } from '../../games/registry';
import { lessonIds, parseProgression } from '../progression/definition';
import { emptyProgress } from '../progression/progress';
import {
	CALM_VARIANTS,
	COMMON_VARIANTS,
	lessonShift,
	parseSceneSchedule,
	passedLessonCount,
	sceneForGroup,
	unlockedScenes
} from './scenes';
import { playLesson } from './test-support';

const SHIPPED = parseSceneSchedule(
	JSON.parse(readFileSync('content/common/scenes.json', 'utf8')) as unknown
);
const SCHEDULE = parseSceneSchedule({
	schemaVersion: 1,
	unlockEveryLessons: 2,
	games: { hatching: ['a', 'b', 'c'] }
});

describe('parseSceneSchedule', () => {
	it('gives scenes to every game of the registry, and to no other', () => {
		expect(Object.keys(SHIPPED.games).sort()).toEqual(GAMES.map((game) => game.id).sort());
		for (const scenes of Object.values(SHIPPED.games)) expect(scenes.length).toBeGreaterThan(0);
	});

	it.each([
		['a non-object', 'scenes'],
		['an unknown property', { schemaVersion: 1, unlockEveryLessons: 2, games: {}, extra: 1 }],
		['a wrong version', { schemaVersion: 2, unlockEveryLessons: 2, games: {} }],
		['no lesson between two scenes', { schemaVersion: 1, unlockEveryLessons: 0, games: {} }],
		[
			'a scene that is not a slug',
			{ schemaVersion: 1, unlockEveryLessons: 2, games: { a: ['B c'] } }
		],
		['a scene twice', { schemaVersion: 1, unlockEveryLessons: 2, games: { a: ['b', 'b'] } }]
	])('refuses %s', (_name, data) => {
		expect(() => parseSceneSchedule(data)).toThrow();
	});
});

describe('unlockedScenes', () => {
	it('adds one scene every so many lessons passed, in order, up to all of them', () => {
		const unlocked = [0, 1, 2, 3, 4, 6, 20].map((passed) =>
			unlockedScenes(SCHEDULE, 'hatching', passed)
		);
		expect(unlocked).toEqual([[], [], ['a'], ['a'], ['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c']]);
	});

	it('gives nothing for a game without scenes', () => {
		expect(unlockedScenes(SCHEDULE, 'rocket', 20)).toEqual([]);
	});

	it('never takes back a scene when more lessons are passed', () => {
		fc.assert(
			fc.property(fc.nat(40), fc.nat(40), (passed, more) => {
				const before = unlockedScenes(SHIPPED, 'recipe', passed);
				const after = unlockedScenes(SHIPPED, 'recipe', passed + more);
				expect(after.slice(0, before.length)).toEqual(before);
			})
		);
	});
});

describe('sceneForGroup', () => {
	it('shows the common entrances only, in turn, before any scene is unlocked', () => {
		const choices = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((group) => sceneForGroup([], group));
		expect(choices).toEqual(
			[0, 1, 2, 3, 4, 5, 6, 7, 0].map((index) => ({ kind: 'variant', index }))
		);
	});

	it('shows the unlocked scenes first, then the common entrances, and starts again', () => {
		const groups = Array.from({ length: COMMON_VARIANTS + 3 }, (_, group) => group);
		const choices = groups.map((group) => sceneForGroup(['a', 'b'], group));
		expect(choices).toEqual([
			{ kind: 'scene', id: 'a' },
			{ kind: 'scene', id: 'b' },
			...Array.from({ length: COMMON_VARIANTS }, (_, index) => ({ kind: 'variant', index })),
			{ kind: 'scene', id: 'a' }
		]);
	});

	it('keeps to the first four entrances when asked, those that fade in calm motion', () => {
		const choices = [0, 1, 2, 3, 4].map((group) => sceneForGroup([], group, CALM_VARIANTS));
		expect(choices).toEqual([0, 1, 2, 3, 0].map((index) => ({ kind: 'variant', index })));
	});

	it('always gives an unlocked scene or a common entrance', () => {
		fc.assert(
			fc.property(
				fc.uniqueArray(fc.string({ minLength: 1 }), { maxLength: 6 }),
				fc.nat(500),
				(unlocked, group) => {
					const choice = sceneForGroup(unlocked, group);
					if (choice.kind === 'scene') {
						expect(unlocked).toContain(choice.id);
					} else {
						expect(choice.index).toBeGreaterThanOrEqual(0);
						expect(choice.index).toBeLessThan(COMMON_VARIANTS);
					}
				}
			)
		);
	});
});

describe('lessonShift', () => {
	it('keeps the order of the list for the first lesson and outside a lesson', () => {
		expect(lessonShift(0, 12, 8)).toBe(0);
		expect(lessonShift(-2, 12, 8)).toBe(0);
		expect(lessonShift(Number.NaN, 12, 8)).toBe(0);
	});

	it('turns each lesson about half a cycle further than the one before', () => {
		expect([1, 2, 3].map((rank) => lessonShift(rank, 12, 8))).toEqual([6, 12, 18]);
	});

	it('never starts the next lesson where this one starts, at the same play or the next one', () => {
		fc.assert(
			fc.property(
				fc.nat(60),
				fc.integer({ min: 3, max: 60 }),
				fc.integer({ min: 1, max: 12 }),
				fc.nat(30),
				(rank, cycle, groups, plays) => {
					const start = (lessonShift(rank, cycle, groups) + plays * groups) % cycle;
					const next = lessonShift(rank + 1, cycle, groups);
					expect((next + plays * groups) % cycle).not.toBe(start);
					expect((next + (plays + 1) * groups) % cycle).not.toBe(start);
				}
			)
		);
	});

	it('starts two neighbouring lessons on different scenes of the shipped games', () => {
		for (const [gameId, scenes] of Object.entries(SHIPPED.games)) {
			for (let unlocked = 0; unlocked <= scenes.length; unlocked += 1) {
				const list = scenes.slice(0, unlocked);
				const cycle = list.length + COMMON_VARIANTS;
				for (const groups of [3, 5, 8, 12]) {
					for (let rank = 0; rank < 40; rank += 1) {
						const first = sceneForGroup(list, lessonShift(rank, cycle, groups));
						const next = sceneForGroup(list, lessonShift(rank + 1, cycle, groups));
						const after = sceneForGroup(list, lessonShift(rank + 1, cycle, groups) + groups);
						expect(next, `${gameId}, lesson ${rank + 1}`).not.toEqual(first);
						expect(after, `${gameId}, lesson ${rank + 1} replayed`).not.toEqual(first);
					}
				}
			}
		}
	});
});

describe('passedLessonCount', () => {
	it('counts the lessons whose accuracy opens the next one', () => {
		const progression = parseProgression(
			JSON.parse(readFileSync('content/fr/progression/azerty-decouverte.json', 'utf8')) as unknown
		);
		const [first = '', second = ''] = lessonIds(progression);
		expect(passedLessonCount(progression, emptyProgress())).toBe(0);
		const progress = playLesson(playLesson(emptyProgress(), first, 100), second, 10);
		expect(passedLessonCount(progression, progress)).toBe(1);
	});
});
