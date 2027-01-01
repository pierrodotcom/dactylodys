import { keptCopiesOf } from './notebook';
import type { JourneyCopy, JourneyState, PartKind, StopVisit } from './types';

/** The three parts of every stop, in the order they are shown; the child takes them in any order. */
export const PART_KINDS: readonly PartKind[] = ['copy', 'recall', 'write'];

export function emptyJourney(): JourneyState {
	return { visits: [], seenIds: [], copies: [] };
}

export function visitOf(state: JourneyState, stopId: string): StopVisit | undefined {
	return state.visits.find((visit) => visit.stopId === stopId);
}

export function isPartDone(state: JourneyState, stopId: string, kind: PartKind): boolean {
	return visitOf(state, stopId)?.done.includes(kind) ?? false;
}

/** The last visit of the stop went to its end, and no other one was started since. */
export function isVisitOver(visit: StopVisit | undefined): boolean {
	return visit !== undefined && PART_KINDS.every((kind) => visit.done.includes(kind));
}

/** A part just finished. */
export interface FinishedPart {
	readonly stopId: string;
	readonly kind: PartKind;
	/** The text, the series or the prompt met in it. */
	readonly seenId: string;
	/** The game it was played in; `null` for what is written outside a game. */
	readonly gameId: string | null;
	/** For a copied text. */
	readonly copy?: Omit<JourneyCopy, 'textId'>;
}

/**
 * The journey once a part is done. Doing again a part of the visit under way changes nothing but what
 * was seen. `keptCopies`: `JourneyRules.keptCopies`.
 */
export function withPartDone(
	state: JourneyState,
	{ stopId, kind, seenId, gameId, copy }: FinishedPart,
	keptCopies: number
): JourneyState {
	const before = visitOf(state, stopId) ?? { stopId, done: [], gameIds: [], timesFinished: 0 };
	const wasOver = isVisitOver(before);
	const done = PART_KINDS.filter((one) => one === kind || before.done.includes(one));
	const gameIds =
		gameId === null || before.gameIds.includes(gameId)
			? before.gameIds
			: [...before.gameIds, gameId];
	const visit: StopVisit = { stopId, done, gameIds, timesFinished: before.timesFinished };
	const finishes = !wasOver && isVisitOver(visit);
	return {
		visits: [
			...state.visits.filter((one) => one.stopId !== stopId),
			finishes ? { ...visit, timesFinished: visit.timesFinished + 1 } : visit
		],
		seenIds: [...state.seenIds.filter((id) => id !== seenId), seenId],
		copies:
			copy === undefined
				? state.copies
				: keptCopiesOf([...state.copies, { textId: seenId, ...copy }], keptCopies)
	};
}

/** The child asks to come back to a stop it finished: its parts wait again, nothing else changes. */
export function withReturn(state: JourneyState, stopId: string): JourneyState {
	if (!isVisitOver(visitOf(state, stopId))) return state;
	return {
		...state,
		visits: state.visits.map((visit) =>
			visit.stopId === stopId ? { ...visit, done: [], gameIds: [] } : visit
		)
	};
}
