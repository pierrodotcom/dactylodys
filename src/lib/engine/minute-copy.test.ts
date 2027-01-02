import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { toGraphemes } from './graphemes';
import {
	nextMinuteText,
	parseMinuteTexts,
	readMinute,
	textPace,
	type KeyboardSample,
	type MinuteTextBank
} from './minute-copy';
import { learnedChars, lessonIds, parseProgression } from './progression/definition';
import { applyKeystroke, createSession } from './session';
import type { SessionState } from './types';

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const shipped = parseMinuteTexts(readJson('content/fr/adult/minute-texts.json'));
const progression = parseProgression(readJson('content/fr/progression/azerty-decouverte.json'));

const MINUTE = 60_000;
const RULES = { freshAfterCopies: 3, paceCopies: 3 };
const sampleOf = (textId: string, wordsPerMinute = 9): KeyboardSample => ({
	measuredAt: 1,
	textId,
	wordsPerMinute,
	accuracy: 90
});

/** The text typed right, a key every `stepMs`, the first one at `from`. */
function typed(text: string, stepMs: number, count: number, from = 5000): SessionState {
	return toGraphemes(text)
		.slice(0, count)
		.reduce(
			(state, char, index) =>
				applyKeystroke(state, {
					kind: 'char',
					char,
					code: 'KeyA',
					composed: false,
					timestamp: from + index * stepMs
				}).state,
			createSession(text)
		);
}

describe('the shipped texts of the minute', () => {
	it('last more than a minute for a fast child, in words of about five characters', () => {
		for (const { id, text } of shipped.texts) {
			const length = toGraphemes(text).length;
			expect(length, id).toBeGreaterThanOrEqual(300);
			// The adult counts words by hand; a word is five characters at the keyboard.
			expect(length / text.split(' ').length, id).toBeGreaterThan(4.5);
			expect(length / text.split(' ').length, id).toBeLessThan(5.3);
			// Typed by a child: none of the characters that only the interface writes (L-156).
			expect(text, id).not.toMatch(/[\u00a0\u202f\u2019\n]/u);
		}
	});

	it('are typable by a child half way through the lessons, and all at the end', () => {
		const at = (lessonId: string) =>
			nextMinuteText(shipped, learnedChars(progression, lessonId), [])?.id ?? null;
		expect(at('fr.lesson.gateau-a-o')).toBeNull();
		expect(at('fr.lesson.virgule-point')).toBe('fr.minute-text.petit-dino');
		const last = lessonIds(progression).at(-1) as string;
		const learned = new Set(learnedChars(progression, last));
		for (const { id, text } of shipped.texts) {
			expect(
				toGraphemes(text).filter((char) => !learned.has(char)),
				id
			).toEqual([]);
		}
	});
});

describe('parseMinuteTexts', () => {
	const entry = { id: 'fr.minute-text.one', text: 'un texte', review: 'agent' };
	const bank = (texts: unknown) => ({ schemaVersion: 1, id: 'x', locale: 'fr', texts });

	it.each([
		['no text', []],
		['an id of another kind', [{ ...entry, id: 'fr.text.one' }]],
		['a text on two lines', [{ ...entry, text: 'un\ntexte' }]],
		['a text that ends with a space', [{ ...entry, text: 'un ' }]],
		['a text nobody reviewed', [{ ...entry, review: 'none' }]],
		['the same id twice', [entry, entry]]
	])('refuses %s', (_case, texts) => {
		expect(() => parseMinuteTexts(bank(texts))).toThrow(TypeError);
	});

	it('refuses what is not a bank', () => {
		expect(() => parseMinuteTexts(null)).toThrow(TypeError);
		expect(parseMinuteTexts(bank([entry])).texts).toEqual([entry]);
	});
});

describe('nextMinuteText', () => {
	const texts = ['one', 'two', 'three'].map((slug) => ({
		id: `fr.minute-text.${slug}`,
		text: slug,
		review: 'agent' as const
	}));
	const bank: Pick<MinuteTextBank, 'texts'> = { texts };
	const ALL = 'abcdefghijklmnopqrstuvwxyz';

	it('never gives a text again before the others', () => {
		const samples: KeyboardSample[] = [];
		const given = Array.from({ length: 6 }, () => {
			const id = nextMinuteText(bank, ALL, samples)?.id ?? '';
			samples.push(sampleOf(id));
			return id.split('.').at(-1);
		});
		expect(given).toEqual(['three', 'two', 'one', 'three', 'two', 'one']);
	});

	it('leaves out what the child cannot type', () => {
		expect(nextMinuteText(bank, 'twone', [])?.text).toBe('two');
		expect(nextMinuteText(bank, 'xyz', [])).toBeNull();
	});
});

describe('readMinute', () => {
	const text = shipped.texts[0]?.text ?? '';

	it('counts from the first key, whatever the time spent reading before', () => {
		const session = typed(text, 1000, 50, 90_000);
		// 50 right characters in the minute: ten words of five.
		expect(readMinute(session, MINUTE)).toEqual({ wordsPerMinute: 10, accuracy: 100 });
	});

	it('counts the time it took when the text is finished before the minute', () => {
		const reading = readMinute(typed('un chat dort', 1000, 12), MINUTE);
		expect(reading?.wordsPerMinute).toBeCloseTo(12 / (11 / 60) / 5);
	});

	it('says nothing when nothing right was typed', () => {
		const fresh = createSession('ab');
		expect(readMinute(fresh, MINUTE)).toBeNull();
		const wrong = applyKeystroke(fresh, {
			kind: 'char',
			char: 'z',
			code: 'KeyW',
			timestamp: 0,
			composed: false
		});
		expect(readMinute(wrong.state, MINUTE)).toBeNull();
	});

	it('gives the speed of the keys typed right, for any steady pace', () => {
		fc.assert(
			fc.property(fc.integer({ min: 250, max: 6000 }), (stepMs) => {
				const count = Math.min(Math.floor(MINUTE / stepMs), toGraphemes(text).length - 1);
				expect(readMinute(typed(text, stepMs, count), MINUTE)?.wordsPerMinute).toBeCloseTo(
					count / 5
				);
			})
		);
	});
});

describe('textPace', () => {
	const copy = {
		textId: 'fr.journey-text.a',
		finishedAt: 1,
		correctCharsPerMinute: 60,
		accuracy: 80,
		lineCount: 4
	};

	it('reads the last minute of copying once there is one, else the texts of the journey', () => {
		expect(textPace([], [], RULES)).toBeNull();
		expect(textPace([], [copy], RULES)).toMatchObject({ source: 'journey', wordsPerMinute: 12 });
		const samples = [sampleOf('fr.minute-text.one', 7), sampleOf('fr.minute-text.two', 8)];
		expect(textPace(samples, [copy], RULES)).toEqual({
			source: 'minute',
			wordsPerMinute: 8,
			accuracy: 90,
			measuredAt: 1
		});
	});
});
