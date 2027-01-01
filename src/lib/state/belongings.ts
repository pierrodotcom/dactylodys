import type { CompanionChoice } from '../engine/rewards/types';
import { withCompanion, withHideout } from './profile';
import type {
	HideoutAmbience,
	HideoutState,
	PlacedAt,
	PlacedObject,
	PlacedSize,
	Profile
} from './types';

/*
 * Where each object the child won is: worn by the companion, set down in a room of the hideout, or
 * in « Mes objets »; never in two of them. What fits where, and what the companion wears together,
 * are the rules of the hideout and of « Mon compagnon », given by the caller: this module only
 * keeps every object in one spot. What the rules do not know (an object of a later version, one
 * not won) is not shown, and is kept as it is.
 */

export type Placement = Pick<PlacedObject, 'roomId' | 'at'>;

export interface BelongingRules {
	/** Whether the object may be set down there: known, won, in a known room, on a place for it. */
	readonly fits: (objectId: string, placement: Placement) => boolean;
	/**
	 * The companion's choice once it wears the object, what it wore in the same slot taken off
	 * (`wearItem` of « Mon compagnon »); `null` when it cannot wear it (a trophy, an object not won).
	 */
	readonly wear: (choice: CompanionChoice, objectId: string) => CompanionChoice | null;
}

/** What says where the objects are: the hideout, and what the companion wears. */
export type Belongings = Pick<Profile, 'hideout' | 'companion'>;

/** One thing the child does with an object. */
export type ObjectMove =
	/** Sets it down, from wherever it was; it keeps its size and the way it looks. */
	| {
			readonly kind: 'set-down';
			readonly objectId: string;
			readonly roomId: string;
			readonly at: PlacedAt;
	  }
	/** Turns or resizes an object of the hideout, where it is. */
	| {
			readonly kind: 'adjust';
			readonly objectId: string;
			readonly flipped: boolean;
			readonly size: PlacedSize;
	  }
	/** The companion wears it: it leaves the hideout. */
	| { readonly kind: 'wear'; readonly objectId: string }
	/** Back to « Mes objets »: out of the hideout, off the companion. */
	| { readonly kind: 'put-away'; readonly objectId: string };

export type HideoutChange =
	| ObjectMove
	/** Every object of a room goes back to « Mes objets ». */
	| { readonly kind: 'clear-room'; readonly roomId: string }
	| { readonly kind: 'ambience'; readonly ambience: HideoutAmbience | null }
	/** The child takes its last change back: everything where it was before it. */
	| {
			readonly kind: 'restore';
			readonly objects: readonly PlacedObject[];
			readonly wornItemIds: readonly string[];
	  };

export type ObjectSpot =
	| { readonly kind: 'placed'; readonly placed: PlacedObject }
	| { readonly kind: 'worn' }
	| { readonly kind: 'stored' };

/**
 * The objects set down as the screens show them, from the back to the front: what does not fit its
 * place, an object set down twice and a second one on the same marked place are left out (the
 * first one stays).
 */
export function readHideout(
	hideout: HideoutState,
	rules: Pick<BelongingRules, 'fits'>
): readonly PlacedObject[] {
	const used = new Set<string>();
	const taken = new Set<string>();
	return hideout.objects.filter((placed) => {
		if (used.has(placed.objectId) || !rules.fits(placed.objectId, placed)) return false;
		if ('spotId' in placed.at) {
			const spot = JSON.stringify([placed.roomId, placed.at.spotId]);
			if (taken.has(spot)) return false;
			taken.add(spot);
		}
		used.add(placed.objectId);
		return true;
	});
}

/**
 * Where the objects are, as the screens show them. An object both set down and worn (a profile
 * kept before the two were tied) stays in the hideout: the companion does not wear it.
 */
export function readBelongings(profile: Belongings, rules: BelongingRules): Belongings {
	const objects = readHideout(profile.hideout, rules);
	const setDown = new Set(objects.map(({ objectId }) => objectId));
	const { companion } = profile;
	const worn = companion.wornItemIds.filter((id) => !setDown.has(id));
	return {
		hideout: { ...profile.hideout, objects },
		companion:
			worn.length === companion.wornItemIds.length ? companion : { ...companion, wornItemIds: worn }
	};
}

/** Where one object is. */
export function spotOf(belongings: Belongings, objectId: string): ObjectSpot {
	const placed = belongings.hideout.objects.find((one) => one.objectId === objectId);
	if (placed) return { kind: 'placed', placed };
	return belongings.companion.wornItemIds.includes(objectId)
		? { kind: 'worn' }
		: { kind: 'stored' };
}

function without(objects: readonly PlacedObject[], objectId: string): readonly PlacedObject[] {
	return objects.filter((one) => one.objectId !== objectId);
}

function takenOff(choice: CompanionChoice, objectId: string): CompanionChoice {
	return { ...choice, wornItemIds: choice.wornItemIds.filter((id) => id !== objectId) };
}

function withObjects(
	profile: Profile,
	objects: readonly PlacedObject[],
	companion: CompanionChoice
): Profile {
	return withCompanion(withHideout(profile, { ...profile.hideout, objects }), companion);
}

/**
 * Sets an object down, or moves it: it leaves where it was and the companion, and is drawn over
 * the others. The same profile when it does not fit there, or when another object holds the place:
 * nothing the child set down is ever pushed away.
 */
export function setDownObject(
	profile: Profile,
	objectId: string,
	{ roomId, at }: Placement,
	rules: BelongingRules
): Profile {
	if (!rules.fits(objectId, { roomId, at })) return profile;
	const { hideout, companion } = readBelongings(profile, rules);
	const holds = (one: PlacedObject) =>
		one.objectId !== objectId &&
		one.roomId === roomId &&
		'spotId' in at &&
		'spotId' in one.at &&
		one.at.spotId === at.spotId;
	if (hideout.objects.some(holds)) return profile;
	const before = hideout.objects.find((one) => one.objectId === objectId);
	const placed: PlacedObject = {
		objectId,
		roomId,
		at,
		flipped: before?.flipped ?? false,
		size: before?.size ?? 'normal'
	};
	// What the screens do not show stays kept, but never under the place just taken.
	const kept = without(profile.hideout.objects, objectId).filter((one) => !holds(one));
	return withObjects(profile, [...kept, placed], takenOff(companion, objectId));
}

/** Turns or resizes an object of the hideout; the same profile when it is not in it. */
export function adjustObject(
	profile: Profile,
	objectId: string,
	look: Pick<PlacedObject, 'flipped' | 'size'>,
	rules: BelongingRules
): Profile {
	const shown = readHideout(profile.hideout, rules).find((one) => one.objectId === objectId);
	if (!shown) return profile;
	const objects = profile.hideout.objects.map((one) =>
		one === shown ? { ...one, flipped: look.flipped, size: look.size } : one
	);
	return withHideout(profile, { ...profile.hideout, objects });
}

/**
 * The companion wears the object: it leaves the hideout, and what the companion wore in the same
 * slot goes back to « Mes objets ». The same profile when it cannot wear it.
 */
export function wearObject(profile: Profile, objectId: string, rules: BelongingRules): Profile {
	const worn = rules.wear(readBelongings(profile, rules).companion, objectId);
	if (worn === null) return profile;
	return withObjects(profile, without(profile.hideout.objects, objectId), worn);
}

/** Back to « Mes objets »: the object leaves the hideout and the companion; it stays won. */
export function putAwayObject(profile: Profile, objectId: string, rules: BelongingRules): Profile {
	const { companion } = readBelongings(profile, rules);
	return withObjects(
		profile,
		without(profile.hideout.objects, objectId),
		takenOff(companion, objectId)
	);
}

/** Every object of a room back to « Mes objets »; the other rooms and the companion do not change. */
export function clearRoom(profile: Profile, roomId: string, rules: BelongingRules): Profile {
	const { hideout, companion } = readBelongings(profile, rules);
	const gone = new Set(
		hideout.objects.filter((one) => one.roomId === roomId).map(({ objectId }) => objectId)
	);
	if (gone.size === 0) return profile;
	const kept = profile.hideout.objects.filter(({ objectId }) => !gone.has(objectId));
	return withObjects(profile, kept, companion);
}

/** Objects and clothes as they were before a change; the name and the colours do not change. */
function restore(
	profile: Profile,
	objects: readonly PlacedObject[],
	wornItemIds: readonly string[]
): Profile {
	return withObjects(profile, objects, { ...profile.companion, wornItemIds });
}

export function moveObject(
	profile: Profile,
	change: HideoutChange,
	rules: BelongingRules
): Profile {
	switch (change.kind) {
		case 'set-down':
			return setDownObject(profile, change.objectId, change, rules);
		case 'adjust':
			return adjustObject(profile, change.objectId, change, rules);
		case 'wear':
			return wearObject(profile, change.objectId, rules);
		case 'put-away':
			return putAwayObject(profile, change.objectId, rules);
		case 'clear-room':
			return clearRoom(profile, change.roomId, rules);
		case 'ambience':
			return withHideout(profile, { ...profile.hideout, ambience: change.ambience });
		case 'restore':
			return restore(profile, change.objects, change.wornItemIds);
	}
}
