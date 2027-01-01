import { describe, expect, it } from 'vitest';
import { SCENE_SCHEDULE } from '../../../../routes/jouer/scenes';
import { HATCHING_ENCORE } from '../../hatching/encore';
import { RECIPE_ENCORE } from '../../recipe/encore';
import { ROCKET_ENCORE } from '../../rocket/encore';
import { MOVES, TONES, type Form, type Node } from './art';

/** Every node of a scene, those of its parts and its marks included. */
function everyNode(nodes: readonly Node[]): Node[] {
	return nodes.flatMap((node) => {
		if ('nodes' in node) return [node, ...everyNode(node.nodes)];
		if ('joined' in node) return [node, ...everyNode(node.joined)];
		if ('marks' in node) return [node, ...everyNode(node.marks)];
		return [node];
	});
}

const recipeNodes = Object.entries(RECIPE_ENCORE).map(
	([id, { behind = [], soup = [], front = [] }]) => [id, [...behind, ...soup, ...front]] as const
);

const games: readonly (readonly [string, readonly (readonly [string, readonly Node[]])[]])[] = [
	['hatching', Object.entries(HATCHING_ENCORE)],
	['recipe', recipeNodes],
	['rocket', Object.entries(ROCKET_ENCORE)]
];

const isForm = (node: Node): node is Form => 'd' in node;

describe.each(games)('second set of scenes of %s', (gameId, scenes) => {
	it('follows the first set in the list of the game, fifteen and no other', () => {
		expect(scenes.map(([id]) => id)).toEqual(SCENE_SCHEDULE.games[gameId]?.slice(15));
		expect(scenes).toHaveLength(15);
	});

	it.each(scenes)('draws %s with known paints and moves, on finite points', (_, nodes) => {
		const all = everyNode(nodes);
		for (const node of all) {
			if (isForm(node)) {
				expect(TONES).toContain(node.tone);
				expect(`${node.d}${node.shade}${node.lights.join('')}`).not.toMatch(
					/NaN|Infinity|undefined/
				);
			}
			if ('line' in node) expect(node.line).not.toMatch(/NaN|Infinity|undefined/);
			if ('move' in node) expect(MOVES).toContain(node.move);
		}
		// Something moves: a scene is a small event, not a picture put there.
		expect(all.some((node) => 'move' in node)).toBe(true);
	});

	it('draws each form of a scene its own way: two scenes never share their whole picture', () => {
		const pictures = scenes.map(([, nodes]) => JSON.stringify(nodes));
		expect(new Set(pictures).size).toBe(scenes.length);
	});
});

describe('the ingredient of the recipe', () => {
	it.each(recipeNodes)('is in %s, once', (_, nodes) => {
		expect(everyNode(nodes).filter((node) => 'slot' in node)).toHaveLength(1);
	});
});
