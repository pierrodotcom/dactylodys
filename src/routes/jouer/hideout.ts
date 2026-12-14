import type { RewardCatalogue, RewardDefinition } from '$lib/engine/rewards';
import { readHideout, type BelongingRules } from '$lib/state/belongings';
import rulesData from '../../../content/common/hideout.json';
import { wearItem } from './companion';

/*
 * The hideout (ADR-057, proposal 18): a cabin the child decorates with what it won. A fixed list
 * of places, each holding one reward at most; each reward that can be set down (an item or a
 * trophy) names the places it fits. An object is in one spot only: in a place, on the companion,
 * or in « Mes objets » (`$lib/state/belongings`). Nothing is bought, drawn by chance nor earned in
 * it.
 */

/** What the profile keeps: the reward identifier set down in each place, by place identifier. */
export type HideoutLayout = Readonly<Record<string, string>>;

export interface HideoutRules {
	/** Every place of the cabin, in the order the child goes through them. */
	readonly places: readonly string[];
	/** The places each drawing fits, by `RewardDefinition.artId`, in order of preference. */
	readonly decorations: Readonly<Record<string, readonly string[]>>;
}

/** Kinds of reward that are objects one can set down: a trick is not. */
const DECORATION_KINDS: ReadonlySet<RewardDefinition['kind']> = new Set(['item', 'trophy']);

function fail(path: string, message: string): never {
	throw new Error(`${path}: ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function uniqueNames(data: unknown, path: string): string[] {
	if (!Array.isArray(data) || data.length === 0) fail(path, 'expected a non-empty array');
	const names: string[] = [];
	data.forEach((raw: unknown, index) => {
		if (typeof raw !== 'string' || raw === '') fail(`${path}[${index}]`, 'expected a name');
		if (names.includes(raw)) fail(`${path}[${index}]`, `duplicate "${raw}"`);
		names.push(raw);
	});
	return names;
}

/** Validates `content/common/hideout.json`. */
export function parseHideoutRules(data: unknown): HideoutRules {
	if (!isRecord(data)) fail('hideout', 'expected an object');
	for (const name of Object.keys(data)) {
		if (!['schemaVersion', 'places', 'decorations'].includes(name)) {
			fail(`hideout.${name}`, 'unknown property');
		}
	}
	if (data['schemaVersion'] !== 1) fail('hideout.schemaVersion', 'expected 1');
	const places = uniqueNames(data['places'], 'hideout.places');
	const raw = data['decorations'];
	if (!isRecord(raw)) fail('hideout.decorations', 'expected an object');
	const decorations: Record<string, readonly string[]> = {};
	for (const [artId, value] of Object.entries(raw)) {
		const path = `hideout.decorations.${artId}`;
		const fits = uniqueNames(value, path);
		fits.forEach((place, index) => {
			if (!places.includes(place)) fail(`${path}[${index}]`, `unknown place "${place}"`);
		});
		decorations[artId] = fits;
	}
	return { places, decorations };
}

export const HIDEOUT_RULES: HideoutRules = parseHideoutRules(rulesData);

/** Whether a reward is an object of the cabin at all, owned or not. */
export function isDecoration(rules: HideoutRules, reward: RewardDefinition): boolean {
	return DECORATION_KINDS.has(reward.kind) && Object.hasOwn(rules.decorations, reward.artId);
}

/** The places a reward fits; none for what is not an object of the cabin. */
export function placesOf(rules: HideoutRules, reward: RewardDefinition): readonly string[] {
	return isDecoration(rules, reward) ? (rules.decorations[reward.artId] ?? []) : [];
}

/** Whether the companion can wear a reward: an item can, a trophy is only set down. */
export function isWearable(reward: RewardDefinition): boolean {
	return reward.kind === 'item';
}

/**
 * Where the objects the child owns may go, for `$lib/state/belongings`: the places of the hideout
 * that fit each one, and what the companion wears together, as « Mon compagnon » decides it
 * (`wearItem`).
 */
export function belongingRules(
	rules: HideoutRules,
	catalogue: RewardCatalogue,
	owned: ReadonlySet<string>
): BelongingRules {
	const find = (id: string) => catalogue.rewards.find((reward) => reward.id === id);
	return {
		places: rules.places,
		fits: (id, place) => {
			const reward = find(id);
			return reward !== undefined && owned.has(id) && placesOf(rules, reward).includes(place);
		},
		wear: (choice, id) => {
			const reward = find(id);
			return reward !== undefined && owned.has(id) && isWearable(reward)
				? wearItem(choice, catalogue, id)
				: null;
		}
	};
}

/**
 * What the cabin shows, by place: what the profile keeps, once what is unknown, not owned, not
 * allowed in its place or set down twice is left out (the first place in the order of the rules
 * keeps it). The profile itself is never changed by reading it.
 */
export function arrangeHideout(
	layout: HideoutLayout,
	rules: HideoutRules,
	catalogue: RewardCatalogue,
	owned: ReadonlySet<string>
): ReadonlyMap<string, RewardDefinition> {
	const shown = readHideout(layout, belongingRules(rules, catalogue, owned));
	const arranged = new Map<string, RewardDefinition>();
	for (const [place, id] of Object.entries(shown)) {
		const reward = catalogue.rewards.find((candidate) => candidate.id === id);
		if (reward) arranged.set(place, reward);
	}
	return arranged;
}

/**
 * « Mes objets »: the objects of the cabin the child owns and has not set down in it, worn ones
 * included, in the order of the catalogue. Nothing to win is there.
 */
export function storedObjects(
	arranged: ReadonlyMap<string, RewardDefinition>,
	rules: HideoutRules,
	catalogue: RewardCatalogue,
	owned: ReadonlySet<string>
): readonly RewardDefinition[] {
	const setDown = new Set([...arranged.values()].map((reward) => reward.id));
	return catalogue.rewards.filter(
		(reward) => owned.has(reward.id) && isDecoration(rules, reward) && !setDown.has(reward.id)
	);
}
