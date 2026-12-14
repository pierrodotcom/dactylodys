import type { CompanionChoice } from '../engine/rewards/types';
import { withCompanion, withHideout } from './profile';
import type { Profile } from './types';

/*
 * Where each object the child won is: worn by the companion, set down in one place of the hideout
 * (ADR-071), or in « Mes objets »; never in two of them. What fits where, and what the companion
 * wears together, are the rules of the hideout and of « Mon compagnon », given by the caller: this
 * module only keeps every object in one spot.
 */

export interface BelongingRules {
	/** The places of the hideout, in order: an object set down twice stays in the first. */
	readonly places: readonly string[];
	/** Whether the object may be set down in the place: known, won, and allowed there. */
	readonly fits: (objectId: string, place: string) => boolean;
	/**
	 * The companion's choice once it wears the object, what it wore in the same slot taken off
	 * (`wearItem` of « Mon compagnon »); `null` when it cannot wear it (a trophy, an object not won).
	 */
	readonly wear: (choice: CompanionChoice, objectId: string) => CompanionChoice | null;
}

/** What says where the objects are: the hideout, place by place, and what the companion wears. */
export type Belongings = Pick<Profile, 'hideout' | 'companion'>;

/** One thing the child does with an object. */
export type ObjectMove =
	/** Sets it down in a place, from wherever it was; what the place held goes to « Mes objets ». */
	| { readonly kind: 'set-down'; readonly objectId: string; readonly place: string }
	/** The companion wears it: it leaves the hideout. */
	| { readonly kind: 'wear'; readonly objectId: string }
	/** Back to « Mes objets »: out of the hideout, off the companion. */
	| { readonly kind: 'put-away'; readonly objectId: string };

export type ObjectSpot =
	| { readonly kind: 'place'; readonly place: string }
	| { readonly kind: 'worn' }
	| { readonly kind: 'stored' };

/**
 * The hideout as it is shown: what the profile keeps, once what does not fit its place (unknown,
 * not won, not allowed there) and an object set down twice are left out. The profile is not
 * changed by reading it.
 */
export function readHideout(
	hideout: Readonly<Record<string, string>>,
	rules: BelongingRules
): Readonly<Record<string, string>> {
	const shown: Record<string, string> = {};
	const used = new Set<string>();
	for (const place of rules.places) {
		const id = Object.hasOwn(hideout, place) ? hideout[place] : undefined;
		if (id === undefined || used.has(id) || !rules.fits(id, place)) continue;
		shown[place] = id;
		used.add(id);
	}
	return shown;
}

/**
 * Where the objects are, as the screens show them. An object both set down and worn (a profile
 * kept before the two were tied) stays in the hideout: the companion does not wear it.
 */
export function readBelongings(profile: Belongings, rules: BelongingRules): Belongings {
	const hideout = readHideout(profile.hideout, rules);
	const setDown = new Set(Object.values(hideout));
	const { companion } = profile;
	const worn = companion.wornItemIds.filter((id) => !setDown.has(id));
	return {
		hideout,
		companion:
			worn.length === companion.wornItemIds.length ? companion : { ...companion, wornItemIds: worn }
	};
}

/** Where one object is. */
export function spotOf(belongings: Belongings, objectId: string): ObjectSpot {
	for (const [place, id] of Object.entries(belongings.hideout)) {
		if (id === objectId) return { kind: 'place', place };
	}
	return belongings.companion.wornItemIds.includes(objectId)
		? { kind: 'worn' }
		: { kind: 'stored' };
}

function without(
	hideout: Readonly<Record<string, string>>,
	objectId: string
): Record<string, string> {
	return Object.fromEntries(Object.entries(hideout).filter(([, id]) => id !== objectId));
}

function takenOff(choice: CompanionChoice, objectId: string): CompanionChoice {
	return { ...choice, wornItemIds: choice.wornItemIds.filter((id) => id !== objectId) };
}

function withBelongings(profile: Profile, belongings: Belongings): Profile {
	return withCompanion(withHideout(profile, belongings.hideout), belongings.companion);
}

/**
 * Sets an object down in a place (or moves it there): it leaves the place it was in and the
 * companion; what the place held goes back to « Mes objets ». The same profile when the object
 * does not fit that place.
 */
export function setDownObject(
	profile: Profile,
	objectId: string,
	place: string,
	rules: BelongingRules
): Profile {
	if (!rules.places.includes(place) || !rules.fits(objectId, place)) return profile;
	const { hideout, companion } = readBelongings(profile, rules);
	const others = without(hideout, objectId);
	delete others[place];
	const next = Object.fromEntries(
		rules.places.flatMap((where) => {
			const id = where === place ? objectId : others[where];
			return id === undefined ? [] : [[where, id]];
		})
	);
	return withBelongings(profile, { hideout: next, companion: takenOff(companion, objectId) });
}

/**
 * The companion wears the object: it leaves the hideout, and what the companion wore in the same
 * slot goes back to « Mes objets ». The same profile when it cannot wear it.
 */
export function wearObject(profile: Profile, objectId: string, rules: BelongingRules): Profile {
	const { hideout, companion } = readBelongings(profile, rules);
	const worn = rules.wear(companion, objectId);
	if (worn === null) return profile;
	return withBelongings(profile, { hideout: without(hideout, objectId), companion: worn });
}

/** Back to « Mes objets »: the object leaves the hideout and the companion; it stays won. */
export function putAwayObject(profile: Profile, objectId: string, rules: BelongingRules): Profile {
	const { hideout, companion } = readBelongings(profile, rules);
	return withBelongings(profile, {
		hideout: without(hideout, objectId),
		companion: takenOff(companion, objectId)
	});
}

export function moveObject(profile: Profile, move: ObjectMove, rules: BelongingRules): Profile {
	switch (move.kind) {
		case 'set-down':
			return setDownObject(profile, move.objectId, move.place, rules);
		case 'wear':
			return wearObject(profile, move.objectId, rules);
		case 'put-away':
			return putAwayObject(profile, move.objectId, rules);
	}
}
