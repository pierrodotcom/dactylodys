import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parsePhraseBank, parseTextBank, parseWordBank, usableWordCuts } from './banks';
import { findLesson, learnedChars, parseProgression } from './definition';
import { generateExercise } from './exercise';
import { seededRng } from './test-support';
import type { ExerciseContext, ProgressionDefinition, ProgressState } from './types';

/*
 * What the audit of December 2026 asks of the shipped lessons and banks (« Des parties plus
 * justes »): measured on many plays, since one play alone says nothing of variety.
 */

function readJson(path: string): unknown {
	return JSON.parse(readFileSync(`content/fr/${path}`, 'utf8'));
}

const PROGRESSION = parseProgression(readJson('progression/azerty-decouverte.json'));
const WORDS = parseWordBank(readJson('words/base.json'));
const BANKS: ExerciseContext = {
	words: WORDS,
	phrases: parsePhraseBank(readJson('phrases/base.json')),
	texts: parseTextBank(readJson('texts/base.json'))
};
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
