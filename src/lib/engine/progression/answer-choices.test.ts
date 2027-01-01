import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildCharIndex, findUnproducible, parseLayout } from '../../keyboard/layout';
import { toGraphemes } from '../graphemes';
import { askableQuestions, withAnswerChoices } from './answer-choices';
import { parsePhraseBank, parseQuestionBank, parseTextBank, parseWordBank } from './banks';
import { freshChars, learnedChars, parseProgression } from './definition';
import { generateExercise } from './exercise';
import { withHiddenWords } from './hidden-words';
import { seededRng } from './test-support';
import type { AgeBand, AnswerChoiceRules, Exercise, ExerciseContext, GroupPrompt } from './types';

function readJson(path: string): unknown {
	return JSON.parse(readFileSync(`content/fr/${path}`, 'utf8'));
}

const PROGRESSION = parseProgression(readJson('progression/azerty-decouverte.json'));
const RULES = PROGRESSION.rules.answerChoices as AnswerChoiceRules;
const BANK = parseQuestionBank(readJson('questions/floup.json'));
const BANKS: ExerciseContext = {
	words: parseWordBank(readJson('words/base.json')),
	phrases: parsePhraseBank(readJson('phrases/base.json')),
	texts: parseTextBank(readJson('texts/base.json')),
	questions: BANK
};
const LESSONS = PROGRESSION.worlds.flatMap((world) => world.lessons.map(({ id }) => id));
/** Lessons of the worlds that offer Floup, from the first one whose letters write answers. */
const ASKING = PROGRESSION.worlds
	.filter((world) => world.gameIds.includes('dialogue'))
	.flatMap((world) => world.lessons.map(({ id }) => id))
	.filter(
		(id) =>
			id !== 'fr.lesson.reparer-message' &&
			LESSONS.indexOf(id) >= LESSONS.indexOf('fr.lesson.rugissement-r-u')
	);
const AGES: readonly AgeBand[] = ['8-9', '10-12'];
const LESSON = 'fr.lesson.girafe-g-h';

type Choice = Extract<GroupPrompt, { kind: 'choice' }>;

function choicesOf({ prompts }: Exercise): Choice[] {
	return (prompts ?? []).filter((prompt) => prompt?.kind === 'choice');
}

function ask(groups: readonly string[], context: ExerciseContext = {}, playCount = 0): Exercise {
	return withAnswerChoices(
		PROGRESSION,
		{ lessonId: LESSON, groups },
		seededRng(1),
		{ ...BANKS, ...context },
		playCount
	);
}

function count(groups: readonly string[], char: string): number {
	return groups.flatMap((group) => toGraphemes(group)).filter((item) => item === char).length;
}

const WORDS = ['os', 'menu', 'pomme', 'lit', 'tomate', 'robot'];

describe('the questions of Floup', () => {
	it('are thirty, each with three answers the last lessons can type, and its own reaction to each', () => {
		expect(BANK.questions).toHaveLength(30);
		expect(new Set(BANK.questions.map(({ question }) => question)).size).toBe(30);
		const learned = learnedChars(PROGRESSION, LESSONS.at(-1) as string);
		expect(askableQuestions(BANK, learned, 3)).toHaveLength(30);
		const reactions = BANK.questions.flatMap((entry) => entry.answers.map((a) => a.reaction));
		expect(new Set(reactions).size).toBe(90);
	});

	it('are never the questions whose answer is given', () => {
		const messages = JSON.parse(readFileSync('messages/fr.json', 'utf8')) as Record<string, string>;
		const given = Object.entries(messages)
			.filter(([key]) => key.startsWith('game_dialogue_question_'))
			.map(([, text]) => text);
		for (const { question } of BANK.questions) expect(given).not.toContain(question);
	});

	it.each(PROGRESSION.layoutIds)('have answers the keyboard %s can write', (layoutId) => {
		const layout = parseLayout(JSON.parse(readFileSync(`layouts/${layoutId}.json`, 'utf8')));
		const index = buildCharIndex(layout);
		for (const { answers } of BANK.questions) {
			for (const { text } of answers) {
				expect(findUnproducible(index, text)).toEqual([]);
			}
		}
	});

	it('are enough for two plays without the same one, wherever Floup is offered', () => {
		for (const lessonId of ASKING) {
			const learned = learnedChars(PROGRESSION, lessonId);
			for (const age of AGES) {
				expect(
					askableQuestions(BANK, learned, RULES.answers[age], age).length,
					`${lessonId}, ${age}`
				).toBeGreaterThanOrEqual(2 * RULES.maxPerPlay);
			}
		}
	});
});

describe('withAnswerChoices', () => {
	it('ships the numbers decided: 2 answers at 8-9, 3 at 10-12', () => {
		expect(RULES.answers).toEqual({ '8-9': 2, '10-12': 3 });
		expect(choicesOf(ask(WORDS, { ageBand: '8-9' })).every((p) => p.answers.length === 2)).toBe(
			true
		);
		expect(choicesOf(ask(WORDS, { ageBand: '10-12' })).every((p) => p.answers.length === 3)).toBe(
			true
		);
		expect(choicesOf(ask(WORDS))[0]?.answers).toHaveLength(2);
	});

	it('asks new questions at each play, in their order, then the same ones with other answers', () => {
		const learned = learnedChars(PROGRESSION, LESSON);
		const askable = askableQuestions(BANK, learned, 2).map(({ question }) => question);
		const plays = Math.ceil((askable.length * 2) / RULES.maxPerPlay);
		const seen = Array.from({ length: plays }, (_, play) => choicesOf(ask(WORDS, {}, play))).flat();
		expect(seen.slice(0, askable.length).map(({ question }) => question)).toEqual(askable);
		const again = seen[askable.length] as Choice;
		expect(again.question).toBe(askable[0]);
		expect(again.answers).not.toEqual(seen[0]?.answers);
	});

	it('keeps the last group and the only whole phrase, and adds the questions it lacks', () => {
		const groups = ['La girafe rit.', 'gh gh gh', 'os'];
		const exercise = ask(groups);
		expect(exercise.groups.filter((_, i) => exercise.prompts?.[i] === null)).toEqual(groups);
		expect(exercise.groups.at(-1)).toBe('os');
		expect(choicesOf(exercise)).toHaveLength(RULES.minPerPlay);
	});

	it('never makes more groups than the games can draw', () => {
		const full = Array.from({ length: 12 }, () => 'La girafe rit.').with(3, 'gh gh gh');
		expect(ask(full).groups).toHaveLength(12);
	});

	it('leaves the useful text that ends a lesson whole', () => {
		const lessonId = 'fr.lesson.liste-pique-nique';
		const text = ['Pour le pique-nique :\n', 'du pain\n', 'des pommes\n', 'une nappe'];
		for (let seed = 0; seed < 20; seed++) {
			const exercise = withAnswerChoices(
				PROGRESSION,
				{ lessonId, groups: ['os', 'menu', ...text] },
				seededRng(seed),
				BANKS
			);
			expect(exercise.groups.slice(-4)).toEqual(text);
			expect(choicesOf(exercise)).toHaveLength(2);
		}
	});

	it('asks nothing in an aided play, in a lesson of repairs nor without questions', () => {
		expect(choicesOf(ask(WORDS, { aid: { reviewedChars: 1 } }))).toEqual([]);
		expect(choicesOf(ask(WORDS, { questions: undefined }))).toEqual([]);
		const repairs: Exercise = { lessonId: LESSON, groups: WORDS, starts: WORDS.map(() => null) };
		expect(withAnswerChoices(PROGRESSION, repairs, seededRng(1), BANKS)).toBe(repairs);
	});

	it('keeps what the lesson works on, in any shipped lesson, and lets words hide beside it', () => {
		const asking = new Map<string, number>();
		fc.assert(
			fc.property(
				fc.constantFrom(...LESSONS),
				fc.constantFrom(...AGES),
				fc.nat(500),
				fc.nat(40),
				(lessonId, ageBand, seed, plays) => {
					const context = { ...BANKS, ageBand };
					const made = generateExercise(PROGRESSION, lessonId, seededRng(seed), context);
					const exercise = withAnswerChoices(PROGRESSION, made, seededRng(seed), context, plays);
					const choices = choicesOf(exercise);
					asking.set(lessonId, Math.max(asking.get(lessonId) ?? 0, choices.length));

					expect(exercise.groups.length).toBeLessThanOrEqual(
						Math.max(made.groups.length, PROGRESSION.rules.maxGroupCount ?? 0)
					);
					expect(exercise.groups.at(-1)).toBe(made.groups.at(-1));
					expect(choices.length).toBeLessThanOrEqual(RULES.maxPerPlay);
					expect(new Set(choices.map(({ question }) => question)).size).toBe(choices.length);
					const learned = new Set(learnedChars(PROGRESSION, lessonId));
					for (const { answers } of choices) {
						expect(answers).toHaveLength(RULES.answers[ageBand]);
						for (const { text } of answers) {
							expect(toGraphemes(text).every((char) => learned.has(char))).toBe(true);
						}
					}
					// Whatever the child answers, the new keys are typed as often as the lesson asks.
					const given = exercise.groups.filter((_, i) => exercise.prompts?.[i]?.kind !== 'choice');
					for (const char of freshChars(PROGRESSION, lessonId)) {
						expect(count(given, char)).toBeGreaterThanOrEqual(
							Math.min(count(made.groups, char), PROGRESSION.rules.newCharMinCount)
						);
					}
					const hidden = withHiddenWords(PROGRESSION, exercise, seededRng(seed), context);
					expect(choicesOf(hidden)).toEqual(choices);
				}
			),
			{ numRuns: 600 }
		);
		for (const lessonId of ASKING)
			expect(asking.get(lessonId), lessonId).toBeGreaterThanOrEqual(RULES.minPerPlay);
	});
});
