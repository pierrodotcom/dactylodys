import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { NormalizedKeystroke } from '../../keyboard/types';
import { createGame, reduce, type GameState } from '../shared/game-state';
import { viewOf, type GameView } from '../shared/game-view';
import {
	albumPages,
	answerSoFar,
	hostFace,
	questionAnnouncement,
	questionOf,
	reactionOf,
	type QuestionWords,
	type Reaction
} from './talk';

const QUESTIONS = ['q1', 'q2', 'q3'];
const REACTIONS: readonly Reaction[] = [
	{ line: () => 'ha', face: 'laughing' },
	{ line: () => 'oh', face: 'delighted' }
];

function type(state: GameState, text: string): GameState {
	return [...text].reduce((current, value, index) => {
		const keystroke: NormalizedKeystroke = {
			kind: 'char',
			char: value,
			code: `Key${value.toUpperCase()}`,
			timestamp: (index + 1) * 100,
			composed: false
		};
		return reduce(current, { type: 'keystroke', keystroke }).state;
	}, state);
}

function viewAfter(text: string, playCount = 0, groups = ['fj', 'dk', 'sl fj']): GameView {
	return viewOf(type(createGame(groups, 'retry'), text), false, [], playCount);
}

describe('albumPages', () => {
	it('keeps every answer under the question it answered, on two pages', () => {
		const view = { ...viewOf(createGame(['la', 'lu', 'li'], 'retry'), false), playOffset: 4 };
		const questions = ['q1', 'q2', 'q3', 'q4', 'q5'].map((text) => () => text);
		expect(albumPages(questions, view)).toEqual([
			[
				{ index: 0, question: 'q5', answer: 'la' },
				{ index: 1, question: 'q1', answer: 'lu' }
			],
			[{ index: 2, question: 'q2', answer: 'li' }]
		]);
	});

	it('has one page for a single answer', () => {
		expect(albumPages([() => 'q1'], viewOf(createGame(['la'], 'retry'), false))).toHaveLength(1);
	});
});

describe('an answer the child picks', () => {
	const answers = [
		{ text: 'ski', reaction: 'Brr', mood: 'puzzled' },
		{ text: 'jus', reaction: 'Miam', mood: 'laughing' }
	] as const;
	const asked = (text: string) =>
		viewOf(
			type(
				createGame(['ski', 'dk'], 'retry', {
					prompts: [{ kind: 'choice', question: 'Quoi ?', answers }, null]
				}),
				text
			),
			false
		);

	it('has the reaction and the face of that answer', () => {
		expect(reactionOf(REACTIONS, asked('jus'))?.line()).toBe('Miam');
		expect(hostFace(REACTIONS, asked('jus'))).toBe('laughing');
		expect(hostFace(REACTIONS, asked('ski'))).toBe('puzzled');
		expect(hostFace(REACTIONS, asked('j'))).toBe('asking');
	});

	it('is kept in the album under its own question', () => {
		expect(albumPages([() => 'q1', () => 'q2'], asked('jus')).flat()).toEqual([
			{ index: 0, question: 'Quoi ?', answer: 'jus' },
			{ index: 1, question: 'q2', answer: 'dk' }
		]);
	});
});

describe('questionOf and reactionOf', () => {
	it('ask the questions in order, one per group, and start over when they are used up', () => {
		let state = createGame(['a', 'b', 'c', 'd'], 'retry');
		const asked: (string | undefined)[] = [];
		for (const group of ['a', 'b', 'c', 'd']) {
			asked.push(questionOf(QUESTIONS, viewOf(state, false)));
			state = reduce(type(state, group), { type: 'advance' }).state;
		}

		expect(asked).toEqual(['q1', 'q2', 'q3', 'q1']);
	});

	it('go on with the next questions when the game is played again', () => {
		const firstPlay = viewAfter('', 0);
		const secondPlay = viewAfter('', 1);

		expect(questionOf(QUESTIONS, firstPlay)).toBe('q1');
		// Three groups were played the first time: the second play starts with the fourth question.
		expect(questionOf(QUESTIONS, secondPlay)).toBe('q1');
		expect(questionOf(['a', 'b', 'c', 'd', 'e'], secondPlay)).toBe('d');
	});

	it('give the reaction of the same rank as the question', () => {
		fc.assert(
			fc.property(fc.nat(20), fc.nat(2), (plays, done) => {
				const groups = ['fj', 'dk', 'sl'];
				let state = createGame(groups, 'retry');
				for (const group of groups.slice(0, done)) {
					state = reduce(type(state, group), { type: 'advance' }).state;
				}
				const view = viewOf(state, false, [], plays);
				expect(reactionOf(REACTIONS, view)).toBe(REACTIONS[view.rewardIndex % REACTIONS.length]);
			})
		);
	});
});

describe('hostFace', () => {
	it('asks while the answer is typed, even after a wrong key', () => {
		expect(hostFace(REACTIONS, viewAfter(''))).toBe('asking');
		expect(hostFace(REACTIONS, viewAfter('f'))).toBe('asking');
		expect(hostFace(REACTIONS, viewAfter('fx'))).toBe('asking');
	});

	it('takes the face of its reaction once the group is typed', () => {
		expect(hostFace(REACTIONS, viewAfter('fj'))).toBe('laughing');
		expect(hostFace(REACTIONS, viewAfter('fj', 1))).toBe('delighted');
	});

	it('is pleased when there is no reaction to give', () => {
		expect(hostFace([], viewAfter('fj'))).toBe('delighted');
	});
});

describe('answerSoFar', () => {
	it('is empty before the first good key', () => {
		expect(answerSoFar(viewAfter(''))).toBe('');
	});

	it('says the good keys only, never a wrong one', () => {
		expect(answerSoFar(viewAfter('f'))).toBe('f');
		expect(answerSoFar(viewAfter('fx'))).toBe('f');
	});

	it('says the right beginning of a group that arrives begun, never its mistakes', () => {
		const begun = createGame(['sl fj'], 'retry', { starts: [{ typed: 3, pending: ['d', 'k'] }] });
		expect(answerSoFar(viewOf(begun, false))).toBe('sl ');
		expect(answerSoFar(viewOf(type(begun, 'f'), false))).toBe('sl ');
	});

	it('says the whole group once it is typed, spaces included', () => {
		expect(answerSoFar(viewAfter('fj'))).toBe('fj');
		expect(answerSoFar(viewAfter('sl fj', 0, ['sl fj']))).toBe('sl fj');
	});
});

describe('questionAnnouncement', () => {
	const WORDS: QuestionWords = {
		question: (question, text) => `${question} type ${text}`,
		repair: (question, text, char) => `${question} type ${text}, erase ${char}`,
		spoken: (grapheme) => (grapheme === ' ' ? 'space' : grapheme)
	};

	it('says the question and the answer to type, the moment the question appears', () => {
		expect(questionAnnouncement(viewAfter(''), 'q1', WORDS)).toBe('q1 type fj');
		expect(questionAnnouncement(viewAfter('', 0, [' ']), 'q1', WORDS)).toBe('q1 type space');
	});

	it('also says what to erase when the answer arrives begun with a mistake', () => {
		const begun = createGame(['sl fj'], 'retry', { starts: [{ typed: 3, pending: ['d', ' '] }] });
		expect(questionAnnouncement(viewOf(begun, false), 'q1', WORDS)).toBe(
			'q1 type sl fj, erase space'
		);
	});

	it('says the question once: nothing after the first key, nor during the reward', () => {
		expect(questionAnnouncement(viewAfter('f'), 'q1', WORDS)).toBe('');
		expect(questionAnnouncement(viewAfter('fx'), 'q1', WORDS)).toBe('');
		expect(questionAnnouncement(viewAfter('fj'), 'q1', WORDS)).toBe('');
	});
});
