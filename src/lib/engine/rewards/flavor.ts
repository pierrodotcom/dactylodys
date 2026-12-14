/**
 * What makes the rewards of a lesson its own (2026-12-14): the rank of the lesson in its
 * progression turns the cycle of the scenes and the decors, the theme of its world sends a guest
 * of that world into the games. Read in the progression, never stored, never at random.
 */
export interface LessonFlavor {
	/** Rank of the lesson among all the lessons of its progression, from 0. */
	readonly rank: number;
	/** Theme of the world of the lesson (`WorldDefinition.themeId`). */
	readonly themeId: string;
}

/** The part of a progression the flavours are read in. */
export interface FlavorSource {
	readonly worlds: readonly {
		readonly themeId: string;
		readonly lessons: readonly { readonly id: string }[];
	}[];
}

/** The flavour of each lesson of the progressions, by lesson identifier; the first one wins. */
export function lessonFlavors(sources: readonly FlavorSource[]): ReadonlyMap<string, LessonFlavor> {
	const flavors = new Map<string, LessonFlavor>();
	for (const source of sources) {
		let rank = 0;
		for (const world of source.worlds) {
			for (const lesson of world.lessons) {
				if (!flavors.has(lesson.id)) flavors.set(lesson.id, { rank, themeId: world.themeId });
				rank += 1;
			}
		}
	}
	return flavors;
}

/**
 * The group of a play on which the guest of the world comes by: once a play, never on the first
 * group (it shows where the lesson starts in the cycle), on a place that moves with the lesson.
 */
export function guestGroup(rank: number, groupCount: number): number {
	if (!Number.isSafeInteger(groupCount) || groupCount < 2) return 0;
	const turn = Number.isSafeInteger(rank) && rank > 0 ? rank : 0;
	return 1 + (turn % (groupCount - 1));
}
