import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lessonIds } from '../../engine/progression/definition';
import { LAYOUT_IDS } from '../../keyboard/layout-ids';
import { progressionFor } from '../../../routes/jouer/content';
import { GUEST_THEMES } from './guests';
import { flavorOfLesson, flavoredLessonIds, lessonRankOf } from './lesson-flavor';

const progressions = [
	...new Set(LAYOUT_IDS.map((layoutId) => progressionFor(layoutId)).filter((found) => !!found))
];

describe('flavorOfLesson', () => {
	it('knows every lesson of every progression the play route offers', () => {
		expect(progressions.length).toBeGreaterThan(0);
		for (const progression of progressions) {
			if (!progression) continue;
			const ids = lessonIds(progression);
			for (const world of progression.worlds) {
				for (const lesson of world.lessons) {
					expect(flavorOfLesson(lesson.id), lesson.id).toEqual({
						rank: ids.indexOf(lesson.id),
						themeId: world.themeId
					});
				}
			}
		}
	});

	it('knows no other exercise, whose rank is then 0', () => {
		expect(flavorOfLesson('common.dev.games-sample')).toBeUndefined();
		expect(lessonRankOf('common.dev.games-sample')).toBe(0);
	});

	it('lists the lessons in the order of their progression', () => {
		const ranks = flavoredLessonIds().map(lessonRankOf);
		expect(ranks).toEqual(ranks.map((_, index) => index));
	});
});

describe('GUEST_THEMES', () => {
	it('has a guest for the theme of every world, and none for a theme no world has', () => {
		const themes = new Set(
			progressions.flatMap((progression) => progression?.worlds.map((world) => world.themeId) ?? [])
		);
		expect([...themes].sort()).toEqual([...GUEST_THEMES].sort());
	});

	it('draws each guest of the list', () => {
		const drawing = readFileSync('src/lib/games/shared/WorldGuest.svelte', 'utf8');
		const drawn = [...drawing.matchAll(/theme === '([a-z]+)'/g)].map((match) => match[1]);
		expect(drawn.sort()).toEqual([...GUEST_THEMES].sort());
	});
});
