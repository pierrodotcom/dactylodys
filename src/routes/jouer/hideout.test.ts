import fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { RewardDefinition } from '$lib/engine/rewards';
import { m } from '$lib/paraglide/messages.js';
import { readBelongings, setDownObject, wearObject } from '$lib/state/belongings';
import { createProfile, withCompanion, withHideout } from '$lib/state/profile';
import type { HideoutState, PlacedAt, PlacedObject } from '$lib/state/types';
import {
	arrangeHideout,
	belongingRules,
	familyOf,
	HIDEOUT_RULES,
	isDecoration,
	OBJECT_FAMILIES,
	openRooms,
	parseHideoutRules,
	spotsFor,
	storedObjects,
	type HideoutRoom
} from './hideout';
import { REWARD_CATALOGUE } from './rewards';

const rules = HIDEOUT_RULES;
const catalogue = REWARD_CATALOGUE;
const decorations = catalogue.rewards.filter((reward) => isDecoration(rules, reward));
const everything: ReadonlySet<string> = new Set(catalogue.rewards.map((reward) => reward.id));
const TREE = rules.rooms[0] as HideoutRoom;

function byArt(artId: string): RewardDefinition {
	const reward = catalogue.rewards.find((candidate) => candidate.artId === artId);
	if (!reward) throw new Error(`no reward drawn as ${artId}`);
	return reward;
}

function set(reward: string, at: PlacedAt | string, roomId = TREE.id): PlacedObject {
	return {
		objectId: reward,
		roomId,
		at: typeof at === 'string' ? { spotId: at } : at,
		flipped: false,
		size: 'normal'
	};
}

function cabin(...objects: PlacedObject[]): HideoutState {
	return { ambience: null, objects };
}

const CROWN = byArt('crown');
const HAT = byArt('chef-hat');
const MEDAL = byArt('medal-dinosaurs');
const TRICK = catalogue.rewards.find((reward) => reward.kind === 'skill');
const [CROWN_SPOT, CROWN_OTHER_SPOT] = spotsFor(rules, TREE, CROWN).map(({ id }) => id) as [
	string,
	string
];
const HAT_SPOT = spotsFor(rules, TREE, HAT)[0]?.id ?? '';
const NOT_FOR_CROWN = HAT_SPOT;

const ownedArb = fc
	.subarray(catalogue.rewards.map((reward) => reward.id))
	.map((ids): ReadonlySet<string> => new Set(ids));
/** What a profile may hold: rooms, places and rewards known or not, owned or not. */
const hideoutArb: fc.Arbitrary<HideoutState> = fc.record({
	ambience: fc.constant(null),
	objects: fc.array(
		fc.record({
			objectId: fc.oneof(
				fc.constantFrom(...decorations.map(({ id }) => id)),
				fc.constantFrom('fr.reward.gone', TRICK?.id ?? 'fr.reward.trick')
			),
			roomId: fc.constantFrom(...rules.rooms.map(({ id }) => id), 'attic'),
			at: fc.oneof(
				fc.record({
					spotId: fc.constantFrom(
						...rules.rooms.flatMap(({ spots }) => spots.map(({ id }) => id)),
						'roof'
					)
				}),
				fc.record({ x: fc.nat({ max: 560 }), y: fc.nat({ max: 320 }) })
			),
			flipped: fc.boolean(),
			size: fc.constant('normal' as const)
		}),
		{ maxLength: 12 }
	)
});

describe('the rules of the hideout', () => {
	const room = { id: 'a', opens: { kind: 'always' }, spots: [spot('shelf')] };

	function spot(id: string): object {
		return { id, label: 'shelf', mount: 'stand' };
	}

	it('reads the shipped rules', () => {
		const data: unknown = JSON.parse(readFileSync('content/common/hideout.json', 'utf8'));
		expect(parseHideoutRules(data)).toEqual(HIDEOUT_RULES);
	});

	it('gives every object of the catalogue a place in every room but the one of the souvenirs', () => {
		for (const reward of decorations) {
			for (const one of rules.rooms) {
				expect(spotsFor(rules, one, reward), `${reward.artId} in ${one.id}`).not.toHaveLength(0);
			}
		}
	});

	it('has a place for every souvenir of the great journey in its room', () => {
		const travel = rules.rooms.find(({ id }) => id === 'travel');
		const souvenirs = decorations.filter((reward) => familyOf(reward) === 'souvenirs');
		expect(souvenirs).toHaveLength(12);
		const standing = travel?.spots.filter(({ mount }) => mount === 'stand') ?? [];
		expect(standing.length).toBeGreaterThanOrEqual(souvenirs.length);
		for (const reward of souvenirs) expect(rules.decorations[reward.artId]).toBe('stand');
	});

	it('names no drawing that the catalogue does not have, and no trick', () => {
		const objects = catalogue.rewards.filter((reward) => reward.kind !== 'skill');
		expect(Object.keys(rules.decorations).sort()).toEqual(objects.map((r) => r.artId).sort());
		if (TRICK) expect(isDecoration(rules, TRICK)).toBe(false);
	});

	it('names every room and every place for the child, in every language', () => {
		const messages = m as unknown as Record<string, (() => string) | undefined>;
		for (const { id, spots } of rules.rooms) {
			expect(messages[`play_hideout_room_${id}`]?.(), id).toBeTruthy();
			for (const { label } of spots) {
				const key = `play_hideout_place_${label.replaceAll('-', '_')}`;
				expect(messages[key]?.(), key).toBeTruthy();
			}
		}
	});

	it('gives every place its own identifier, whatever the room', () => {
		const ids = rules.rooms.flatMap(({ spots }) => spots.map(({ id }) => id));
		expect(new Set(ids).size).toBe(ids.length);
	});

	it.each([
		['a room twice', { rooms: [room, room] }, /rooms\[1\]\.id/],
		['a place twice', { rooms: [{ ...room, spots: [spot('a'), spot('a')] }] }, /spots\[1\]\.id/],
		['a room without a place', { rooms: [{ ...room, spots: [] }] }, /spots/],
		['no room at all', { rooms: [] }, /rooms/],
		['a first room that may be closed', { rooms: [{ ...room, opens: { kind: 'journey' } }] }, /0/],
		['an unknown way to open', { rooms: [{ ...room, opens: { kind: 'days' } }] }, /opens\.kind/],
		['an unknown mount', { rooms: [room], decorations: { crown: 'float' } }, /crown/],
		['an unknown property', { rooms: [room], coins: 1 }, /coins/]
	])('refuses %s', (_label, data, message) => {
		expect(() => parseHideoutRules({ schemaVersion: 2, decorations: {}, ...data })).toThrow(
			message
		);
	});
});

describe('openRooms', () => {
	const worlds = rules.rooms.flatMap(({ opens }) =>
		opens.kind === 'world-played'
			? [
					{
						id: opens.worldId,
						lessons: [{ id: `${opens.worldId}-1` }, { id: `${opens.worldId}-2` }]
					}
				]
			: []
	);
	const progression = { worlds } as unknown as Parameters<typeof openRooms>[1]['progression'];
	const entry = { bestAccuracy: 41, stars: 0, attempts: 1, lastPlayedAt: 5 } as const;
	const ids = (lessons: readonly string[], journeyOpen = false, objects: PlacedObject[] = []) =>
		openRooms(
			rules,
			{
				progression,
				progress: { lessons: Object.fromEntries(lessons.map((id) => [id, entry])), chars: {} },
				journeyOpen
			},
			objects
		).map(({ id }) => id);

	it('opens the cabin alone to a new child', () => {
		expect(ids([])).toEqual(['tree']);
	});

	it('opens the room of a world once one of its lessons was played, whatever the result', () => {
		expect(ids(['fr.world.cuisine-2'])).toEqual(['tree', 'kitchen']);
	});

	it('opens every room to a child who has been everywhere', () => {
		expect(
			ids(
				worlds.map(({ id }) => `${id}-1`),
				true
			)
		).toEqual(rules.rooms.map(({ id }) => id));
	});

	it('never closes a room that holds an object', () => {
		expect(ids([], false, [set(CROWN.id, { x: 100, y: 300 }, 'garden')])).toEqual([
			'tree',
			'garden'
		]);
	});
});

describe('arrangeHideout', () => {
	it('shows an empty cabin for a new profile', () => {
		expect(arrangeHideout(cabin(), rules, catalogue, everything)).toEqual([]);
	});

	it('leaves out an unknown reward, room or place and what is not owned', () => {
		const good = set(CROWN.id, CROWN_OTHER_SPOT);
		const hideout = cabin(
			set('fr.reward.gone', CROWN_SPOT),
			set(CROWN.id, 'roof'),
			set(CROWN.id, CROWN_SPOT, 'attic'),
			good
		);
		expect(arrangeHideout(hideout, rules, catalogue, everything)).toEqual([
			{ reward: CROWN, placed: good }
		]);
		expect(arrangeHideout(hideout, rules, catalogue, new Set())).toEqual([]);
	});

	it('leaves out a reward put where it does not fit, and a trick', () => {
		const hideout = cabin(set(CROWN.id, NOT_FOR_CROWN), set(TRICK?.id ?? '', CROWN_SPOT));
		expect(arrangeHideout(hideout, rules, catalogue, everything)).toEqual([]);
	});

	it('only shows owned rewards, each once, in places that fit them', () => {
		fc.assert(
			fc.property(hideoutArb, ownedArb, (hideout, owned) => {
				const arranged = arrangeHideout(hideout, rules, catalogue, owned);
				const ids = arranged.map(({ reward }) => reward.id);
				expect(new Set(ids).size).toBe(ids.length);
				for (const { reward, placed } of arranged) {
					expect(owned.has(reward.id)).toBe(true);
					expect(hideout.objects).toContain(placed);
				}
			})
		);
	});
});

describe('the objects of the cabin, with the rules of the catalogue', () => {
	const belongings = belongingRules(rules, catalogue, everything);
	const child = createProfile({ id: 'p-1', name: 'Nour', now: 1, platform: 'pc' });
	const at = (spotId: string) => ({ roomId: TREE.id, at: { spotId } });

	it('sets an owned object down on a place that fits it, and moves it anywhere', () => {
		const first = setDownObject(child, CROWN.id, at(CROWN_SPOT), belongings);
		expect(first.hideout).toEqual(cabin(set(CROWN.id, CROWN_SPOT)));
		const free = { roomId: 'kitchen', at: { x: 120, y: 290 } };
		const moved = setDownObject(first, CROWN.id, free, belongings);
		expect(moved.hideout).toEqual(cabin(set(CROWN.id, free.at, 'kitchen')));
	});

	it('does not set down an object not won yet, nor where it does not fit', () => {
		const onlyHat = belongingRules(rules, catalogue, new Set([HAT.id]));
		expect(setDownObject(child, CROWN.id, at(CROWN_SPOT), onlyHat)).toBe(child);
		expect(setDownObject(child, CROWN.id, at(NOT_FOR_CROWN), belongings)).toBe(child);
		expect(setDownObject(child, 'fr.reward.x', at(CROWN_SPOT), belongings)).toBe(child);
	});

	it('takes off the companion an item set down in the cabin, and the other way round', () => {
		const worn = wearObject(child, HAT.id, belongings);
		expect(worn.companion.wornItemIds).toEqual([HAT.id]);
		const setDown = setDownObject(worn, HAT.id, at(HAT_SPOT), belongings);
		expect(setDown.companion.wornItemIds).toEqual([]);
		expect(setDown.hideout).toEqual(cabin(set(HAT.id, HAT_SPOT)));
		const wornAgain = wearObject(setDown, HAT.id, belongings);
		expect(wornAgain.hideout).toEqual(cabin());
		expect(wornAgain.companion.wornItemIds).toEqual([HAT.id]);
	});

	it('never puts a trophy on the companion', () => {
		expect(wearObject(child, MEDAL.id, belongings)).toBe(child);
	});

	it('wears one item per slot, as « Mon compagnon » does', () => {
		const other = catalogue.rewards.find(
			(reward) => reward.kind === 'item' && reward.slot === HAT.slot && reward.id !== HAT.id
		);
		if (!other) throw new Error('expected a second item for the head');
		const worn = wearObject(wearObject(child, HAT.id, belongings), other.id, belongings);
		expect(worn.companion.wornItemIds).toEqual([other.id]);
	});

	it('shows an object both worn and set down in the cabin only', () => {
		const both = withCompanion(withHideout(child, cabin(set(HAT.id, HAT_SPOT))), {
			...child.companion,
			wornItemIds: [HAT.id]
		});
		const read = readBelongings(both, belongings);
		expect(read.hideout).toEqual(cabin(set(HAT.id, HAT_SPOT)));
		expect(read.companion.wornItemIds).toEqual([]);
	});
});

describe('storedObjects', () => {
	it('lists what the child owns and has not set down, worn items included, never a trick', () => {
		const owned = new Set([CROWN.id, HAT.id, MEDAL.id, TRICK?.id ?? '']);
		const arranged = arrangeHideout(cabin(set(CROWN.id, CROWN_SPOT)), rules, catalogue, owned);
		const stored = storedObjects(arranged, rules, catalogue, owned).map((reward) => reward.id);
		expect(stored.sort()).toEqual([HAT.id, MEDAL.id].sort());
	});

	it('shows nothing to win', () => {
		expect(storedObjects([], rules, catalogue, new Set())).toEqual([]);
	});

	it('puts every object the child owns in one spot: the cabin or « Mes objets »', () => {
		fc.assert(
			fc.property(hideoutArb, ownedArb, (hideout, owned) => {
				const arranged = arrangeHideout(hideout, rules, catalogue, owned);
				const ids = [
					...storedObjects(arranged, rules, catalogue, owned),
					...arranged.map(({ reward }) => reward)
				].map(({ id }) => id);
				const expected = decorations.filter(({ id }) => owned.has(id)).map(({ id }) => id);
				expect(ids.sort()).toEqual(expected.sort());
			})
		);
	});
});

describe('familyOf', () => {
	it('sorts every object in a family, and leaves none empty', () => {
		const families = new Set(decorations.map(familyOf));
		expect([...families].sort()).toEqual([...OBJECT_FAMILIES].sort());
	});
});
