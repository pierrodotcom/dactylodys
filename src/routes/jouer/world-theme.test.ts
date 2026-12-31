import { describe, expect, it } from 'vitest';
import { progressionFor } from './content';
import type { Screen } from './flow';
import { STORY } from './story';
import { worldThemeOf } from './world-theme';

const progression = progressionFor('fr-fr-azerty-pc');
if (!progression) throw new Error('No progression for the layout of the tests');

describe('worldThemeOf', () => {
	it('gives a lesson the theme of its world, from the screen before it to its result', () => {
		for (const world of progression.worlds) {
			for (const { id: lessonId } of world.lessons) {
				for (const name of ['intro', 'game', 'result'] as const) {
					expect(worldThemeOf({ name, lessonId }, progression)).toBe(world.themeId);
				}
			}
		}
	});

	it('gives a moment of the story the theme of the world it tells', () => {
		for (const [index, told] of STORY.worlds.entries()) {
			const moment = { worldId: told.worldId, art: told.openingArt, text: '' };
			const screen = {
				name: 'story',
				moments: [moment],
				index: 0,
				then: { name: 'map' }
			} as unknown as Screen;
			expect(worldThemeOf(screen, progression)).toBe(progression.worlds[index]?.themeId);
		}
	});

	it('gives a help quest the theme of the lesson its keys come from', () => {
		const world = progression.worlds[1];
		const lessonId = world?.lessons[0]?.id;
		expect(worldThemeOf({ name: 'help-game' }, progression, lessonId)).toBe(world?.themeId);
		expect(worldThemeOf({ name: 'help-done' }, progression, lessonId)).toBe(world?.themeId);
		expect(worldThemeOf({ name: 'help-game' }, progression)).toBeUndefined();
	});

	it('leaves the screens of no world on the ground of the page', () => {
		const lessonId = progression.worlds[0]?.lessons[0]?.id ?? '';
		for (const screen of [
			{ name: 'map' },
			{ name: 'break' },
			{ name: 'free-game' },
			{ name: 'settings', back: { name: 'intro', lessonId } },
			{ name: 'intro', lessonId: 'fr.lesson.unknown' }
		] as const) {
			expect(worldThemeOf(screen, progression), screen.name).toBeUndefined();
		}
	});
});
