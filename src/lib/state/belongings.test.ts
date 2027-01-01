import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { CompanionChoice } from '../engine/rewards/types';
import {
	moveObject,
	putAwayObject,
	readBelongings,
	readHideout,
	setDownObject,
	spotOf,
	wearObject,
	type BelongingRules,
	type Belongings,
	type ObjectMove
} from './belongings';
import { createProfile, withCompanion, withHideout } from './profile';
import type { HideoutState, PlacedObject, Profile } from './types';

const ROOM = 'tree';
const PLACES = ['ceiling', 'wall', 'pegs', 'shelf', 'rug'];

/** Each object of these tests: the places it fits, and its slot when the companion can wear it. */
const OBJECTS: Readonly<Record<string, { places: readonly string[]; slot?: string }>> = {
	hat: { places: ['pegs', 'shelf'], slot: 'head' },
	cap: { places: ['pegs'], slot: 'head' },
	boots: { places: ['rug'], slot: 'feet' },
	scarf: { places: ['pegs', 'wall'], slot: 'neck' },
	medal: { places: ['wall', 'pegs'] },
	cup: { places: ['shelf', 'rug'] }
};
const OBJECT_IDS = Object.keys(OBJECTS);
/** Won by no one in these tests. */
const NOT_WON = 'crown';

const RULES: BelongingRules = {
	fits: (id, { roomId, at }) =>
		roomId === ROOM &&
		OBJECTS[id] !== undefined &&
		(!('spotId' in at) || OBJECTS[id].places.includes(at.spotId)),
	wear: (choice, id) => {
		const slot = OBJECTS[id]?.slot;
		if (slot === undefined) return null;
		const kept = choice.wornItemIds.filter((worn) => OBJECTS[worn]?.slot !== slot);
		return { ...choice, wornItemIds: [...kept, id] };
	}
};

/** An object on a marked place of the room, as it is set down. */
function on(place: string, objectId: string): PlacedObject {
	return { objectId, roomId: ROOM, at: { spotId: place }, flipped: false, size: 'normal' };
}

function at(place: string) {
	return { roomId: ROOM, at: { spotId: place } };
}

/** A hideout from what each place holds. */
function cabin(places: Record<string, string>): HideoutState {
	return {
		ambience: null,
		objects: Object.entries(places).map(([place, id]) => on(place, id))
	};
}

function childWith(places: Record<string, string> | HideoutState, wornItemIds: string[]): Profile {
	const hideout = Array.isArray(places['objects'])
		? (places as HideoutState)
		: cabin(places as Record<string, string>);
	const profile = createProfile({ id: 'p-1', name: 'Nour', now: 1, platform: 'pc' });
	return withHideout(withCompanion(profile, { ...profile.companion, wornItemIds }), hideout);
}

/** Every object of the profile, wherever it is, with how many times it is there. */
function spots(belongings: Belongings): Map<string, number> {
	const counted = new Map<string, number>();
	for (const id of [
		...belongings.hideout.objects.map(({ objectId }) => objectId),
		...belongings.companion.wornItemIds
	]) {
		counted.set(id, (counted.get(id) ?? 0) + 1);
	}
	return counted;
}

function expectEachInOneSpot(belongings: Belongings) {
	for (const [id, count] of spots(belongings)) expect(count, id).toBe(1);
}

describe('readHideout', () => {
	it('leaves out what does not fit its place, an unknown place and an object set down twice', () => {
		expect(
			readHideout(
				cabin({
					ceiling: 'hat',
					wall: 'medal',
					pegs: 'medal',
					shelf: NOT_WON,
					attic: 'cup',
					rug: 'cup'
				}),
				RULES
			)
		).toEqual([on('wall', 'medal'), on('rug', 'cup')]);
	});

	it('shows the first of two objects on the same place, and both where they are free', () => {
		const free = { ...on('pegs', 'cap'), at: { x: 40, y: 60 } };
		const objects = [on('pegs', 'hat'), on('pegs', 'scarf'), free];
		expect(readHideout({ ambience: null, objects }, RULES)).toEqual([on('pegs', 'hat'), free]);
	});
});

describe('readBelongings', () => {
	it('keeps in the hideout an object both set down and worn: the companion does not wear it', () => {
		const child = childWith({ pegs: 'hat' }, ['hat', 'boots']);
		const read = readBelongings(child, RULES);
		expect(read.hideout).toEqual(cabin({ pegs: 'hat' }));
		expect(read.companion.wornItemIds).toEqual(['boots']);
		expect(spotOf(read, 'hat')).toEqual({ kind: 'placed', placed: on('pegs', 'hat') });
		expect(spotOf(read, 'boots')).toEqual({ kind: 'worn' });
		expect(spotOf(read, 'cup')).toEqual({ kind: 'stored' });
	});

	it('lets the companion wear an object whose place in the hideout is not allowed', () => {
		const read = readBelongings(childWith({ rug: 'hat' }, ['hat']), RULES);
		expect(read.hideout).toEqual(cabin({}));
		expect(read.companion.wornItemIds).toEqual(['hat']);
	});

	it('gives back the same companion when nothing is in two spots', () => {
		const child = childWith({ shelf: 'cup' }, ['hat']);
		expect(readBelongings(child, RULES).companion).toBe(child.companion);
	});
});

describe('setDownObject', () => {
	it('sets an object down in a free place that fits it', () => {
		const child = setDownObject(childWith({}, []), 'cup', at('shelf'), RULES);
		expect(child.hideout).toEqual(cabin({ shelf: 'cup' }));
	});

	it('moves an object from one place to another', () => {
		const child = setDownObject(childWith({ pegs: 'hat' }, []), 'hat', at('shelf'), RULES);
		expect(child.hideout).toEqual(cabin({ shelf: 'hat' }));
	});

	it('never takes a place another object holds: nothing leaves its place by itself', () => {
		const before = childWith({ pegs: 'hat', rug: 'cup' }, []);
		expect(setDownObject(before, 'scarf', at('pegs'), RULES)).toBe(before);
	});

	it('sets an object down anywhere, in front of the others, as large and turned as it was', () => {
		const turned = { ...on('shelf', 'cup'), flipped: true, size: 'large' as const };
		const objects = [turned, on('pegs', 'hat')];
		const free = { roomId: ROOM, at: { x: 120.5, y: 280 } };
		const child = setDownObject(childWith({ ambience: 'day', objects }, []), 'cup', free, RULES);
		expect(child.hideout).toEqual({
			ambience: 'day',
			objects: [on('pegs', 'hat'), { ...turned, ...free }]
		});
	});

	it('takes off the companion what it sets down', () => {
		const child = setDownObject(childWith({}, ['hat', 'boots']), 'hat', at('pegs'), RULES);
		expect(child.hideout).toEqual(cabin({ pegs: 'hat' }));
		expect(child.companion.wornItemIds).toEqual(['boots']);
	});

	it('changes nothing for an object where it does not fit, not won, or an unknown place', () => {
		const before = childWith({ pegs: 'hat' }, ['boots']);
		expect(setDownObject(before, 'boots', at('pegs'), RULES)).toBe(before);
		expect(setDownObject(before, NOT_WON, at('pegs'), RULES)).toBe(before);
		expect(setDownObject(before, 'cup', at('attic'), RULES)).toBe(before);
	});
});

describe('the changes of a hideout', () => {
	const child = childWith({ pegs: 'hat', rug: 'cup' }, ['boots']);

	it('turns and resizes an object where it is', () => {
		const after = moveObject(
			child,
			{ kind: 'adjust', objectId: 'hat', flipped: true, size: 'huge' },
			RULES
		);
		expect(after.hideout.objects).toEqual([
			{ ...on('pegs', 'hat'), flipped: true, size: 'huge' },
			on('rug', 'cup')
		]);
	});

	it('does not resize what is not in the hideout', () => {
		const change = { kind: 'adjust', objectId: 'boots', flipped: true, size: 'huge' } as const;
		expect(moveObject(child, change, RULES)).toBe(child);
	});

	it('puts away every object of one room, and only of that one', () => {
		const other = { ...on('rug', 'scarf'), roomId: 'kitchen' };
		const two = childWith({ ambience: null, objects: [on('pegs', 'hat'), other] }, ['boots']);
		const after = moveObject(two, { kind: 'clear-room', roomId: ROOM }, RULES);
		expect(after.hideout.objects).toEqual([other]);
		expect(after.companion.wornItemIds).toEqual(['boots']);
	});

	it('takes everything back as it was', () => {
		const cleared = moveObject(child, { kind: 'clear-room', roomId: ROOM }, RULES);
		const worn = moveObject(cleared, { kind: 'wear', objectId: 'hat' }, RULES);
		const back = moveObject(
			worn,
			{
				kind: 'restore',
				objects: child.hideout.objects,
				wornItemIds: child.companion.wornItemIds
			},
			RULES
		);
		expect(back).toEqual(child);
	});

	it('keeps the mood the child chose', () => {
		const party = moveObject(child, { kind: 'ambience', ambience: 'party' }, RULES);
		expect(party.hideout).toEqual({ ...child.hideout, ambience: 'party' });
	});
});

describe('wearObject', () => {
	it('puts the object on the companion and takes it out of the hideout', () => {
		const child = wearObject(childWith({ pegs: 'hat', rug: 'cup' }, []), 'hat', RULES);
		expect(child.hideout).toEqual(cabin({ rug: 'cup' }));
		expect(child.companion.wornItemIds).toEqual(['hat']);
	});

	it('follows the rules of « Mon compagnon »: one object per slot', () => {
		const child = wearObject(childWith({}, ['hat', 'boots']), 'cap', RULES);
		expect(child.companion.wornItemIds).toEqual(['boots', 'cap']);
		expect(spotOf(child, 'hat')).toEqual({ kind: 'stored' });
	});

	it('changes nothing for a trophy or an object not won', () => {
		const before = childWith({ wall: 'medal' }, []);
		expect(wearObject(before, 'medal', RULES)).toBe(before);
		expect(wearObject(before, NOT_WON, RULES)).toBe(before);
	});
});

describe('putAwayObject', () => {
	it('takes an object out of the hideout, and only it', () => {
		const child = putAwayObject(childWith({ pegs: 'hat', rug: 'cup' }, ['boots']), 'hat', RULES);
		expect(child.hideout).toEqual(cabin({ rug: 'cup' }));
		expect(child.companion.wornItemIds).toEqual(['boots']);
	});

	it('takes an object off the companion', () => {
		const child = putAwayObject(childWith({}, ['hat', 'boots']), 'boots', RULES);
		expect(child.companion.wornItemIds).toEqual(['hat']);
		expect(spotOf(child, 'boots')).toEqual({ kind: 'stored' });
	});

	it('keeps the name and the colour of the companion', () => {
		const before = withCompanion(childWith({}, ['hat']), {
			name: 'Pivoine',
			colorId: 'teal',
			wornItemIds: ['hat']
		});
		const child = putAwayObject(before, 'hat', RULES);
		expect(child.companion).toEqual({ name: 'Pivoine', colorId: 'teal', wornItemIds: [] });
	});
});

const placeArb = fc.constantFrom(...PLACES, 'attic');
const objectArb = fc.constantFrom(...OBJECT_IDS, NOT_WON);
const atArb = fc.oneof(
	placeArb.map((spotId) => ({ spotId })),
	fc.record({ x: fc.nat({ max: 560 }), y: fc.nat({ max: 320 }) })
);
const moveArb: fc.Arbitrary<ObjectMove> = fc.oneof(
	fc.record({
		kind: fc.constant('set-down' as const),
		objectId: objectArb,
		roomId: fc.constant(ROOM),
		at: atArb
	}),
	fc.record({ kind: fc.constant('wear' as const), objectId: objectArb }),
	fc.record({ kind: fc.constant('put-away' as const), objectId: objectArb })
);
/** Any profile a device may hold: objects set down twice, worn and set down, in wrong places. */
const childArb = fc
	.record({
		hideout: fc.dictionary(placeArb, objectArb, { maxKeys: 6 }),
		worn: fc.uniqueArray(objectArb, { maxLength: 4 })
	})
	.map(({ hideout, worn }) => childWith(hideout, worn));

describe('belongings properties', () => {
	it('never shows an object in two spots, whatever the profile kept', () => {
		fc.assert(fc.property(childArb, (child) => expectEachInOneSpot(readBelongings(child, RULES))));
	});

	it('never keeps an object in two spots, whatever the child does', () => {
		fc.assert(
			fc.property(childArb, fc.array(moveArb, { maxLength: 8 }), (child, moves) => {
				let profile = child;
				for (const move of moves) {
					profile = moveObject(profile, move, RULES);
					if (profile === child) continue;
					expectEachInOneSpot(readBelongings(profile, RULES));
				}
			})
		);
	});

	it('puts the object where the child said, when it may go there', () => {
		fc.assert(
			fc.property(childArb, moveArb, (child, move) => {
				const after = readBelongings(moveObject(child, move, RULES), RULES);
				const spot = spotOf(after, move.objectId);
				if (move.kind === 'put-away') expect(spot).toEqual({ kind: 'stored' });
				if (move.kind === 'set-down' && RULES.fits(move.objectId, move)) {
					const before = spotOf(readBelongings(child, RULES), move.objectId);
					// Refused, the place held by another object: then it stays where it was.
					if (JSON.stringify(spot) !== JSON.stringify(before)) {
						expect(spot).toMatchObject({ kind: 'placed', placed: { at: move.at } });
					}
				}
				if (move.kind === 'wear' && OBJECTS[move.objectId]?.slot !== undefined) {
					expect(spot).toEqual({ kind: 'worn' });
				}
			})
		);
	});

	it('moves no other object than the one moved, but what it pushes out of its spot', () => {
		fc.assert(
			fc.property(childArb, moveArb, (child, move) => {
				const before = readBelongings(child, RULES);
				const after = readBelongings(moveObject(child, move, RULES), RULES);
				for (const id of OBJECT_IDS) {
					if (id === move.objectId) continue;
					const was = spotOf(before, id);
					const is = spotOf(after, id);
					if (JSON.stringify(was) === JSON.stringify(is)) continue;
					// Only to « Mes objets »: pushed out of the place taken, or of the slot worn.
					expect(is, id).toEqual({ kind: 'stored' });
				}
			})
		);
	});

	it('reads the same twice', () => {
		fc.assert(
			fc.property(childArb, (child) => {
				const once = readBelongings(child, RULES);
				const twice = readBelongings({ ...child, ...once }, RULES);
				expect(twice).toEqual(once);
			})
		);
	});

	it('never mutates the profile it is given', () => {
		fc.assert(
			fc.property(childArb, moveArb, (child, move) => {
				const snapshot = structuredClone(child);
				moveObject(child, move, RULES);
				readBelongings(child, RULES);
				expect(child).toEqual(snapshot);
			})
		);
	});
});

describe('the companion choice of a profile', () => {
	it('keeps its other fields when it is cleaned at reading', () => {
		const choice: CompanionChoice = { name: 'Pivoine', colorId: 'teal', wornItemIds: ['hat'] };
		const child = withCompanion(childWith({ shelf: 'hat' }, []), choice);
		expect(readBelongings(child, RULES).companion).toEqual({ ...choice, wornItemIds: [] });
	});
});
