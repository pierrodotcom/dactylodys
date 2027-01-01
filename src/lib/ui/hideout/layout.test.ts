import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { HIDEOUT_RULES } from '../../../routes/jouer/hideout';
import type { PlacedAt, PlacedObject } from '$lib/state/types';
import { PLACED_SIZES } from '$lib/state/profile';
import { DECORATION_ARTS } from './decorations';
import {
	COMPANION_TARGET,
	companionBeside,
	landingAt,
	nudged,
	objectFrame,
	poseOf,
	roomiest,
	sameTarget,
	scenePoint,
	shareOf,
	zoneOf,
	type Direction,
	type HideoutTarget
} from './layout';
import { COMPANION_SPOT, ROOMS, SCENE_HEIGHT, SCENE_WIDTH } from './places';

const ROOM_IDS = HIDEOUT_RULES.rooms.map(({ id }) => id);
const ART_IDS = Object.keys(DECORATION_ARTS);
const spotIds = (roomId: string) => Object.keys(ROOMS[roomId]?.spots ?? {});

const roomArb = fc.constantFrom(...ROOM_IDS);
const artArb = fc.constantFrom(...ART_IDS);
const sizeArb = fc.constantFrom(...PLACED_SIZES);
const handArb = fc.tuple(
	fc.double({ min: 0, max: SCENE_WIDTH, noNaN: true }),
	fc.double({ min: 0, max: SCENE_HEIGHT, noNaN: true })
);

function put(
	roomId: string,
	at: PlacedAt,
	more: Partial<PlacedObject> = {}
): Omit<PlacedObject, 'objectId'> {
	return { roomId, at, flipped: false, size: 'normal', ...more };
}

function expectInside(frame: readonly number[] | null, what: string) {
	expect(frame, what).not.toBeNull();
	const [x = 0, y = 0, width = 0, height = 0] = frame ?? [];
	expect(width * height, what).toBeGreaterThan(0);
	expect(x, what).toBeGreaterThanOrEqual(0);
	expect(y, what).toBeGreaterThanOrEqual(0);
	expect(x + width, what).toBeLessThanOrEqual(SCENE_WIDTH + 0.01);
	expect(y + height, what).toBeLessThanOrEqual(SCENE_HEIGHT + 0.01);
}

describe('the zones where an object lands', () => {
	it('gives every place of the data and the companion a zone inside the drawing', () => {
		for (const { id, spots } of HIDEOUT_RULES.rooms) {
			expectInside(zoneOf(id, COMPANION_TARGET), id);
			for (const spot of spots) {
				expectInside(zoneOf(id, { kind: 'spot', spotId: spot.id }), spot.id);
			}
		}
	});

	it('follows the companion where it went', () => {
		const [x = 0] = zoneOf('tree', COMPANION_TARGET, 300) ?? [];
		const [before = 0] = zoneOf('tree', COMPANION_TARGET) ?? [];
		expect(x - before).toBe(300 - COMPANION_SPOT.x);
	});

	it('has no zone for a place the room does not have', () => {
		expect(zoneOf('tree', { kind: 'spot', spotId: 'attic' })).toBeNull();
	});
});

describe('poseOf', () => {
	it('draws what was set down before the rooms where it was, at its size', () => {
		for (const [spotId, spot] of Object.entries(ROOMS['tree']?.spots ?? {})) {
			for (const [artId, art] of Object.entries(DECORATION_ARTS)) {
				if (art.mount !== spot.mount) continue;
				const pose = poseOf(put('tree', { spotId }), artId);
				expect(pose?.point, `${artId} at ${spotId}`).toEqual(spot.point);
				expect(pose?.flipped).toBe(false);
			}
		}
	});

	it('knows no unknown room, place or drawing', () => {
		expect(poseOf(put('attic', { x: 1, y: 1 }), 'crown')).toBeNull();
		expect(poseOf(put('tree', { spotId: 'attic' }), 'crown')).toBeNull();
		expect(poseOf(put('tree', { spotId: 'shelf' }), 'unicorn')).toBeNull();
	});

	it('draws each size larger than the one before, or as large as the roof lets it', () => {
		for (const artId of ART_IDS) {
			const scales = PLACED_SIZES.map(
				(size) => poseOf(put('tree', { x: 280, y: 290 }, { size }), artId)?.scale ?? 0
			);
			expect(scales, artId).toEqual([...scales].sort((a, b) => a - b));
			expect(new Set(scales).size, artId).toBeGreaterThan(1);
		}
	});
});

describe('objectFrame', () => {
	it('keeps every object inside the drawing, whatever its place, size and side', () => {
		fc.assert(
			fc.property(
				roomArb,
				artArb,
				sizeArb,
				fc.boolean(),
				handArb,
				(roomId, artId, size, flipped, [x, y]) => {
					expectInside(objectFrame(put(roomId, { x, y }, { size, flipped }), artId), artId);
				}
			)
		);
	});

	it('covers every object on each marked place of its kind, inside the drawing', () => {
		for (const roomId of ROOM_IDS) {
			for (const [spotId, { mount }] of Object.entries(ROOMS[roomId]?.spots ?? {})) {
				for (const artId of ART_IDS) {
					if (DECORATION_ARTS[artId]?.mount !== mount) continue;
					for (const size of PLACED_SIZES) {
						expectInside(
							objectFrame(put(roomId, { spotId }, { size }), artId),
							`${artId} ${spotId}`
						);
					}
				}
			}
		}
	});
});

describe('landingAt', () => {
	it('takes the free marked place the hand is on', () => {
		for (const roomId of ROOM_IDS) {
			for (const [spotId, spot] of Object.entries(ROOMS[roomId]?.spots ?? {})) {
				const artId = ART_IDS.find((id) => DECORATION_ARTS[id]?.mount === spot.mount) ?? '';
				const [x = 0, y = 0, width = 0, height = 0] =
					zoneOf(roomId, { kind: 'spot', spotId }) ?? [];
				const middle = [x + width / 2, y + height / 2] as const;
				expect(landingAt(roomId, artId, 'normal', middle, [spotId]), spotId).toEqual({ spotId });
			}
		}
	});

	it('never takes a place that is not free: it lands beside it', () => {
		const spot = ROOMS['tree']?.spots['shelf']?.point ?? [0, 0];
		const at = landingAt('tree', 'crown', 'normal', spot, []);
		expect(at).toEqual({ x: spot[0], y: spot[1] });
	});

	it('comes down on the furniture or on the floor, never in the air', () => {
		fc.assert(
			fc.property(roomArb, artArb, sizeArb, handArb, (roomId, artId, size, hand) => {
				if (DECORATION_ARTS[artId]?.mount !== 'stand') return;
				const at = landingAt(roomId, artId, size, hand, []);
				if (at === null || !('y' in at)) throw new Error('expected a free place');
				const room = ROOMS[roomId];
				const heights = room?.surfaces.map(([, , top]) => top) ?? [];
				const [, floorTop = 0] = room?.floor ?? [];
				expect(heights.includes(at.y) || at.y >= floorTop, `${artId} at ${at.y}`).toBe(true);
			})
		);
	});

	it('draws the object where it lands: nothing moves it again', () => {
		fc.assert(
			fc.property(roomArb, artArb, sizeArb, handArb, (roomId, artId, size, hand) => {
				const at = landingAt(roomId, artId, size, hand, []);
				if (at === null || !('x' in at)) throw new Error('expected a free place');
				const [x = 0, y = 0] = poseOf(put(roomId, at, { size }), artId)?.point ?? [];
				expect(Math.hypot(x - at.x, y - at.y)).toBeLessThan(0.2);
			})
		);
	});

	it('lands nowhere outside the room', () => {
		expect(landingAt('tree', 'crown', 'normal', [-5, 100], [])).toBeNull();
		expect(landingAt('tree', 'crown', 'normal', [Number.NaN, 100], [])).toBeNull();
		expect(landingAt('attic', 'crown', 'normal', [10, 100], [])).toBeNull();
	});
});

describe('nudged', () => {
	function walk(roomId: string, artId: string, from: PlacedAt, direction: Direction): PlacedAt[] {
		const steps: PlacedAt[] = [];
		let at: PlacedAt | null = from;
		while (at !== null && steps.length < 200) {
			at = nudged(put(roomId, at), artId, direction);
			if (at !== null) steps.push(at);
		}
		return steps;
	}

	it('always comes to an end, whatever the way', () => {
		for (const roomId of ROOM_IDS) {
			for (const artId of ['crown', 'chef-hat']) {
				for (const direction of ['left', 'right', 'up', 'down'] as const) {
					const steps = walk(roomId, artId, { x: 280, y: 290 }, direction);
					expect(steps.length, `${artId} ${direction} in ${roomId}`).toBeLessThan(200);
				}
			}
		}
	});

	it('climbs from the floor to the shelf above, and comes back down', () => {
		const shelf = ROOMS['tree']?.spots['shelf']?.point ?? [0, 0];
		const up = walk('tree', 'crown', { x: shelf[0], y: 300 }, 'up');
		expect(up.at(-1)).toEqual({ x: shelf[0], y: shelf[1] });
		const down = walk('tree', 'crown', up.at(-1) ?? { x: 0, y: 0 }, 'down');
		expect(down.at(-1)).toMatchObject({ x: shelf[0] });
		expect((down.at(-1) as { y: number }).y).toBeGreaterThan(300);
	});

	it('goes from side to side by one step', () => {
		const at = nudged(put('tree', { x: 280, y: 290 }), 'crown', 'left');
		expect(at).toEqual({ x: 268, y: 290 });
	});
});

describe('roomiest', () => {
	it('takes the first free marked place', () => {
		expect(roomiest('tree', 'crown', 'normal', ['pegs', 'desk', 'shelf'], [])).toEqual({
			spotId: 'desk'
		});
	});

	it('finds a place for every object once the marked places are all taken', () => {
		for (const roomId of ROOM_IDS) {
			const taken = spotIds(roomId).flatMap((spotId) => {
				const artId = ART_IDS.find(
					(id) => DECORATION_ARTS[id]?.mount === ROOMS[roomId]?.spots[spotId]?.mount
				);
				const frame = objectFrame(put(roomId, { spotId }), artId ?? '');
				return frame ? [frame] : [];
			});
			for (const artId of ART_IDS) {
				expect(roomiest(roomId, artId, 'normal', [], taken), `${artId} ${roomId}`).not.toBeNull();
			}
		}
	});
});

describe('companionBeside', () => {
	it('stays in the room and turns towards the object, whatever the object', () => {
		fc.assert(
			fc.property(roomArb, artArb, handArb, (roomId, artId, [x, y]) => {
				const frame = objectFrame(put(roomId, { x, y }), artId);
				if (!frame) throw new Error('expected a frame');
				const beside = companionBeside(frame);
				expect(beside.x).toBeGreaterThanOrEqual(0);
				expect(beside.x + COMPANION_SPOT.size).toBeLessThanOrEqual(SCENE_WIDTH);
			})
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
		const shelf: HideoutTarget = { kind: 'spot', spotId: 'shelf' };
		expect(sameTarget(shelf, { kind: 'spot', spotId: 'shelf' })).toBe(true);
		expect(sameTarget(shelf, { kind: 'spot', spotId: 'desk' })).toBe(false);
		expect(sameTarget(shelf, COMPANION_TARGET)).toBe(false);
		expect(sameTarget(null, null)).toBe(true);
		expect(sameTarget(COMPANION_TARGET, null)).toBe(false);
	});
});
