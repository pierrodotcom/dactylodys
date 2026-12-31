import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { NormalizedKeystroke } from '../keyboard/types';
import { computeMetrics } from './metrics';
import { applyKeystroke, createSession, showLetter, showText, stopHiding } from './session';
import type { ErrorPolicy, SessionState } from './types';

let clock = 0;
function key(char: string): NormalizedKeystroke {
	clock += 200;
	return { kind: 'char', char, code: null, composed: false, timestamp: clock };
}
const BACKSPACE = (): NormalizedKeystroke => ({
	kind: 'backspace',
	char: null,
	code: 'Backspace',
	composed: false,
	timestamp: (clock += 200)
});

function type(state: SessionState, text: string): SessionState {
	return [...text].reduce((current, char) => applyKeystroke(current, key(char)).state, state);
}

const hidden = (errorPolicy: ErrorPolicy = 'retry') =>
	createSession('lune', { errorPolicy, hides: true });

describe('a word typed from memory', () => {
	it('is read as long as the child wants, then hides once its first letter is typed', () => {
		expect(hidden().recall).toBe('text');
		expect(type(hidden(), 'x').recall).toBe('text');
		expect(type(hidden(), 'l').recall).toBe('nothing');
	});

	it('shows the letter expected after a mistake, and hides again once it is typed', () => {
		const missed = type(hidden(), 'lx');
		expect(missed.recall).toBe('letter');
		expect(type(missed, 'u').recall).toBe('nothing');
	});

	it('shows the letter of a child who hesitates, the word of one who asks for it', () => {
		const typed = type(hidden(), 'l');
		expect(showLetter(typed).recall).toBe('letter');
		expect(showText(showLetter(typed)).recall).toBe('text');
		expect(showLetter(showText(typed)).recall).toBe('text');
		expect(type(showText(typed), 'u').recall).toBe('nothing');
	});

	it('never lowers the accuracy for a letter forgotten, in both ways to handle a mistake', () => {
		expect(computeMetrics(type(hidden(), 'lxune'))).toMatchObject({ accuracy: 100, errorCount: 0 });
		const written = applyKeystroke(type(hidden('backspace'), 'lxy'), BACKSPACE()).state;
		const erased = applyKeystroke(written, BACKSPACE()).state;
		expect(erased.recall).toBe('letter');
		expect(computeMetrics(type(erased, 'une'))).toMatchObject({ accuracy: 100, errorCount: 0 });
	});

	it('counts a mistake on a letter the child sees, once, as in a word to copy', () => {
		expect(computeMetrics(type(hidden(), 'xlune')).errorCount).toBe(1);
		expect(computeMetrics(type(hidden(), 'lxyzune')).errorCount).toBe(1);
		const seenAgain = showText(type(hidden(), 'l'));
		expect(computeMetrics(type(seenAgain, 'xune')).errorCount).toBe(1);
	});

	it('takes no time spent remembering for a slow key', () => {
		const { perChar } = computeMetrics(type(hidden(), 'lune'));
		expect(Object.values(perChar).map((stats) => stats.meanLatencyMs)).toEqual([
			null,
			null,
			null,
			null
		]);
	});

	it('is copied to its end once hiding is turned off', () => {
		const copied = stopHiding(type(hidden(), 'l'));
		expect(copied).not.toHaveProperty('recall');
		expect(type(copied, 'u')).not.toHaveProperty('recall');
	});

	it('never gives a lower accuracy than the same keys in a word to copy', () => {
		fc.assert(
			fc.property(
				fc.array(fc.constantFrom('l', 'u', 'n', 'e', 'x', '<', '?', '!'), { maxLength: 40 }),
				fc.constantFrom<ErrorPolicy>('retry', 'backspace'),
				(keys, errorPolicy) => {
					let fromMemory = hidden(errorPolicy);
					let copied = createSession('lune', { errorPolicy });
					for (const char of keys) {
						if (char === '?') fromMemory = showText(fromMemory);
						else if (char === '!') fromMemory = showLetter(fromMemory);
						else {
							const keystroke = char === '<' ? BACKSPACE() : key(char);
							fromMemory = applyKeystroke(fromMemory, keystroke).state;
							copied = applyKeystroke(copied, keystroke).state;
						}
					}
					expect(fromMemory.position).toBe(copied.position);
					expect(computeMetrics(fromMemory).accuracy).toBeGreaterThanOrEqual(
						computeMetrics(copied).accuracy
					);
				}
			)
		);
	});
});
