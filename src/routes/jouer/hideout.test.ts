import fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { RewardDefinition } from '$lib/engine/rewards';
import { readBelongings, setDownObject, wearObject } from '$lib/state/belongings';
import { createProfile, withCompanion, withHideout } from '$lib/state/profile';
import {
	arrangeHideout,
	belongingRules,
	HIDEOUT_RULES,
	isDecoration,
	parseHideoutRules,
	placesOf,
	storedObjects,
	type HideoutLayout
} from './hideout';
import { REWARD_CATALOGUE } from './rewards';

const rules = HIDEOUT_RULES;
const catalogue = REWARD_CATALOGUE;
const decorations = catalogue.rewards.filter((reward) => isDecoration(rules, reward));
const everything: ReadonlySet<string> = new Set(catalogue.rewards.map((reward) => reward.id));

function byArt(artId: string): RewardDefinition {
	const reward = catalogue.rewards.find((candidate) => candidate.artId === artId);
	if (!reward) throw new Error(`no reward drawn as ${artId}`);
	return reward;
}

const CROWN = byArt('crown');
const HAT = byArt('chef-hat');
const MEDAL = byArt('medal-dinosaurs');
const TRICK = catalogue.rewards.find((reward) => reward.kind === 'skill');
const [CROWN_PLACE, CROWN_OTHER_PLACE] = placesOf(rules, CROWN) as [string, string];
const NOT_FOR_CROWN = rules.places.find((place) => !placesOf(rules, CROWN).includes(place)) ?? '';

const placeArb = fc.constantFrom(...rules.places);
const rewardArb = fc.constantFrom(...decorations);
const ownedArb = fc
	.subarray(catalogue.rewards.map((reward) => reward.id))
	.map((ids): ReadonlySet<string> => new Set(ids));
/** What a profile may hold: places and rewards known or not, owned or not. */
const layoutArb: fc.Arbitrary<HideoutLayout> = fc.dictionary(
	fc.oneof(placeArb, fc.constantFrom('attic', 'roof')),
	fc.oneof(
		rewardArb.map((reward) => reward.id),
		fc.constantFrom('fr.reward.gone', TRICK?.id ?? 'fr.reward.trick')
	),
	{ maxKeys: 8 }
);

describe('the rules of the hideout', () => {
	it('reads the shipped rules', () => {
		const data: unknown = JSON.parse(readFileSync('content/common/hideout.json', 'utf8'));
		expect(parseHideoutRules(data)).toEqual(HIDEOUT_RULES);
	});

	it('has about ten places', () => {
		expect(rules.places.length).toBeGreaterThanOrEqual(8);
		expect(rules.places.length).toBeLessThanOrEqual(12);
	});

	it('gives every item and every trophy of the catalogue at least one place', () => {
		for (const reward of catalogue.rewards.filter((candidate) => candidate.kind !== 'skill')) {
			expect(placesOf(rules, reward), reward.artId).not.toHaveLength(0);
		}
	});

	it('names no drawing that the catalogue does not have, and no trick', () => {
		const objects = catalogue.rewards.filter((reward) => reward.kind !== 'skill');
		expect(Object.keys(rules.decorations).sort()).toEqual(objects.map((r) => r.artId).sort());
		if (TRICK) expect(isDecoration(rules, TRICK)).toBe(false);
	});

	it('gives every place at least one object', () => {
		for (const place of rules.places) {
			const fitting = decorations.filter((reward) => placesOf(rules, reward).includes(place));
			expect(fitting, place).not.toHaveLength(0);
		}
	});

	it.each([
		['a place twice', { places: ['shelf', 'shelf'], decorations: {} }, /places\[1\]/],
		['an unknown place', { places: ['shelf'], decorations: { crown: ['roof'] } }, /crown\[0\]/],
		['an object with no place', { places: ['shelf'], decorations: { crown: [] } }, /crown/],
		['no place at all', { places: [], decorations: {} }, /places/],
		['an unknown property', { places: ['shelf'], decorations: {}, coins: 1 }, /coins/]
	])('refuses %s', (_label, data, message) => {
		expect(() => parseHideoutRules({ schemaVersion: 1, ...data })).toThrow(message);
	});
});

describe('arrangeHideout', () => {
	it('shows an empty cabin for a new profile', () => {
		expect(arrangeHideout({}, rules, catalogue, everything).size).toBe(0);
	});

	it('leaves out an unknown reward, an unknown place and what is not owned', () => {
		const layout = {
			[CROWN_PLACE]: 'fr.reward.gone',
			roof: CROWN.id,
			[CROWN_OTHER_PLACE]: CROWN.id
		};
		expect([...arrangeHideout(layout, rules, catalogue, everything)]).toEqual([
			[CROWN_OTHER_PLACE, CROWN]
		]);
		expect(arrangeHideout(layout, rules, catalogue, new Set()).size).toBe(0);
	});

	it('leaves out a reward put where it does not fit, and a trick', () => {
		const layout = { [NOT_FOR_CROWN]: CROWN.id, [CROWN_PLACE]: TRICK?.id ?? '' };
		expect(arrangeHideout(layout, rules, catalogue, everything).size).toBe(0);
	});

	it('only shows owned rewards, each once, in places that fit them', () => {
		fc.assert(
			fc.property(layoutArb, ownedArb, (layout, owned) => {
				const arranged = arrangeHideout(layout, rules, catalogue, owned);
				const ids = [...arranged.values()].map((reward) => reward.id);
				expect(new Set(ids).size).toBe(ids.length);
				for (const [place, reward] of arranged) {
					expect(owned.has(reward.id)).toBe(true);
					expect(placesOf(rules, reward)).toContain(place);
				}
			})
		);
	});
});

describe('the objects of the cabin, with the rules of the catalogue', () => {
	const belongings = belongingRules(rules, catalogue, everything);
	const child = createProfile({ id: 'p-1', name: 'Nour', now: 1, platform: 'pc' });
	const hatPlace = placesOf(rules, HAT)[0] ?? '';

	it('sets an owned object down in a place that fits it, and moves it', () => {
		const set = setDownObject(child, CROWN.id, CROWN_PLACE, belongings);
		expect(set.hideout).toEqual({ [CROWN_PLACE]: CROWN.id });
		const moved = setDownObject(set, CROWN.id, CROWN_OTHER_PLACE, belongings);
		expect(moved.hideout).toEqual({ [CROWN_OTHER_PLACE]: CROWN.id });
	});

	it('does not set down an object not won yet, nor where it does not fit', () => {
		const onlyHat = belongingRules(rules, catalogue, new Set([HAT.id]));
		expect(setDownObject(child, CROWN.id, CROWN_PLACE, onlyHat)).toBe(child);
		expect(setDownObject(child, CROWN.id, NOT_FOR_CROWN, belongings)).toBe(child);
		expect(setDownObject(child, 'fr.reward.x', CROWN_PLACE, belongings)).toBe(child);
	});

	it('takes off the companion an item set down in the cabin, and the other way round', () => {
		const worn = wearObject(child, HAT.id, belongings);
		expect(worn.companion.wornItemIds).toEqual([HAT.id]);
		const setDown = setDownObject(worn, HAT.id, hatPlace, belongings);
		expect(setDown.companion.wornItemIds).toEqual([]);
		expect(setDown.hideout).toEqual({ [hatPlace]: HAT.id });
		const wornAgain = wearObject(setDown, HAT.id, belongings);
		expect(wornAgain.hideout).toEqual({});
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
		const both = withCompanion(withHideout(child, { [hatPlace]: HAT.id }), {
			...child.companion,
			wornItemIds: [HAT.id]
		});
		const read = readBelongings(both, belongings);
		expect(read.hideout).toEqual({ [hatPlace]: HAT.id });
		expect(read.companion.wornItemIds).toEqual([]);
	});
});

describe('storedObjects', () => {
	it('lists what the child owns and has not set down, worn items included, never a trick', () => {
		const owned = new Set([CROWN.id, HAT.id, MEDAL.id, TRICK?.id ?? '']);
		const arranged = arrangeHideout({ [CROWN_PLACE]: CROWN.id }, rules, catalogue, owned);
		const stored = storedObjects(arranged, rules, catalogue, owned).map((reward) => reward.id);
		expect(stored.sort()).toEqual([HAT.id, MEDAL.id].sort());
	});

	it('shows nothing to win', () => {
		expect(storedObjects(new Map(), rules, catalogue, new Set())).toEqual([]);
	});

	it('puts every object the child owns in one spot: the cabin or « Mes objets »', () => {
		fc.assert(
			fc.property(layoutArb, ownedArb, (layout, owned) => {
				const arranged = arrangeHideout(layout, rules, catalogue, owned);
				const stored = storedObjects(arranged, rules, catalogue, owned);
				const setDown = [...arranged.values()];
				for (const reward of decorations.filter((candidate) => owned.has(candidate.id))) {
					const count =
						stored.filter((one) => one.id === reward.id).length +
						setDown.filter((one) => one.id === reward.id).length;
					expect(count, reward.id).toBe(1);
				}
			})
		);
	});
});
