import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { NormalizedKeystroke } from '../keyboard/types';
import { haveDistinctStarts } from './choice';
import { computeMetrics } from './metrics';
import { applyKeystroke, createSession } from './session';
import type { ErrorPolicy, SessionState } from './types';

const ANSWERS = ['des skis', 'le jus', 'iris'] as const;

function key(char: string, at: number): NormalizedKeystroke {
	return { kind: 'char', char, code: null, timestamp: at, composed: false };
}

function type(state: SessionState, text: string, from = 0): SessionState {
	return [...text].reduce(
		(current, char, index) => applyKeystroke(current, key(char, from + (index + 1) * 100)).state,
		state
	);
}

function asked(
	choices: readonly string[] = ANSWERS,
	errorPolicy: ErrorPolicy = 'retry'
): SessionState {
	return createSession(choices[0] as string, { errorPolicy, choices });
}

/** Built once: made inside `chain`, it was built again at every run and took ten seconds. */
const endings = fc.stringMatching(/^[a-z]{0,6}( [a-z]{1,5}){0,2}$/);

/** Texts of one to three words that each start with their own letter. */
const answers = fc
	.uniqueArray(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyzéà'), { minLength: 2, maxLength: 4 })
	.chain((starts) => fc.tuple(...starts.map((start) => endings.map((rest) => start + rest))));

describe('a text the child picks', () => {
	it('is picked by its first character, which is typed at the same time', () => {
		const picked = type(asked(), 'l');
		expect(picked.choice?.chosen).toBe(1);
		expect(picked.target.join('')).toBe('le jus');
		expect(picked.position).toBe(1);
	});

	it('cannot be changed once it is picked: the other first letters are then ordinary mistakes', () => {
		const picked = type(asked(), 'ld');
		expect(picked.choice?.chosen).toBe(1);
		expect(picked.position).toBe(1);
		expect(picked.records.at(-1)).toMatchObject({ expected: 'e', typed: 'd', correct: false });
	});

	it.each(['retry', 'backspace'] as const)(
		'takes a character that starts none of them for nothing at all (%s)',
		(policy) => {
			const state = asked(ANSWERS, policy);
			for (const char of ['x', ' ', 'D']) {
				expect(applyKeystroke(state, key(char, 1))).toEqual({ state, events: [] });
			}
			const enter: NormalizedKeystroke = { ...key('', 1), kind: 'enter', char: null };
			expect(applyKeystroke(state, enter).state).toBe(state);
		}
	);

	it('needs at least two texts, each with its own first letter, the first one being the target', () => {
		expect(() => createSession('oui', { choices: ['oui'] })).toThrow(RangeError);
		expect(() => asked(['le jus', 'la mer'])).toThrow(RangeError);
		expect(() => asked(['le jus', 'La mer'])).toThrow(RangeError);
		expect(() => createSession('non', { choices: ['oui', 'non'] })).toThrow(RangeError);
		expect(() =>
			createSession('oui', { choices: ['oui', 'non'], start: { typed: 0, pending: ['x'] } })
		).toThrow(RangeError);
	});

	it('is as good as any other: each one typed right gives 100 %, whatever was pressed before', () => {
		fc.assert(
			fc.property(answers, fc.nat(), fc.string({ maxLength: 5 }), (choices, pick, noise) => {
				expect(haveDistinctStarts(choices)).toBe(true);
				const text = choices[pick % choices.length] as string;
				const unknown = [...noise].filter((char) => choices.every((choice) => choice[0] !== char));
				const done = type(type(asked(choices), unknown.join('')), text, 1000);
				expect(done.endedAt).not.toBeNull();
				expect(done.target.join('')).toBe(text);
				expect(computeMetrics(done)).toMatchObject({
					accuracy: 100,
					errorCount: 0,
					totalKeystrokes: done.target.length
				});
			})
		);
	});
});
