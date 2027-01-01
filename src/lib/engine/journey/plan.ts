import { toGraphemes } from '../graphemes';
import { askableQuestions } from '../progression/answer-choices';
import { fitsAgeBand, textGroups } from '../progression/banks';
import { median, medianPace } from '../progression/pace';
import { recentCharLatency, recentErrorRate } from '../progression/progress';
import type {
	AgeBand,
	AnswerEntry,
	Exercise,
	GroupPrompt,
	ProgressionDefinition,
	ProgressState
} from '../progression/types';
import { lengthOf, seenIdsOf } from './definition';
import { isVisitOver, visitOf } from './state';
import type {
	AnswersPart,
	CopyPart,
	JourneyDefinition,
	JourneyState,
	JourneyText,
	PartKind,
	RecallPart,
	StopDefinition,
	WritingPart,
	WritingPrompt
} from './types';

/** Who reads the fewest answers: the age group of a child who gave none. */
const YOUNGEST: AgeBand = '8-9';
const HIDE: GroupPrompt = { kind: 'hide' };

/** What the plan needs to know of the child. */
export interface JourneyChild {
	readonly progress: ProgressState;
	/** Every character this child learned and this keyboard types. */
	readonly chars: ReadonlySet<string>;
	readonly ageBand?: AgeBand;
	/** Paces of the latest plays, oldest first (correct characters per minute). */
	readonly paces: readonly number[];
}

function canType(text: string, chars: ReadonlySet<string>): boolean {
	return toGraphemes(text).every((char) => chars.has(char));
}

/**
 * The stop the journey proposes, never the one just finished when there is another: the one under way;
 * else the first never visited; else the one that still holds something new, and only then the one
 * left longest ago. The child may always take another one. Nothing is drawn at random.
 */
export function proposedStop({ stops }: JourneyDefinition, state: JourneyState): StopDefinition {
	const rank = (stop: StopDefinition) =>
		state.visits.findIndex((visit) => visit.stopId === stop.id);
	const underWay = stops
		.filter((stop) => {
			const visit = visitOf(state, stop.id);
			return visit !== undefined && visit.done.length > 0 && !isVisitOver(visit);
		})
		.sort((a, b) => rank(b) - rank(a))[0];
	if (underWay) return underWay;
	const fresh = stops.find((stop) => (visitOf(state, stop.id)?.timesFinished ?? 0) === 0);
	if (fresh) return fresh;
	const lastId = state.visits.at(-1)?.stopId;
	const others = stops.filter((stop) => stop.id !== lastId).sort((a, b) => rank(a) - rank(b));
	const holdsNew = (stop: StopDefinition) =>
		seenIdsOf(stop).some((id) => !state.seenIds.includes(id));
	return (others.find(holdsNew) ?? others[0] ?? stops[0]) as StopDefinition;
}

/** The first entry never met, else the one met longest ago; `undefined` when none suits the child. */
function nextEntry<T extends { readonly id: string; readonly ages?: readonly AgeBand[] }>(
	entries: readonly T[],
	state: JourneyState,
	child: JourneyChild,
	suits: (entry: T) => boolean
): T | undefined {
	return entries
		.filter((entry) => fitsAgeBand(entry, child.ageBand) && suits(entry))
		.sort((a, b) => state.seenIds.indexOf(a.id) - state.seenIds.indexOf(b.id))[0];
}

/**
 * The game of a part: the first of its games that neither the stop before nor another part of this
 * visit used; else one this visit did not use.
 */
export function gameOfPart(
	part: CopyPart | RecallPart | AnswersPart,
	stopId: string,
	state: JourneyState
): string {
	const here = visitOf(state, stopId);
	const used = isVisitOver(here) ? [] : (here?.gameIds ?? []);
	const before =
		state.visits.findLast((visit) => visit.stopId !== stopId && visit.gameIds.length > 0)
			?.gameIds ?? [];
	const unused = part.gameIds.filter((id) => !used.includes(id));
	return (unused.find((id) => !before.includes(id)) ?? unused[0] ?? part.gameIds[0]) as string;
}

/** The longest whole beginning of the text that the child copies in the time aimed at; at least the first. */
export function linesFor(
	{ lines, ends }: { readonly lines: readonly string[]; readonly ends: readonly number[] },
	targetLength: number
): readonly string[] {
	const end = ends.findLast((count) => lengthOf(lines.slice(0, count)) <= targetLength) ?? ends[0];
	return lines.slice(0, end);
}

/**
 * How much a word works on the keys this child finds hard, for its length: its recent mistakes, and
 * the time it takes over its own usual time. Compared with nobody else.
 */
export function effortOf(word: string, progress: ProgressState, usualMs: number): number {
	const graphemes = toGraphemes(word);
	const total = graphemes.reduce((sum, char) => {
		const { latencyMs } = recentCharLatency(progress, char);
		const slower = latencyMs === null || usualMs <= 0 ? 0 : Math.max(0, latencyMs / usualMs - 1);
		return sum + recentErrorRate(progress, char) + slower;
	}, 0);
	return total / Math.max(1, graphemes.length);
}

/** The `count` words with the most effort, in the order they are written; the first ones without any. */
function hardestFirst(words: readonly string[], count: number, progress: ProgressState): string[] {
	const usualMs = median(
		Object.keys(progress.chars).flatMap((char) => recentCharLatency(progress, char).latencyMs ?? [])
	);
	const picked = new Set(
		words
			.map((word) => ({ word, effort: effortOf(word, progress, usualMs) }))
			.sort((a, b) => b.effort - a.effort)
			.slice(0, count)
			.map(({ word }) => word)
	);
	return words.filter((word) => picked.has(word));
}

/** A part ready to be played in a game. */
export interface PlayedPart {
	readonly kind: PartKind;
	readonly seenId: string;
	readonly gameId: string;
	readonly exercise: Exercise;
	/** Lines of the text asked, for a text to copy. */
	readonly lineCount?: number;
}

/** A part ready to be done: in a game, or written by the child outside any game. */
export type PartPlan =
	| PlayedPart
	| {
			readonly kind: 'write';
			readonly seenId: string;
			readonly gameId: null;
			readonly part: WritingPart;
			readonly prompt: WritingPrompt;
	  };

/** The copy of this text, as long as the pace of the child allows. */
function planCopy(
	journey: JourneyDefinition,
	{ rules }: ProgressionDefinition,
	stop: StopDefinition,
	text: JourneyText,
	state: JourneyState,
	child: JourneyChild
): PlayedPart {
	const target = (medianPace(rules, child.paces) ?? 0) * journey.rules.copyMinutes;
	const lines = linesFor(text, target);
	return {
		kind: 'copy',
		seenId: text.id,
		gameId: gameOfPart(stop.parts.copy, stop.id, state),
		exercise: {
			lessonId: `${stop.id}.copy`,
			groups: textGroups({ lines }, rules.textGroupLength)
		},
		lineCount: lines.length
	};
}

/**
 * A text of the notebook the child asks to copy once more, whatever it has still to discover; `null`
 * for a text the journey no longer holds, or that this keyboard no longer types.
 */
export function planCopyAgain(
	journey: JourneyDefinition,
	progression: ProgressionDefinition,
	textId: string,
	state: JourneyState,
	child: JourneyChild
): { readonly stop: StopDefinition; readonly plan: PlayedPart } | null {
	for (const stop of journey.stops) {
		const text = stop.parts.copy.texts.find(({ id }) => id === textId);
		if (text === undefined) continue;
		return canType(text.lines.join('\n'), child.chars)
			? { stop, plan: planCopy(journey, progression, stop, text, state, child) }
			: null;
	}
	return null;
}

/**
 * What a part of a stop asks this child now; the same state always gives the same part. `null` when
 * nothing of it can be typed by this child on this keyboard (the content is checked against it).
 */
export function planPart(
	journey: JourneyDefinition,
	progression: ProgressionDefinition,
	stop: StopDefinition,
	kind: PartKind,
	state: JourneyState,
	child: JourneyChild
): PartPlan | null {
	const { rules } = progression;
	const exerciseId = `${stop.id}.${kind}`;
	const inGame = (
		part: CopyPart | RecallPart | AnswersPart,
		seenId: string,
		groups: readonly string[],
		prompts?: readonly GroupPrompt[]
	): PartPlan => ({
		kind,
		seenId,
		gameId: gameOfPart(part, stop.id, state),
		exercise: { lessonId: exerciseId, groups, ...(prompts === undefined ? {} : { prompts }) }
	});

	if (kind === 'copy') {
		const part = stop.parts.copy;
		const text = nextEntry(part.texts, state, child, ({ lines }) =>
			canType(lines.join('\n'), child.chars)
		);
		if (text === undefined) return null;
		return planCopy(journey, progression, stop, text, state, child);
	}

	if (kind === 'recall') {
		const part = stop.parts.recall;
		const typable = (texts: readonly string[]) =>
			texts.filter((text) => canType(text, child.chars));
		const series = nextEntry(
			part.series,
			state,
			child,
			({ words, groups }) =>
				typable(words).length >= journey.rules.recallWords &&
				typable(groups).length >= journey.rules.recallGroups
		);
		if (series === undefined) return null;
		const { recallWords, recallGroups } = journey.rules;
		const groups = [
			...hardestFirst(typable(series.words), recallWords, child.progress),
			...hardestFirst(typable(series.groups), recallGroups, child.progress)
		];
		return inGame(
			part,
			series.id,
			groups,
			groups.map(() => HIDE)
		);
	}

	const part = stop.parts.write;
	if (part.form !== 'answers') {
		const prompt = nextEntry(part.prompts, state, child, () => true);
		return prompt ? { kind: 'write', seenId: prompt.id, gameId: null, part, prompt } : null;
	}
	const count = rules.answerChoices?.answers[child.ageBand ?? YOUNGEST] ?? 2;
	const asked = (questions: (typeof part.sets)[number]['questions']) =>
		askableQuestions({ questions }, child.chars, count, child.ageBand);
	const set = nextEntry(part.sets, state, child, ({ questions }) => asked(questions).length > 0);
	if (set === undefined) return null;
	// Another answer is left out at each question: the third one is not always the one missing.
	const prompts = asked(set.questions).map(({ question, answers }, rank): GroupPrompt => {
		const offered = Array.from(
			{ length: count },
			(_, i) => answers[(rank + i) % answers.length] as AnswerEntry
		);
		return { kind: 'choice', question, answers: offered };
	});
	return inGame(
		part,
		set.id,
		prompts.map((prompt) => (prompt.kind === 'choice' ? (prompt.answers[0]?.text ?? '') : '')),
		prompts
	);
}
