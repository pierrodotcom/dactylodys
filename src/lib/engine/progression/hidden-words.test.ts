import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { toGraphemes } from '../graphemes';
import { parsePhraseBank, parseTextBank, parseWordBank } from './banks';
import { learnedChars, parseProgression } from './definition';
import { generateExercise } from './exercise';
import { withHiddenWords } from './hidden-words';
import { seededRng } from './test-support';
import type { Exercise, ExerciseContext, HiddenWordRules, ProgressState } from './types';

function readJson(path: string): unknown {
	return JSON.parse(readFileSync(`content/fr/${path}`, 'utf8'));
}

const PROGRESSION = parseProgression(readJson('progression/azerty-decouverte.json'));
const RULES = PROGRESSION.rules.hiddenWords as HiddenWordRules;
const BANKS: ExerciseContext = {
	words: parseWordBank(readJson('words/base.json')),
	phrases: parsePhraseBank(readJson('phrases/base.json')),
	texts: parseTextBank(readJson('texts/base.json')),
	ageBand: '8-9'
};
const LESSON = 'fr.lesson.girafe-g-h';
const FIRST_WORLD_LESSON = 'fr.lesson.rugissement-r-u';
const LETTERS = [...'abcdefghijklmnopqrstuvwxyzéèàùç'];

/** A child who played the lesson `plays` times and types every letter right, but the `weak` ones. */
function progressWith(lessonId: string, plays: number, weak: readonly string[] = []) {
	const progress: ProgressState = {
		lessons: { [lessonId]: { attempts: plays, stars: 3, bestAccuracy: 100, lastPlayedAt: 1 } },
		chars: Object.fromEntries(
			LETTERS.map((char) => {
				const sample = { attempts: 20, errors: weak.includes(char) ? 10 : 0, latencyMs: 400 };
				return [char, { attempts: 20, errors: sample.errors, recent: [sample] }];
			})
		)
	};
	return progress;
}

function hide(
	groups: readonly string[],
	context: ExerciseContext = {},
	lessonId = LESSON,
	seed = 1
): Exercise {
	return withHiddenWords(PROGRESSION, { lessonId, groups }, seededRng(seed), {
		...BANKS,
		progress: progressWith(lessonId, 1),
		...context
	});
}

function hiddenOf(exercise: Exercise): string[] {
	return exercise.groups.filter((_, index) => exercise.prompts?.[index]?.kind === 'hide');
}

describe('withHiddenWords', () => {
	it('ships the numbers decided: 3 to 6 letters, 3 words at most, never the first world or play', () => {
		expect(RULES).toMatchObject({
			fromWorld: 2,
			minPlays: 1,
			minLength: 3,
			maxLength: 6,
			maxPerPlay: 3
		});
	});

	it('hides a short word the child knows, and nothing else', () => {
		const exercise = hide(['fdj', 'girafe', 'os', 'La girafe rit.']);
		expect(exercise.groups).toEqual(['fdj', 'girafe', 'os', 'La girafe rit.']);
		expect(exercise.prompts).toEqual([null, { kind: 'hide' }, null, null]);
	});

	it('parts words side by side, so that a hidden word is alone', () => {
		const exercise = hide(['os girafe']);
		expect(exercise.groups).toEqual(['os', 'girafe']);
		expect(hiddenOf(exercise)).toEqual(['girafe']);
	});

	it('never makes more groups than the games can draw', () => {
		const full = Array.from({ length: 12 }, () => 'os girafe');
		expect(hide(full).groups).toEqual(full);
	});

	it.each([
		['the first play of a lesson', LESSON, { progress: progressWith(LESSON, 0) }],
		['the first world', FIRST_WORLD_LESSON, { progress: progressWith(FIRST_WORLD_LESSON, 3) }],
		['an aided play', LESSON, { aid: { reviewedChars: 1 } }],
		['a letter often missed lately', LESSON, { progress: progressWith(LESSON, 1, ['g']) }],
		['a child without results', LESSON, { progress: undefined }]
	])('hides nothing for %s', (_name, lessonId, context) => {
		const groups = ['girafe'];
		expect(hide(groups, context as ExerciseContext, lessonId)).toEqual({ lessonId, groups });
	});

	it('leaves the lesson of repairs as it is', () => {
		const exercise: Exercise = { lessonId: LESSON, groups: ['girafe'], starts: [null] };
		const context = { ...BANKS, progress: progressWith(LESSON, 1) };
		expect(withHiddenWords(PROGRESSION, exercise, seededRng(1), context)).toBe(exercise);
	});

	it('hides at most three different short words of any shipped lesson, all its text kept', () => {
		const lessons = PROGRESSION.worlds.flatMap((world) => world.lessons.map(({ id }) => id));
		let plays = 0;
		fc.assert(
			fc.property(fc.constantFrom(...lessons), fc.nat(500), (lessonId, seed) => {
				const context = { ...BANKS, progress: progressWith(lessonId, 1) };
				const made = generateExercise(PROGRESSION, lessonId, seededRng(seed), context);
				const exercise = withHiddenWords(PROGRESSION, made, seededRng(seed), context);
				expect(withHiddenWords(PROGRESSION, made, seededRng(seed), context)).toEqual(exercise);
				expect(exercise.groups.join(' ')).toBe(made.groups.join(' '));
				expect(exercise.groups.length).toBeLessThanOrEqual(
					Math.max(made.groups.length, PROGRESSION.rules.maxGroupCount ?? 0)
				);
				const hidden = hiddenOf(exercise);
				plays += hidden.length > 0 ? 1 : 0;
				expect(hidden.length).toBeLessThanOrEqual(RULES.maxPerPlay);
				expect(new Set(hidden).size).toBe(hidden.length);
				const learned = new Set(learnedChars(PROGRESSION, lessonId));
				for (const word of hidden) {
					const graphemes = toGraphemes(word);
					expect(graphemes.length).toBeGreaterThanOrEqual(RULES.minLength);
					expect(graphemes.length).toBeLessThanOrEqual(RULES.maxLength);
					expect(graphemes.every((char) => learned.has(char))).toBe(true);
				}
			}),
			{ numRuns: 200 }
		);
		expect(plays).toBeGreaterThan(0);
	});
});
