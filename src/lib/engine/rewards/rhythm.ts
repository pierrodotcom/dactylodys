/**
 * How often a group is worth a whole scene once the child is used to the rewards (audit D-11): the
 * other groups get a short one. The rhythm is always the same, so that the child knows when the
 * next scene comes: never at random. Without a rhythm, every group has its whole reward.
 */
export interface RewardRhythm {
	/** Scenes of a play, evenly spread, the last one with the last group. */
	readonly scenes: number;
}

/**
 * The groups of a play that end with a whole scene, in order: with three scenes, the ones at the
 * third, at two thirds and at the end. A play of fewer groups than scenes has one for each.
 */
export function sceneGroups(groupCount: number, rhythm: RewardRhythm): readonly number[] {
	const ends = Array.from(
		{ length: rhythm.scenes },
		(_, index) => Math.ceil(((index + 1) * groupCount) / rhythm.scenes) - 1
	);
	return [...new Set(ends)].filter((group) => group >= 0);
}
