import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lessonIds } from '../engine/progression/definition';
import { unlockedScenes } from '../engine/rewards/scenes';
import { LAYOUT_IDS } from '../keyboard/layout-ids';
import { progressionFor } from '../../routes/jouer/content';
import { SCENE_SCHEDULE } from '../../routes/jouer/scenes';
import { GAMES } from './registry';

/** Every file of a game but its tests, read as text: where its scenes are drawn. */
function sourcesOf(gameId: string): string {
	const folder = `src/lib/games/${gameId}`;
	return readdirSync(folder)
		.filter((name) => /\.(svelte|ts)$/.test(name) && !name.endsWith('.test.ts'))
		.map((name) => readFileSync(`${folder}/${name}`, 'utf8'))
		.join('\n');
}

/**
 * Whether a scene is drawn: a style chosen by its name (`[data-scene='id']`, or the attribute of
 * the part that plays it), or a drawing kept for it (`=== 'id'`, `'id':` in a table of drawings).
 */
function isDrawn(sources: string, id: string): boolean {
	return [`='${id}']`, `=== '${id}'`, `'${id}':`].some((form) => sources.includes(form));
}

describe('surprise scenes of the games', () => {
	it('lists scenes for registered games only, each id once', () => {
		const games = new Set(GAMES.map((game) => game.id));
		for (const [gameId, scenes] of Object.entries(SCENE_SCHEDULE.games)) {
			expect(games.has(gameId), gameId).toBe(true);
			expect(new Set(scenes).size, gameId).toBe(scenes.length);
		}
	});

	it('draws every scene it lists: no scene without its animation', () => {
		for (const [gameId, scenes] of Object.entries(SCENE_SCHEDULE.games)) {
			const sources = sourcesOf(gameId);
			const missing = scenes.filter((id) => !isDrawn(sources, id));
			expect(missing, gameId).toEqual([]);
		}
	});

	it('unlocks every scene of every game within the shipped course', () => {
		for (const layoutId of LAYOUT_IDS) {
			const progression = progressionFor(layoutId);
			expect(progression, layoutId).toBeDefined();
			if (!progression) continue;
			const lessons = lessonIds(progression).length;
			for (const [gameId, scenes] of Object.entries(SCENE_SCHEDULE.games)) {
				expect(unlockedScenes(SCENE_SCHEDULE, gameId, lessons), `${layoutId} ${gameId}`).toEqual(
					scenes
				);
			}
		}
	});
});
