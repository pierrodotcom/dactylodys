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
import type { Profile } from './types';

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
	places: PLACES,
	fits: (id, place) => OBJECTS[id]?.places.includes(place) ?? false,
	wear: (choice, id) => {
		const slot = OBJECTS[id]?.slot;
		if (slot === undefined) return null;
		const kept = choice.wornItemIds.filter((worn) => OBJECTS[worn]?.slot !== slot);
		return { ...choice, wornItemIds: [...kept, id] };
	}
};

function childWith(hideout: Record<string, string>, wornItemIds: string[]): Profile {
	const profile = createProfile({ id: 'p-1', name: 'Nour', now: 1, platform: 'pc' });
	return withHideout(withCompanion(profile, { ...profile.companion, wornItemIds }), hideout);
}

/** Every object of the profile, wherever it is, with how many times it is there. */
function spots(belongings: Belongings): Map<string, number> {
	const counted = new Map<string, number>();
	for (const id of [...Object.values(belongings.hideout), ...belongings.companion.wornItemIds]) {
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
				{ ceiling: 'hat', wall: 'medal', pegs: 'medal', shelf: NOT_WON, attic: 'cup', rug: 'cup' },
				RULES
			)
		).toEqual({ wall: 'medal', rug: 'cup' });
	});
});

describe('readBelongings', () => {
	it('keeps in the hideout an object both set down and worn: the companion does not wear it', () => {
		const child = childWith({ pegs: 'hat' }, ['hat', 'boots']);
		const read = readBelongings(child, RULES);
		expect(read.hideout).toEqual({ pegs: 'hat' });
		expect(read.companion.wornItemIds).toEqual(['boots']);
		expect(spotOf(read, 'hat')).toEqual({ kind: 'place', place: 'pegs' });
		expect(spotOf(read, 'boots')).toEqual({ kind: 'worn' });
		expect(spotOf(read, 'cup')).toEqual({ kind: 'stored' });
	});

	it('lets the companion wear an object whose place in the hideout is not allowed', () => {
		const read = readBelongings(childWith({ rug: 'hat' }, ['hat']), RULES);
		expect(read.hideout).toEqual({});
		expect(read.companion.wornItemIds).toEqual(['hat']);
	});

	it('gives back the same companion when nothing is in two spots', () => {
		const child = childWith({ shelf: 'cup' }, ['hat']);
		expect(readBelongings(child, RULES).companion).toBe(child.companion);
	});
});

describe('setDownObject', () => {
	it('sets an object down in a free place that fits it', () => {
		const child = setDownObject(childWith({}, []), 'cup', 'shelf', RULES);
		expect(child.hideout).toEqual({ shelf: 'cup' });
	});

	it('moves an object from one place to another', () => {
		const child = setDownObject(childWith({ pegs: 'hat' }, []), 'hat', 'shelf', RULES);
		expect(child.hideout).toEqual({ shelf: 'hat' });
	});

	it('sends what the place held back to « Mes objets »', () => {
		const child = setDownObject(childWith({ pegs: 'hat', rug: 'cup' }, []), 'scarf', 'pegs', RULES);
		expect(child.hideout).toEqual({ pegs: 'scarf', rug: 'cup' });
		expect(spotOf(child, 'hat')).toEqual({ kind: 'stored' });
	});

	it('takes off the companion what it sets down', () => {
		const child = setDownObject(childWith({}, ['hat', 'boots']), 'hat', 'pegs', RULES);
		expect(child.hideout).toEqual({ pegs: 'hat' });
		expect(child.companion.wornItemIds).toEqual(['boots']);
	});

	it('changes nothing for an object where it does not fit, not won, or an unknown place', () => {
		const before = childWith({ pegs: 'hat' }, ['boots']);
		expect(setDownObject(before, 'boots', 'pegs', RULES)).toBe(before);
		expect(setDownObject(before, NOT_WON, 'pegs', RULES)).toBe(before);
		expect(setDownObject(before, 'cup', 'attic', RULES)).toBe(before);
	});
});

describe('wearObject', () => {
	it('puts the object on the companion and takes it out of the hideout', () => {
		const child = wearObject(childWith({ pegs: 'hat', rug: 'cup' }, []), 'hat', RULES);
		expect(child.hideout).toEqual({ rug: 'cup' });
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
		expect(child.hideout).toEqual({ rug: 'cup' });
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
const moveArb: fc.Arbitrary<ObjectMove> = fc.oneof(
	fc.record({ kind: fc.constant('set-down' as const), objectId: objectArb, place: placeArb }),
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
					// What a move keeps is already clean: one spot per object, every object where it fits.
					expectEachInOneSpot(profile);
					expect(readHideout(profile.hideout, RULES)).toEqual(profile.hideout);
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
				if (move.kind === 'set-down' && RULES.fits(move.objectId, move.place)) {
					expect(spot).toEqual({ kind: 'place', place: move.place });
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
