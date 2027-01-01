import { describe, expect, it } from 'vitest';
import { ADULT_RULES } from './adult-rules';
import { classroomSigns, type ClassroomFacts } from './classroom';

const READY: ClassroomFacts = {
	pace: { wordsPerMinute: 12, accuracy: 94, count: 3 },
	hand: 12,
	keyboardShown: true,
	keys: { faded: 28, total: 30 }
};
const signs = (change: Partial<ClassroomFacts> = {}) =>
	classroomSigns({ ...READY, ...change }, ADULT_RULES.classroom);

describe('classroomSigns', () => {
	it('are met at the pace of the hand, with few mistakes and hardly any letter on the keyboard', () => {
		expect(signs()).toEqual({ pace: 'met', accuracy: 'met', keyboard: 'met' });
	});

	it('are each read on their own', () => {
		expect(signs({ hand: 13 })).toEqual({ pace: 'not-yet', accuracy: 'met', keyboard: 'met' });
		expect(signs({ pace: { wordsPerMinute: 20, accuracy: 89, count: 1 } })).toEqual({
			pace: 'met',
			accuracy: 'not-yet',
			keyboard: 'met'
		});
		expect(signs({ keys: { faded: 20, total: 30 } }).keyboard).toBe('not-yet');
	});

	it('say that something is still to be measured, never that it is missing', () => {
		expect(signs({ hand: null }).pace).toBe('unknown');
		expect(signs({ pace: null })).toMatchObject({ pace: 'unknown', accuracy: 'unknown' });
		expect(signs({ keys: null }).keyboard).toBe('unknown');
		expect(signs({ keys: { faded: 0, total: 0 } }).keyboard).toBe('unknown');
	});

	it('count a child who plays without the keyboard as not helped by it', () => {
		expect(signs({ keyboardShown: false, keys: null }).keyboard).toBe('met');
	});
});
