/** Where the two marks of « Ma main / mon clavier » go, and which words come with them. */
export interface PaceGauge {
	/** Whole words a minute, as they are written. */
	readonly hand: number;
	readonly keyboard: number;
	/** Shares of the track, in [0, 1]. */
	readonly handAt: number;
	readonly keyboardAt: number;
	readonly caughtUp: boolean;
}

/** Room left at the end of the track, so that the mark further on is never at its very end. */
const ROOM = 1.15;

/** What is said follows the numbers shown: two equal numbers are never « not yet ». */
export function paceGauge(handWords: number, keyboardWords: number): PaceGauge {
	const hand = Math.max(1, Math.round(handWords));
	const keyboard = Math.max(0, Math.round(keyboardWords));
	const end = Math.max(hand, keyboard) * ROOM;
	return {
		hand,
		keyboard,
		handAt: hand / end,
		keyboardAt: keyboard / end,
		caughtUp: keyboard >= hand
	};
}
