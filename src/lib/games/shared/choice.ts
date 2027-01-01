import type { SessionChoice } from '../../engine/types';
import type { CharIndex, KeyCode } from '../../keyboard/types';
import type { GameView } from './game-view';
import { targetKeyPress } from './target';

/** The sentence a screen reader hears when the child has an answer to pick, given by the caller. */
export interface ChoiceWords {
	readonly question: (question: string, answers: string) => string;
	/** Joins the answers: « a, b ou c ». */
	readonly or: Pick<Intl.ListFormat, 'format'>;
}

/** The question of the current group and the answers to pick from; empty for any other group. */
export function choiceAnnouncement(view: GameView, words: ChoiceWords): string {
	const prompt = view.prompts[view.groupIndex];
	if (prompt?.kind !== 'choice') return '';
	return words.question(prompt.question, words.or.format(prompt.answers.map(({ text }) => text)));
}

/** The key of the first letter of each answer, those the child finds from memory left out. */
export function startKeys(
	{ options }: SessionChoice,
	charIndex: CharIndex,
	faded: readonly KeyCode[]
): KeyCode[] {
	const codes = options.flatMap(([first]) => targetKeyPress(charIndex, first)?.code ?? []);
	return codes.filter((code) => !faded.includes(code));
}
