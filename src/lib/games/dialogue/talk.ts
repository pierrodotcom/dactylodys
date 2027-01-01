import type { AnswerEntry } from '../../engine/progression/types';
import { repairToErase } from '../shared/announce';
import { isRewarded, pickCyclic, type GameView } from '../shared/game-view';

/** How Floup looks: asking while the answer is typed, then one of its three reactions. */
export type HostFace = 'asking' | 'delighted' | 'puzzled' | 'laughing';
export type ReactionFace = Exclude<HostFace, 'asking'>;

/** What Floup says once the companion has answered, and the face that goes with it. */
export interface Reaction {
	readonly line: () => string;
	readonly face: ReactionFace;
}

/**
 * The question of the current group: one after the other from the first play of the child, so that
 * a replayed game goes on with new questions (ADR-059). Never chosen by chance.
 */
export function questionOf<T>(questions: readonly T[], view: GameView): T | undefined {
	return pickCyclic(questions, view.rewardIndex);
}

/** The question of a group whose answer the child picks; `null` for a group to copy. */
export function pickedQuestion(view: GameView, groupIndex = view.groupIndex): string | null {
	const prompt = view.prompts[groupIndex];
	return prompt?.kind === 'choice' ? prompt.question : null;
}

/** The answer the child picked in the current group; `null` before, and for a group to copy. */
export function pickedAnswer(view: GameView): AnswerEntry | null {
	const prompt = view.prompts[view.groupIndex];
	const chosen = view.choice?.chosen ?? null;
	return prompt?.kind === 'choice' && chosen !== null ? (prompt.answers[chosen] ?? null) : null;
}

/** One answer kept in the album at the end, with the question it answers. */
export interface AlbumEntry {
	readonly index: number;
	readonly question: string;
	readonly answer: string;
}

/** The album of the play: every answer under its question, in order, on two facing pages. */
export function albumPages(questions: readonly (() => string)[], view: GameView): AlbumEntry[][] {
	const entries = view.groups.map((answer, index) => ({
		index,
		question:
			pickedQuestion(view, index) ?? pickCyclic(questions, view.playOffset + index)?.() ?? '',
		answer
	}));
	const middle = Math.ceil(entries.length / 2);
	return [entries.slice(0, middle), entries.slice(middle)].filter((page) => page.length > 0);
}

/** The reaction to the answer the child picked; else, one after the other, like the questions. */
export function reactionOf(reactions: readonly Reaction[], view: GameView): Reaction | undefined {
	const answer = pickedAnswer(view);
	if (answer !== null) return { line: () => answer.reaction, face: answer.mood };
	return pickCyclic(reactions, view.rewardIndex);
}

/** Floup asks while the group is typed, and reacts once it is done. */
export function hostFace(reactions: readonly Reaction[], view: GameView): HostFace {
	if (!isRewarded(view)) return 'asking';
	return reactionOf(reactions, view)?.face ?? 'delighted';
}

/** The sentences a screen reader hears when Floup asks, given by the caller. */
export interface QuestionWords {
	/** The question, then the answer to type. */
	readonly question: (question: string, text: string) => string;
	/** The same for an answer that arrives begun (lesson of repairs): the wrong character to erase first. */
	readonly repair: (question: string, text: string, char: string) => string;
	/** How a single character is said, e.g. a space as a word. */
	readonly spoken: (grapheme: string) => string;
}

/**
 * What a screen reader hears when Floup asks: the question and the answer to type, said once, the
 * moment they appear, with what to erase first when the answer arrives begun with a mistake.
 */
export function questionAnnouncement(
	view: GameView,
	question: string,
	words: QuestionWords
): string {
	// A question with answers to pick from is said by the shell, with all of them.
	if (view.phase !== 'typing' || !view.untouched || view.choice !== null) return '';
	const text = view.group.length === 1 ? words.spoken(view.group[0] ?? '') : view.group.join('');
	const toErase = repairToErase(view, words.spoken);
	return toErase === null ? words.question(question, text) : words.repair(question, text, toErase);
}

/**
 * What the companion has said so far: the good keys of the group, never a wrong one, and the whole
 * group once it is typed.
 */
export function answerSoFar(view: GameView): string {
	const shown = isRewarded(view) ? view.group.length : view.position;
	return view.group.slice(0, shown).join('');
}
