import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { HIDEOUT_RULES, placesOf } from '../../../routes/jouer/hideout';
import { REWARD_CATALOGUE } from '../../../routes/jouer/rewards';
import {
	COMPANION_TARGET,
	distanceTo,
	DROP_TOLERANCE,
	dropZones,
	objectFrame,
	sameTarget,
	scenePoint,
	shareOf,
	targetAt,
	zoneOf,
	type HideoutTarget
} from './drop';
import { COMPANION_SPOT, SCENE_HEIGHT, SCENE_WIDTH } from './places';

const PLACES: readonly HideoutTarget[] = HIDEOUT_RULES.places.map((place) => ({
	kind: 'place',
	place
}));
const EVERY_TARGET = [...PLACES, COMPANION_TARGET];

function centreOf(target: HideoutTarget): [number, number] {
	const frame = zoneOf(target);
	if (!frame) throw new Error('expected a zone');
	const [x, y, width, height] = frame;
	return [x + width / 2, y + height / 2];
}

describe('the zones where an object lands', () => {
	it('gives every place of the data and the companion a zone inside the drawing', () => {
		for (const zone of dropZones(EVERY_TARGET)) {
			const [x, y, width, height] = zone.frame;
			expect(x).toBeGreaterThanOrEqual(0);
			expect(y).toBeGreaterThanOrEqual(0);
			expect(x + width).toBeLessThanOrEqual(SCENE_WIDTH);
			expect(y + height).toBeLessThanOrEqual(SCENE_HEIGHT);
			expect(width * height).toBeGreaterThan(0);
		}
		expect(dropZones(EVERY_TARGET)).toHaveLength(EVERY_TARGET.length);
	});

	it('leaves out a place the drawing does not have', () => {
		expect(dropZones([{ kind: 'place', place: 'attic' }])).toEqual([]);
	});

	it('lands in the target whose middle is under the hand, whatever else is offered', () => {
		const zones = dropZones(EVERY_TARGET);
		for (const target of EVERY_TARGET) {
			expect(targetAt(centreOf(target), zones), JSON.stringify(target)).toEqual(target);
		}
	});

	it('lands a little beside a zone in it, and far from every zone nowhere', () => {
		const shelf: HideoutTarget = { kind: 'place', place: 'shelf' };
		const zones = dropZones([shelf]);
		const [x, y, width] = zoneOf(shelf) ?? [0, 0, 0, 0];
		expect(targetAt([x + width + DROP_TOLERANCE / 2, y], zones)).toEqual(shelf);
		expect(targetAt([x + width + DROP_TOLERANCE * 2, y], zones)).toBeNull();
		expect(targetAt([x - 1, y - 1], zones, 0)).toBeNull();
	});

	it('only lands in the targets offered', () => {
		const zones = dropZones([COMPANION_TARGET]);
		expect(targetAt(centreOf({ kind: 'place', place: 'ceiling' }), zones)).toBeNull();
		expect(targetAt([COMPANION_SPOT.x + 10, COMPANION_SPOT.y + 10], zones)).toEqual(
			COMPANION_TARGET
		);
	});

	it('lands nowhere for a point that is not one', () => {
		expect(targetAt([Number.NaN, 10], dropZones(EVERY_TARGET))).toBeNull();
	});

	it('always lands in the nearest zone within reach, or nowhere', () => {
		const zones = dropZones(EVERY_TARGET);
		fc.assert(
			fc.property(
				fc.double({ min: -50, max: SCENE_WIDTH + 50, noNaN: true }),
				fc.double({ min: -50, max: SCENE_HEIGHT + 50, noNaN: true }),
				(x, y) => {
					const found = targetAt([x, y], zones);
					const nearest = Math.min(...zones.map((zone) => distanceTo([x, y], zone.frame)));
					if (nearest > DROP_TOLERANCE) {
						expect(found).toBeNull();
						return;
					}
					const zone = zones.find((candidate) => sameTarget(candidate.target, found));
					expect(zone).toBeDefined();
					expect(distanceTo([x, y], zone?.frame ?? [0, 0, 0, 0])).toBe(nearest);
				}
			)
		);
	});
});

describe('scenePoint', () => {
	it('turns a point of the screen into units of the drawing', () => {
		const box = { left: 100, top: 50, width: SCENE_WIDTH / 2, height: SCENE_HEIGHT / 2 };
		expect(scenePoint(100, 50, box)).toEqual([0, 0]);
		expect(scenePoint(100 + SCENE_WIDTH / 4, 50 + SCENE_HEIGHT / 2, box)).toEqual([
			SCENE_WIDTH / 2,
			SCENE_HEIGHT
		]);
	});

	it('finds no point in a drawing that is not drawn', () => {
		const [x] = scenePoint(10, 10, { left: 0, top: 0, width: 0, height: 0 });
		expect(Number.isNaN(x)).toBe(true);
	});
});

describe('objectFrame', () => {
	it('covers every object in each of its places, inside the drawing', () => {
		for (const reward of REWARD_CATALOGUE.rewards.filter((one) => one.kind !== 'skill')) {
			for (const place of placesOf(HIDEOUT_RULES, reward)) {
				const frame = objectFrame(place, reward.artId);
				expect(frame, `${reward.artId} at ${place}`).not.toBeNull();
				const [x, y, width, height] = frame ?? [0, 0, 0, 0];
				expect(width * height).toBeGreaterThan(0);
				expect(x + width).toBeLessThanOrEqual(SCENE_WIDTH);
				expect(y + height).toBeLessThanOrEqual(SCENE_HEIGHT);
			}
		}
	});

	it('knows no unknown place or drawing', () => {
		expect(objectFrame('attic', 'crown')).toBeNull();
		expect(objectFrame('shelf', 'unicorn')).toBeNull();
	});
});

describe('shareOf', () => {
	it('gives the middle and the size of a frame in hundredths of the drawing', () => {
		expect(shareOf([0, 0, SCENE_WIDTH, SCENE_HEIGHT])).toEqual({
			x: 50,
			y: 50,
			width: 100,
			height: 100
		});
	});
});

describe('sameTarget', () => {
	it('tells two places apart, and the companion from a place', () => {
		const shelf: HideoutTarget = { kind: 'place', place: 'shelf' };
		expect(sameTarget(shelf, { kind: 'place', place: 'shelf' })).toBe(true);
		expect(sameTarget(shelf, { kind: 'place', place: 'desk' })).toBe(false);
		expect(sameTarget(shelf, COMPANION_TARGET)).toBe(false);
		expect(sameTarget(null, null)).toBe(true);
		expect(sameTarget(COMPANION_TARGET, null)).toBe(false);
	});
});
