import type { ProgressionDefinition, ProgressState } from '$lib/engine/progression/types';
import type { RewardCatalogue, RewardDefinition } from '$lib/engine/rewards';
import { readHideout, type BelongingRules } from '$lib/state/belongings';
import type { HideoutState, PlacedObject } from '$lib/state/types';
import rulesData from '../../../content/common/hideout.json';
import { wearItem } from './companion';

/*
 * The hideout (ADR-057, proposal 18): a cabin the child decorates with what it won, room by room. A
 * room opens by what the child has already played, never by a day, a count nor a purchase, and
 * never closes again. An object is in one spot only: in a room, on the companion, or in « Mes
 * objets » (`$lib/state/belongings`). Nothing is bought, drawn by chance nor earned in it.
 */

export type HideoutMount = 'hang' | 'stand';

export type RoomOpening =
	| { readonly kind: 'always' }
	/** A lesson of the world was played to its end, whatever its result. */
	| { readonly kind: 'world-played'; readonly worldId: string }
	/** « Le grand voyage » is open. */
	| { readonly kind: 'journey' };

export interface HideoutSpot {
	readonly id: string;
	/** What the place is, for its name: several places of a room may share it. */
	readonly label: string;
	readonly mount: HideoutMount;
}

export interface HideoutRoom {
	readonly id: string;
	readonly opens: RoomOpening;
	/** The marked places, in the order the child goes through them. */
	readonly spots: readonly HideoutSpot[];
}

export interface HideoutRules {
	readonly rooms: readonly HideoutRoom[];
	/** How each drawing is set down, by `RewardDefinition.artId`. */
	readonly decorations: Readonly<Record<string, HideoutMount>>;
}

/** Kinds of reward that are objects one can set down: a trick is not. */
const DECORATION_KINDS: ReadonlySet<RewardDefinition['kind']> = new Set(['item', 'trophy']);

function fail(path: string, message: string): never {
	throw new Error(`${path}: ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function expectOnly(record: Record<string, unknown>, names: readonly string[], path: string) {
	for (const name of Object.keys(record)) {
		if (!names.includes(name)) fail(`${path}.${name}`, 'unknown property');
	}
}

function parseName(value: unknown, path: string): string {
	if (typeof value !== 'string' || value === '') fail(path, 'expected a name');
	return value;
}

function parseMount(value: unknown, path: string): HideoutMount {
	if (value !== 'hang' && value !== 'stand') fail(path, 'expected hang or stand');
	return value;
}

function parseListed<T extends { readonly id: string }>(
	data: unknown,
	path: string,
	parse: (record: Record<string, unknown>, path: string) => T
): readonly T[] {
	if (!Array.isArray(data) || data.length === 0) fail(path, 'expected a non-empty array');
	const ids = new Set<string>();
	return data.map((raw: unknown, index) => {
		const at = `${path}[${index}]`;
		if (!isRecord(raw)) fail(at, 'expected an object');
		const one = parse(raw, at);
		if (ids.has(one.id)) fail(`${at}.id`, `duplicate "${one.id}"`);
		ids.add(one.id);
		return one;
	});
}

function parseOpening(data: unknown, path: string): RoomOpening {
	if (!isRecord(data)) fail(path, 'expected an object');
	const kind = data['kind'];
	if (kind === 'world-played') {
		expectOnly(data, ['kind', 'worldId'], path);
		return { kind, worldId: parseName(data['worldId'], `${path}.worldId`) };
	}
	if (kind !== 'always' && kind !== 'journey') fail(`${path}.kind`, 'unknown way to open');
	expectOnly(data, ['kind'], path);
	return { kind };
}

/** Validates `content/common/hideout.json`. */
export function parseHideoutRules(data: unknown): HideoutRules {
	if (!isRecord(data)) fail('hideout', 'expected an object');
	expectOnly(data, ['schemaVersion', 'rooms', 'decorations'], 'hideout');
	if (data['schemaVersion'] !== 2) fail('hideout.schemaVersion', 'expected 2');
	const rooms = parseListed(data['rooms'], 'hideout.rooms', (room, path) => {
		expectOnly(room, ['id', 'opens', 'spots'], path);
		return {
			id: parseName(room['id'], `${path}.id`),
			opens: parseOpening(room['opens'], `${path}.opens`),
			spots: parseListed(room['spots'], `${path}.spots`, (spot, at) => {
				expectOnly(spot, ['id', 'label', 'mount'], at);
				return {
					id: parseName(spot['id'], `${at}.id`),
					label: parseName(spot['label'], `${at}.label`),
					mount: parseMount(spot['mount'], `${at}.mount`)
				};
			})
		};
	});
	if (rooms[0]?.opens.kind !== 'always') fail('hideout.rooms[0]', 'expected a room always open');
	const raw = data['decorations'];
	if (!isRecord(raw)) fail('hideout.decorations', 'expected an object');
	const decorations = Object.fromEntries(
		Object.entries(raw).map(([artId, mount]) => [
			artId,
			parseMount(mount, `hideout.decorations.${artId}`)
		])
	);
	return { rooms, decorations };
}

export const HIDEOUT_RULES: HideoutRules = parseHideoutRules(rulesData);

/** Whether a reward is an object of the cabin at all, owned or not. */
export function isDecoration(rules: HideoutRules, reward: RewardDefinition): boolean {
	return DECORATION_KINDS.has(reward.kind) && Object.hasOwn(rules.decorations, reward.artId);
}

/** The marked places of a room an object may take; none for what is not an object of the cabin. */
export function spotsFor(
	rules: HideoutRules,
	room: HideoutRoom,
	reward: RewardDefinition
): readonly HideoutSpot[] {
	if (!isDecoration(rules, reward)) return [];
	return room.spots.filter(({ mount }) => mount === rules.decorations[reward.artId]);
}

/** What a room needs to know of the child to be open. */
export interface RoomKeys {
	readonly progression: Pick<ProgressionDefinition, 'worlds'>;
	readonly progress: ProgressState;
	readonly journeyOpen: boolean;
}

/**
 * The rooms the child may go in. One that already holds an object stays open whatever the rules
 * say: nothing set down is ever out of reach.
 */
export function openRooms(
	rules: HideoutRules,
	{ progression, progress, journeyOpen }: RoomKeys,
	objects: readonly PlacedObject[]
): readonly HideoutRoom[] {
	return rules.rooms.filter(({ id, opens }) => {
		if (objects.some(({ roomId }) => roomId === id)) return true;
		switch (opens.kind) {
			case 'always':
				return true;
			case 'journey':
				return journeyOpen;
			case 'world-played':
				return (
					progression.worlds
						.find((world) => world.id === opens.worldId)
						?.lessons.some((lesson) => Object.hasOwn(progress.lessons, lesson.id)) ?? false
				);
		}
	});
}

/** Whether the companion can wear a reward: an item can, a trophy is only set down. */
export function isWearable(reward: RewardDefinition): boolean {
	return reward.kind === 'item';
}

/**
 * Where the objects the child owns may go, for `$lib/state/belongings`: anywhere in a room, or on a
 * marked place made for them; and what the companion wears together, as « Mon compagnon » decides
 * it (`wearItem`).
 */
export function belongingRules(
	rules: HideoutRules,
	catalogue: RewardCatalogue,
	owned: ReadonlySet<string>
): BelongingRules {
	const find = (id: string) => catalogue.rewards.find((reward) => reward.id === id);
	return {
		fits: (id, { roomId, at }) => {
			const reward = find(id);
			const room = rules.rooms.find((one) => one.id === roomId);
			if (!reward || !room || !owned.has(id) || !isDecoration(rules, reward)) return false;
			return !('spotId' in at) || spotsFor(rules, room, reward).some(({ id }) => id === at.spotId);
		},
		wear: (choice, id) => {
			const reward = find(id);
			return reward !== undefined && owned.has(id) && isWearable(reward)
				? wearItem(choice, catalogue, id)
				: null;
		}
	};
}

/** An object of a room with what the catalogue says of it. */
export interface ArrangedObject {
	readonly reward: RewardDefinition;
	readonly placed: PlacedObject;
}

/**
 * What the cabin shows, every room together: what the profile keeps, once what is unknown, not
 * owned, not allowed in its place or set down twice is left out. The profile itself is never
 * changed by reading it.
 */
export function arrangeHideout(
	hideout: HideoutState,
	rules: HideoutRules,
	catalogue: RewardCatalogue,
	owned: ReadonlySet<string>
): readonly ArrangedObject[] {
	return readHideout(hideout, belongingRules(rules, catalogue, owned)).flatMap((placed) => {
		const reward = catalogue.rewards.find(({ id }) => id === placed.objectId);
		return reward ? [{ reward, placed }] : [];
	});
}

/**
 * « Mes objets »: the objects of the cabin the child owns and has not set down in it, worn ones
 * included, in the order of the catalogue. Nothing to win is there.
 */
export function storedObjects(
	arranged: readonly ArrangedObject[],
	rules: HideoutRules,
	catalogue: RewardCatalogue,
	owned: ReadonlySet<string>
): readonly RewardDefinition[] {
	const setDown = new Set(arranged.map(({ reward }) => reward.id));
	return catalogue.rewards.filter(
		(reward) => owned.has(reward.id) && isDecoration(rules, reward) && !setDown.has(reward.id)
	);
}

/** The families « Mes objets » can be sorted by, in the order they are offered. */
export const OBJECT_FAMILIES = ['wear', 'medals', 'keys', 'souvenirs'] as const;
export type ObjectFamily = (typeof OBJECT_FAMILIES)[number];

export function familyOf({ kind, condition }: RewardDefinition): ObjectFamily {
	if (kind === 'item') return 'wear';
	if (condition.kind === 'chars-mastered') return 'keys';
	return condition.kind === 'stop-finished' ? 'souvenirs' : 'medals';
}
