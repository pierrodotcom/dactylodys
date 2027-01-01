import { sceneGroups, type RewardRhythm } from '../../engine/rewards/rhythm';
import { guestGroup, type LessonFlavor } from '../../engine/rewards/flavor';
import {
	CALM_VARIANTS,
	COMMON_VARIANTS,
	lessonShift,
	sceneForGroup,
	type SceneChoice
} from '../../engine/rewards/scenes';
import type { GroupPrompt } from '../../engine/progression/types';
import type { SessionChoice } from '../../engine/types';
import type { KeyCode } from '../../keyboard/types';
import { completedCount, type GameMood, type GamePhase, type GameState } from './game-state';

/** What a game skin gets to draw: the common state of every mini-game, nothing else. */
export interface GameView {
	/** The text of each group: an answer once picked, the first of its answers before. */
	readonly groups: readonly string[];
	/** How each group is asked (`Exercise.prompts`); empty: all are copied. */
	readonly prompts: readonly (GroupPrompt | null)[];
	/** The answers the child picks from in the current group, and the one picked; `null`: a given text. */
	readonly choice: SessionChoice | null;
	/** Index of the current group; the last one once the game is over. */
	readonly groupIndex: number;
	/** Graphemes of the current group. */
	readonly group: readonly string[];
	/** Good keys typed in the current group. */
	readonly position: number;
	/** Groups whose reward has been earned. */
	readonly completed: number;
	readonly total: number;
	readonly phase: GamePhase;
	readonly mood: GameMood;
	/** Index in the group of the character that was mistyped, `null` when there is none. */
	readonly errorIndex: number | null;
	/**
	 * Wrong characters written after the good ones, waiting to be erased with Backspace, in the order
	 * they were typed (`backspace` policy only; always empty with `retry`).
	 */
	readonly pending: readonly string[];
	/**
	 * No key has been pressed in the current group yet: it has just appeared, empty or, in a lesson
	 * of repairs, already begun with mistakes to erase.
	 */
	readonly untouched: boolean;
	readonly wrongCode: KeyCode | null;
	/** Draw the new state only: no movement. */
	readonly reducedMotion: boolean;
	/**
	 * Rank of the current group among all the groups of this game the child has played: it goes on
	 * from one play to the next, so that a replayed game does not show the same things again.
	 */
	readonly rewardIndex: number;
	/** Rank of the first group of this play: what the progress rows add to their own indexes. */
	readonly playOffset: number;
	/** What the reward of the current group shows: a surprise scene, or a common entrance. */
	readonly scene: SceneChoice;
	/**
	 * The last reward, shown now or just before the group being typed, is a short one: a common
	 * entrance, quickly over (`RewardRhythm`). Always `false` without a rhythm.
	 */
	readonly shortReward: boolean;
	/**
	 * The theme of the world whose guest comes by with the reward of the current group, once a
	 * play (`guestGroup`); `null` on the other groups, in calm motion and outside a lesson.
	 */
	readonly guest: string | null;
}

/**
 * With calm motion, no scene and no guest: one of the first four common entrances, which then
 * fade in without moving. `playCount` is the number of plays of this game the child has finished;
 * `flavor` places the lesson in its progression: each lesson starts elsewhere in the cycle.
 * With a `rhythm`, the scenes unlocked come one after the other on its groups only, from one play
 * to the next, the guest with one of them; the other groups have a common entrance.
 */
export function viewOf(
	state: GameState,
	reducedMotion: boolean,
	scenes: readonly string[] = [],
	playCount = 0,
	flavor?: LessonFlavor,
	rhythm?: RewardRhythm
): GameView {
	const plays = Number.isSafeInteger(playCount) && playCount > 0 ? playCount : 0;
	const unlocked = reducedMotion ? [] : scenes;
	const commons = reducedMotion ? CALM_VARIANTS : COMMON_VARIANTS;
	const groupCount = state.groups.length;
	const shift = lessonShift(flavor?.rank ?? 0, unlocked.length + commons, groupCount);
	const playOffset = shift + plays * groupCount;
	const rewardIndex = playOffset + state.groupIndex;
	const withScene = rhythm === undefined ? null : sceneGroups(groupCount, rhythm);
	const guestOn =
		withScene === null
			? guestGroup(flavor?.rank ?? 0, groupCount)
			: withScene[(flavor?.rank ?? 0) % withScene.length];
	const guest = flavor && !reducedMotion && state.groupIndex === guestOn ? flavor.themeId : null;
	const completed = completedCount(state);
	const sceneChoice = (): SceneChoice => {
		if (withScene === null) return sceneForGroup(unlocked, rewardIndex, commons);
		const turn = withScene.indexOf(state.groupIndex);
		const shift = lessonShift(flavor?.rank ?? 0, unlocked.length, withScene.length);
		const id = turn < 0 ? undefined : pickCyclic(unlocked, shift + plays * withScene.length + turn);
		return id === undefined ? sceneForGroup([], rewardIndex, commons) : { kind: 'scene', id };
	};
	return {
		groups: state.groups,
		prompts: state.prompts,
		choice: state.session.choice ?? null,
		groupIndex: state.groupIndex,
		group: state.session.target,
		position: state.session.position,
		completed,
		total: state.groups.length,
		phase: state.phase,
		mood: state.mood,
		errorIndex: state.errorIndex,
		pending: state.session.pending,
		untouched: state.session.records.length === 0,
		wrongCode: state.wrongCode,
		reducedMotion,
		rewardIndex,
		playOffset,
		scene: sceneChoice(),
		shortReward: withScene !== null && completed > 0 && !withScene.includes(completed - 1),
		guest
	};
}

/** The group being typed has been typed to the end: its reward is on screen. */
export function isRewarded(view: GameView): boolean {
	return view.phase !== 'typing';
}

/** Every group is typed and its reward is over: the game shows its final picture. */
export function isOver(view: GameView): boolean {
	return view.phase === 'finale' || view.phase === 'complete';
}

/** Item `index` of a list that starts over when it is used up, in order and without any chance. */
export function pickCyclic<T>(list: readonly T[], index: number): T | undefined {
	if (list.length === 0) return undefined;
	return list[((index % list.length) + list.length) % list.length];
}
