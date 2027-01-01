import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REWARD_CATALOGUE } from '../../../routes/jouer/rewards';
import { HIDEOUT_RULES } from '../../../routes/jouer/hideout';
import { ITEM_ARTS, TROPHY_ARTS } from '../companion/items';
import { DECORATION_ARTS, extentOf, fitScale, HOLDER_HEIGHT, placePoint } from './decorations';
import { markOf, ROOMS, SCENE_HEIGHT, SCENE_WIDTH } from './places';
import { reactionOf } from './reactions';

const objects = REWARD_CATALOGUE.rewards.filter((reward) => reward.kind !== 'skill');
const everySpot = Object.values(ROOMS).flatMap(({ spots }) => Object.entries(spots));
/** Shrunk to fit a place, an object keeps at least this share of its size in the cabin. */
const SMALLEST_SHARE = 0.38;

describe('the objects of the hideout', () => {
	it('draws every item and every trophy of the catalogue, from its own drawing', () => {
		for (const reward of objects) {
			const art = DECORATION_ARTS[reward.artId];
			expect(art, reward.artId).toBeDefined();
			expect(art?.source).toBe(reward.kind);
			const source = reward.kind === 'item' ? ITEM_ARTS : TROPHY_ARTS;
			expect(source[reward.artId], reward.artId).toBeDefined();
		}
	});

	it('draws nothing that the catalogue does not have', () => {
		expect(Object.keys(DECORATION_ARTS).sort()).toEqual(objects.map((r) => r.artId).sort());
	});

	it('hangs or stands as the data say', () => {
		for (const { artId } of objects) {
			expect(HIDEOUT_RULES.decorations[artId], artId).toBe(DECORATION_ARTS[artId]?.mount);
		}
	});

	it('keeps every object big enough to be recognised on each of its places', () => {
		for (const [artId, art] of Object.entries(DECORATION_ARTS)) {
			for (const [spotId, spot] of everySpot) {
				if (spot.mount !== art.mount) continue;
				expect(fitScale(art, spot.room), `${artId} at ${spotId}`).toBeGreaterThanOrEqual(
					art.scale * SMALLEST_SHARE
				);
			}
		}
	});

	it('answers, each in its way, when it is touched', () => {
		for (const [artId, art] of Object.entries(DECORATION_ARTS)) {
			expect(reactionOf(artId, art), artId).toBeTruthy();
		}
	});

	it('ties a cord to the object only when it hangs from one', () => {
		for (const [artId, art] of Object.entries(DECORATION_ARTS)) {
			expect(art.ties !== undefined, artId).toBe(art.holder === 'cord');
			if (art.mount === 'hang') expect(HOLDER_HEIGHT[art.holder], artId).toBe(0);
		}
	});

	it('hangs an object below its hook and stands an object above the ground', () => {
		for (const [artId, art] of Object.entries(DECORATION_ARTS)) {
			const [, top, , height] = extentOf(art);
			if (art.mount === 'hang') expect(top, artId).toBeGreaterThanOrEqual(-art.frame[3] * 0.6);
			else expect(top + height, artId).toBeLessThanOrEqual(1);
			expect(placePoint(art, art.anchor)[1], artId).toBeLessThanOrEqual(art.drop ?? 0);
		}
	});
});

describe('the rooms of the hideout', () => {
	it('draws every room and every place of the data, and no other', () => {
		const ids = HIDEOUT_RULES.rooms.map(({ id }) => id).sort();
		expect(Object.keys(ROOMS).sort()).toEqual(ids);
		const registry = readFileSync('src/lib/ui/hideout/rooms/registry.ts', 'utf8');
		for (const id of ids) {
			const name = `${id.charAt(0).toUpperCase()}${id.slice(1)}Room`;
			expect(registry, id).toContain(`${id}: ${name}`);
			expect(existsSync(`src/lib/ui/hideout/rooms/${name}.svelte`), name).toBe(true);
		}
		for (const { id, spots } of HIDEOUT_RULES.rooms) {
			const drawn = ROOMS[id]?.spots ?? {};
			expect(Object.keys(drawn).sort(), id).toEqual(spots.map((spot) => spot.id).sort());
			for (const spot of spots) expect(drawn[spot.id]?.mount, spot.id).toBe(spot.mount);
		}
	});

	it('stands what is on a piece of furniture on its top', () => {
		for (const [id, { spots, surfaces, floor }] of Object.entries(ROOMS)) {
			for (const [spotId, { mount, point }] of Object.entries(spots)) {
				if (mount !== 'stand' || point[1] >= floor[1]) continue;
				const under = surfaces.some(
					([left, right, top]) => top === point[1] && left <= point[0] && point[0] <= right
				);
				expect(under, `${spotId} in ${id}`).toBe(true);
			}
		}
	});

	it('keeps every place and its outline inside the drawing', () => {
		for (const [spotId, spot] of everySpot) {
			const [x, y, width, height] = markOf(spot, 0);
			expect(x, spotId).toBeGreaterThanOrEqual(0);
			expect(y, spotId).toBeGreaterThanOrEqual(0);
			expect(x + width, spotId).toBeLessThanOrEqual(SCENE_WIDTH);
			expect(y + height, spotId).toBeLessThanOrEqual(SCENE_HEIGHT);
		}
	});
});
