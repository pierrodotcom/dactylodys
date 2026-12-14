import type { SceneChoice } from '$lib/engine/rewards/scenes';
import { createGame, reduce, type GameState } from '$lib/games/shared/game-state';
import { viewOf, type GameView } from '$lib/games/shared/game-view';

/** The groups of a play drawn on the sheet: a few, so that the pictures are half built. */
export const SHEET_GROUPS = ['fj', 'dk', 'sl', 'fj', 'dk'] as const;

/** The group whose reward the sheet shows: in the middle of the play. */
export const SHEET_GROUP = 2;

function typed(state: GameState, text: string): GameState {
	return [...text].reduce(
		(current, char, index) =>
			reduce(current, {
				type: 'keystroke',
				keystroke: {
					kind: 'char',
					char,
					code: `Key${char.toUpperCase()}`,
					timestamp: (index + 1) * 100,
					composed: false
				}
			}).state,
		state
	);
}

/**
 * What a game draws once group `SHEET_GROUP` is typed, showing `choice`: the scene or the
 * common entrance asked, whatever the cycle would give there. Never at random.
 */
export function sheetView(choice: SceneChoice): GameView {
	let state = createGame([...SHEET_GROUPS], 'retry');
	for (let group = 0; group <= SHEET_GROUP; group += 1) {
		state = typed(state, SHEET_GROUPS[group] ?? '');
		if (group < SHEET_GROUP) state = reduce(state, { type: 'advance' }).state;
	}
	return { ...viewOf(state, false), scene: choice };
}
