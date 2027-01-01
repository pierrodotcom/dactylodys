import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { toGraphemes } from '../graphemes';
import {
	lessonTexts,
	parsePhraseBank,
	parseTextBank,
	parseWordBank,
	storyPhrases,
	textGroups,
	typableTexts,
	usableWordCuts
} from './banks';
import { findLesson, learnedChars, parseProgression } from './definition';
import { generateExercise } from './exercise';
import { parseResultRules } from './result-rules';
import { earlyPhraseFactor } from './word-practice';
import { aidedContext } from './support';
import { seededRng } from './test-support';
import type {
	ExerciseContext,
	LessonDefinition,
	ProgressionDefinition,
	ProgressState
} from './types';

/** Thousands of plays are drawn here: on a busy machine they take longer than the default 20 s. */
vi.setConfig({ testTimeout: 90_000 });

/*
 * What the audit of December 2026 asks of the shipped lessons and banks (« Des parties plus
 * justes »): measured on many plays, since one play alone says nothing of variety.
 */

function readJson(path: string): unknown {
	return JSON.parse(readFileSync(`content/fr/${path}`, 'utf8'));
}

const PROGRESSION = parseProgression(readJson('progression/azerty-decouverte.json'));
const WORDS = parseWordBank(readJson('words/base.json'));
const PHRASES = parsePhraseBank(readJson('phrases/base.json'));
const TEXTS = parseTextBank(readJson('texts/base.json'));
const BANKS: ExerciseContext = { words: WORDS, phrases: PHRASES, texts: TEXTS };
const YOUNGER: ExerciseContext = { ...BANKS, ageBand: '8-9', maxLevel: 2 };

function progressWith(
	lessonId: string,
	plays: number,
	rates: Readonly<Record<string, number>>
): ProgressState {
	return {
		lessons: { [lessonId]: { attempts: plays, stars: 0, bestAccuracy: 0, lastPlayedAt: plays } },
		chars: Object.fromEntries(
			Object.entries(rates).map(([char, rate]) => {
				const sample = { attempts: 20, errors: Math.round(20 * rate), latencyMs: null };
				return [char, { attempts: 20, errors: sample.errors, recent: [sample] }];
			})
		)
	};
}

describe('review of the weak keys, on the shipped words (D-02)', () => {
	const MIN_HOLDERS = 20;
	const PLAYS = 60;

	/**
	 * Share of the words typed taken by the word of the review that comes back the most. The words
	 * that hold a new key of the lesson are those of its warm-up, and the shortest ones (« le »)
	 * those of the phrases: they are left aside.
	 */
	function mostRepeated(progression: ProgressionDefinition, lessonId: string, char: string) {
		const longest = progression.rules.wordWarmUp?.maxWordLength ?? 0;
		const fresh = findLesson(progression, lessonId)?.newChars ?? [];
		const holders = new Set(
			usableWordCuts(WORDS, learnedChars(progression, lessonId), YOUNGER)
				.filter(
					({ graphemes }) =>
						graphemes.length > 2 &&
						graphemes.length <= longest &&
						graphemes.includes(char) &&
						!graphemes.some((grapheme) => fresh.includes(grapheme))
				)
				.map(({ entry }) => entry.text)
		);
		expect(holders.size, `${lessonId} ${char}`).toBeGreaterThanOrEqual(MIN_HOLDERS);
		const counts = new Map<string, number>();
		let total = 0;
		for (let play = 0; play < PLAYS; play++) {
			const progress = progressWith(lessonId, play, { [char]: 0.5 });
			const { groups } = generateExercise(progression, lessonId, seededRng(play), {
				...YOUNGER,
				progress
			});
			for (const word of groups
				.join(' ')
				.toLowerCase()
				.split(/[^\p{L}]+/u)) {
				if (word === '') continue;
				total += 1;
				if (holders.has(word)) counts.set(word, (counts.get(word) ?? 0) + 1);
			}
		}
		return Math.max(...counts.values()) / total;
	}

	it.each([
		['fr.lesson.girafe-g-h', 'p'],
		['fr.lesson.vache-v-b', 'h'],
		['fr.lesson.casserole-c-p', 'd'],
		['fr.lesson.yak-y-x', 'b']
	])('never brings one word back over and over in %s for « %s »', (lessonId, char) => {
		expect(mostRepeated(PROGRESSION, lessonId, char)).toBeLessThanOrEqual(0.03);
	});
});

describe('an aided play is never longer than its lesson (D-03)', () => {
	const LESSONS = PROGRESSION.worlds.flatMap((world) => world.lessons);
	const SUPPORT = parseResultRules(
		JSON.parse(readFileSync('content/common/result-rules.json', 'utf8'))
	).support;
	const length = (groups: readonly string[]) =>
		groups.reduce((sum, group) => sum + toGraphemes(group).length, 0);

	/** What the lesson asks: its target, or its text and its written warm-up when they are longer. */
	function lessonLength(lesson: LessonDefinition, plays: number): number {
		const texts = typableTexts(
			lessonTexts(TEXTS, lesson.id, '8-9'),
			learnedChars(PROGRESSION, lesson.id)
		).filter((text) => text.level === 1);
		const text = texts[plays % Math.max(1, texts.length)];
		return Math.max(
			lesson.targetLength,
			length(lesson.warmUp ?? []) + (text === undefined ? 0 : length(textGroups(text)))
		);
	}

	it.each(LESSONS.map((lesson) => [lesson.id, lesson] as const))('%s', (lessonId, lesson) => {
		const slack = PROGRESSION.rules.lengthSlack ?? 0;
		const learned = learnedChars(PROGRESSION, lessonId);
		const stories = new Set(storyPhrases(PHRASES, lessonId).map((phrase) => phrase.text));
		fc.assert(
			fc.property(
				fc.nat(),
				fc.nat({ max: 7 }),
				fc.array(fc.constantFrom(...learned), { maxLength: 4 }),
				(seed, plays, weakKeys) => {
					const progress = progressWith(
						lessonId,
						plays,
						Object.fromEntries(weakKeys.map((char) => [char, 0.5]))
					);
					const context = aidedContext(
						{ ...YOUNGER, maxLevel: 3, paces: [90, 90, 90], progress },
						SUPPORT
					);
					const { groups } = generateExercise(PROGRESSION, lessonId, seededRng(seed), context);

					expect(length(groups)).toBeLessThanOrEqual(lessonLength(lesson, plays) + slack);
					expect(groups.filter((group) => stories.has(group))).toEqual([]);
					const typed = toGraphemes(groups.join(''));
					for (const char of lesson.newChars) expect(typed).toContain(char);
				}
			),
			{ numRuns: 40 }
		);
	});

	it('reviews one weak key only, the weakest', () => {
		const lessonId = 'fr.lesson.reparer-message';
		const progress = progressWith(lessonId, 2, { g: 0.8, f: 0.6 });
		const count = (context: ExerciseContext, char: string) =>
			Array.from({ length: 20 }, (_, seed) =>
				toGraphemes(
					generateExercise(PROGRESSION, lessonId, seededRng(seed), context).groups.join('')
				)
			).filter((typed) => typed.includes(char)).length;
		const context = { ...YOUNGER, texts: undefined, progress };

		expect(count(context, 'f')).toBe(20);
		expect(count(aidedContext(context, SUPPORT), 'g')).toBe(20);
		expect(count(aidedContext(context, SUPPORT), 'f')).toBeLessThan(20);
	});
});

describe('words side by side never look like a mistake (D-07)', () => {
	const DRAWS = 1000;
	const LAST_ONLY = new Set(WORDS.lastInGroup);
	const LESSONS = PROGRESSION.worlds.flatMap((world) => world.lessons);
	/** What the banks write in lower case and without the mark that ends a sentence. */
	const plain = (group: string) => group.toLowerCase().replace(/\.$/u, '');
	const WRITTEN = new Set(
		[
			...PHRASES.phrases.map((phrase) => phrase.text),
			...TEXTS.texts.flatMap((text) => textGroups(text, PROGRESSION.rules.textGroupLength)),
			...LESSONS.flatMap((lesson) => [
				...(lesson.warmUp ?? []),
				...(lesson.warmUpReserve?.alternatives ?? []).flat()
			])
		].map(plain)
	);

	it(`draws no word after one that ends its group, over ${DRAWS} plays`, () => {
		const wrong: string[] = [];
		let sideBySide = 0;
		for (let draw = 0; draw < DRAWS; draw++) {
			const lesson = LESSONS[draw % LESSONS.length] as LessonDefinition;
			const learned = learnedChars(PROGRESSION, lesson.id);
			const rng = seededRng(draw);
			const weakKeys = [0, 1].map(() => learned[Math.floor(rng() * learned.length)] as string);
			const context: ExerciseContext = {
				...YOUNGER,
				progress: progressWith(
					lesson.id,
					draw % 5,
					Object.fromEntries(weakKeys.map((char) => [char, 0.5]))
				),
				paces: draw % 2 === 0 ? [] : [60, 60, 60]
			};
			for (const group of generateExercise(PROGRESSION, lesson.id, rng, context).groups) {
				const words = plain(group).split(' ');
				if (words.length < 2 || WRITTEN.has(plain(group))) continue;
				sideBySide += 1;
				if (words.slice(0, -1).some((word) => LAST_ONLY.has(word))) wrong.push(group);
			}
		}

		expect(sideBySide).toBeGreaterThan(DRAWS);
		expect(wrong).toEqual([]);
	});

	it('knows the little words picked by hand for the first lessons', () => {
		for (const word of ['les', 'des', 'ses', 'je', 'il', 'elle']) expect(LAST_ONLY).toContain(word);
	});
});

describe('the first play of the day brings rare keys back (D-05)', () => {
	const DRAWS = 20;
	const rules = PROGRESSION.rules.rareChars;
	if (rules === undefined) throw new Error('no rule for the rare keys');
	const LESSONS = PROGRESSION.worlds.flatMap((world) => world.lessons);
	const later = LESSONS.slice(1).filter(
		(lesson) => lesson.tour === undefined && lesson.optional !== true
	);

	/** Every key learned typed 100 times without a mistake, but those of `rare`. */
	function typedWell(lessonId: string, rare: readonly string[]): ProgressState {
		const chars = Object.fromEntries(
			learnedChars(PROGRESSION, lessonId).map((char) => {
				const attempts = rare.includes(char) ? 2 : 100;
				return [
					char,
					{
						attempts,
						errors: 0,
						recent: [{ attempts: Math.min(30, attempts), errors: 0, latencyMs: 500 }]
					}
				];
			})
		);
		return { lessons: {}, chars };
	}

	it.each(later.map((lesson) => [lesson.id, lesson] as const))(
		'%s: one of the least typed keys comes back, and the exercise keeps its size',
		(_id, lesson) => {
			const index = LESSONS.indexOf(lesson);
			const before = LESSONS.slice(0, index)
				.filter((one) => one.optional !== true && one.tour === undefined)
				.flatMap((one) => one.newChars)
				.filter((char) => !/\s/u.test(char) && !lesson.newChars.includes(char));
			for (let draw = 0; draw < DRAWS; draw++) {
				const rare = before[(draw * 7) % before.length] as string;
				const { groups } = generateExercise(PROGRESSION, lesson.id, seededRng(draw), {
					...YOUNGER,
					progress: typedWell(lesson.id, [rare]),
					firstOfDay: true
				});
				expect(toGraphemes(groups.join('')), groups.join(' | ')).toContain(rare);
				expect(groups.length).toBeLessThanOrEqual(
					lesson.groupCount + 1 + (PROGRESSION.rules.wholePhraseMinCount ?? 0)
				);
			}
		}
	);

	it('changes nothing after the first play of the day, nor in an aided play', () => {
		const lesson = later.at(-1) as LessonDefinition;
		const progress = typedWell(lesson.id, ['w', 'q', 'k']);
		const groupsOf = (more: Partial<ExerciseContext>) =>
			generateExercise(PROGRESSION, lesson.id, seededRng(3), { ...YOUNGER, progress, ...more })
				.groups;
		const aid = { reviewedChars: 1 };

		expect(groupsOf({ firstOfDay: false })).toEqual(groupsOf({}));
		expect(groupsOf({ firstOfDay: true })).not.toEqual(groupsOf({}));
		expect(groupsOf({ aid, firstOfDay: true })).toEqual(groupsOf({ aid }));
	});
});

describe('phrases where they are due (D-12, D-15)', () => {
	it('gives every tour of the kitchen a phrase, even to a beginner', () => {
		const tour = PROGRESSION.worlds[1]?.lessons.find((lesson) => lesson.tour !== undefined);
		if (tour === undefined) throw new Error('no tour of the kitchen');
		const written = new Set(PHRASES.phrases.map((phrase) => phrase.text));
		for (let draw = 0; draw < 200; draw++) {
			const { groups } = generateExercise(PROGRESSION, tour.id, seededRng(draw), YOUNGER);
			expect(
				groups.some((group) => written.has(group)),
				groups.join(' | ')
			).toBe(true);
		}
	});

	it('weighs the phrases of the first world less from the fourth on, and no other one', () => {
		const lessonOf = (world: number) => PROGRESSION.worlds[world - 1]?.lessons[0]?.id ?? '';
		const early = toGraphemes('je lis le jeudi');
		const later = toGraphemes('la tortue danse sur le toit');
		expect(earlyPhraseFactor(PROGRESSION, lessonOf(3))(early)).toBe(1);
		expect(earlyPhraseFactor(PROGRESSION, lessonOf(4))(early)).toBe(0.2);
		expect(earlyPhraseFactor(PROGRESSION, lessonOf(4))(later)).toBe(1);
	});
});
