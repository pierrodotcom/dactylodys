import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import azertyPc from '../../../../layouts/fr-fr-azerty-pc.json';
import { buildCharIndex, parseLayout } from '../../keyboard/layout';
import type { KeyCode, NormalizedKeystroke } from '../../keyboard/types';
import {
	completedCount,
	createGame,
	exerciseMetrics,
	exerciseOutcome,
	isTypedToTheEnd,
	reduce,
	type GameAction,
	type GameState
} from './game-state';

const charIndex = buildCharIndex(parseLayout(azertyPc));

let clock = 0;

function char(value: string, code: KeyCode | null = `Key${value.toUpperCase()}`): GameAction {
	clock += 100;
	const keystroke: NormalizedKeystroke = {
		kind: 'char',
		char: value,
		code,
		timestamp: clock,
		composed: false
	};
	return { type: 'keystroke', keystroke };
}

function key(kind: 'enter' | 'backspace'): GameAction {
	clock += 100;
	return {
		type: 'keystroke',
		keystroke: {
			kind,
			char: null,
			code: kind === 'enter' ? 'Enter' : 'Backspace',
			timestamp: clock,
			composed: false
		}
	};
}

function play(state: GameState, actions: readonly GameAction[]): GameState {
	return actions.reduce((current, action) => reduce(current, action).state, state);
}

function typeText(state: GameState, text: string): GameState {
	return play(
		state,
		[...text].map((value) => char(value))
	);
}

describe('createGame', () => {
	it('starts on the first group, calm, with nothing done', () => {
		const state = createGame(['fj', 'jf'], 'retry');

		expect(state).toMatchObject({
			groupIndex: 0,
			phase: 'typing',
			paused: false,
			errorIndex: null,
			wrongCode: null,
			mood: 'idle',
			hasFinale: false
		});
		expect(state.session.target).toEqual(['f', 'j']);
		expect(completedCount(state)).toBe(0);
	});

	it('refuses an exercise without group', () => {
		expect(() => createGame([], 'retry')).toThrow(RangeError);
	});
});

describe('isTypedToTheEnd', () => {
	it('is true from the last character on, before the last reward is over', () => {
		const first = typeText(createGame(['fj', 'jf'], 'retry', { finale: true }), 'fj');
		expect(isTypedToTheEnd(first)).toBe(false);
		const last = typeText(play(first, [{ type: 'advance' }]), 'jf');
		expect(last.phase).toBe('celebrating');
		expect(isTypedToTheEnd(last)).toBe(true);
		expect(isTypedToTheEnd(play(last, [{ type: 'advance' }]))).toBe(true);
	});
});

describe('a good key', () => {
	it('moves forward and plays the correct sound', () => {
		const step = reduce(createGame(['fj'], 'retry'), char('f'));

		expect(step.state.session.position).toBe(1);
		expect(step.sounds).toEqual(['correct']);
		expect(step.state.errorIndex).toBeNull();
	});
});

describe('a wrong key', () => {
	it('does not move forward, flags the character and the key, and the mood says oops', () => {
		const step = reduce(createGame(['fj'], 'retry', { charIndex }), char('d'));

		expect(step.state.session.position).toBe(0);
		expect(step.state.errorIndex).toBe(0);
		expect(step.state.wrongCode).toBe('KeyD');
		expect(step.state.mood).toBe('oops');
		expect(step.sounds).toEqual(['error']);
	});

	it('flags the character that is being typed, not the first one', () => {
		const state = typeText(createGame(['fjd'], 'retry'), 'fj');

		const step = reduce(state, char('k'));

		expect(step.state.errorIndex).toBe(2);
	});

	it('is forgotten with the next good key', () => {
		const wrong = reduce(createGame(['fj'], 'retry'), char('d')).state;

		const step = reduce(wrong, char('f'));

		expect(step.state.errorIndex).toBeNull();
		expect(step.state.wrongCode).toBeNull();
		expect(step.state.mood).toBe('idle');
		expect(step.state.session.position).toBe(1);
	});

	it('goes back to calm when the moment is over, and only then', () => {
		const wrong = reduce(createGame(['fj'], 'retry'), char('d')).state;

		expect(reduce(wrong, { type: 'calm' }).state.mood).toBe('idle');
		expect(reduce(wrong, { type: 'calm' }).state.errorIndex).toBe(0);
		const calm = createGame(['fj'], 'retry');
		expect(reduce(calm, { type: 'calm' }).state).toBe(calm);
	});

	it('is not counted as progress in the metrics of the group', () => {
		const state = typeText(play(createGame(['fj'], 'retry'), [char('d')]), 'fj');

		const metrics = exerciseMetrics(state);

		expect(metrics.totalKeystrokes).toBe(3);
		expect(metrics.correctKeystrokes).toBe(2);
	});

	it('never ends the game, however many mistakes are made', () => {
		const mistakes = Array.from({ length: 200 }, () => char('x'));

		const state = play(createGame(['fj'], 'retry'), mistakes);

		expect(state.phase).toBe('typing');
		expect(state.paused).toBe(false);
		expect(state.session.position).toBe(0);
		expect(typeText(state, 'fj').phase).toBe('celebrating');
	});
});

// The key marked on the drawn keyboard is the one that writes the wrong character on the layout,
// never the physical key the browser reports: a browser that resists fingerprinting reports the
// keys of an American keyboard, whatever the real one.
describe('the key of a mistake', () => {
	function wrongKey(value: string, code: KeyCode | null, index = charIndex): KeyCode | null {
		return reduce(createGame(['fj'], 'retry', { charIndex: index }), char(value, code)).state
			.wrongCode;
	}

	it('is the key that writes the letter on the layout', () => {
		expect(wrongKey('d', 'KeyD')).toBe('KeyD');
		expect(wrongKey('a', 'KeyQ')).toBe('KeyQ');
	});

	it('is the right key even when the browser reports another physical key', () => {
		// The Q of an AZERTY keyboard, reported as on an American one.
		expect(wrongKey('q', 'KeyQ')).toBe('KeyA');
		expect(wrongKey('m', 'KeyM')).toBe('Semicolon');
		expect(wrongKey('a', null)).toBe('KeyQ');
	});

	it('is the key of the letter for a capital, with Shift or with Caps Lock', () => {
		expect(wrongKey('Q', 'KeyA')).toBe('KeyA');
		expect(wrongKey('É', 'Digit2')).toBe('Digit2');
	});

	it('is the key pressed after the dead key for a composed character', () => {
		expect(wrongKey('ê', 'KeyE')).toBe('KeyE');
		expect(wrongKey('ï', null)).toBe('KeyI');
	});

	it('is no key at all for a character the layout does not write, whatever the browser reports', () => {
		expect(wrongKey('ß', 'KeyS')).toBeNull();
		expect(wrongKey('д', 'KeyL')).toBeNull();
	});

	it('is no key at all when the game was given no layout', () => {
		const step = reduce(createGame(['fj'], 'retry'), char('d', 'KeyD'));

		expect(step.state.errorIndex).toBe(0);
		expect(step.state.wrongCode).toBeNull();
	});

	it('never comes from the physical key reported, whatever it is', () => {
		const typedChars = [...charIndex.keys()].filter((value) => value !== 'f');
		fc.assert(
			fc.property(
				fc.constantFrom(...typedChars),
				fc.option(fc.string({ maxLength: 12 }), { nil: null }),
				(value, code) => {
					expect(wrongKey(value, code)).toBe(wrongKey(value, null));
				}
			)
		);
	});
});

describe('the characters missed', () => {
	it('starts with none', () => {
		expect(createGame(['fj'], 'retry').missedChars).toEqual([]);
	});

	it('keeps the character asked at each mistake, once, until the end of the game', () => {
		let state = createGame(['fj', 'jf'], 'retry');
		state = play(state, [char('d'), char('k'), char('f'), char('d'), char('j')]);
		expect(state.missedChars).toEqual(['f', 'j']);
		state = play(state, [{ type: 'advance' }, char('k')]);
		expect(state.groupIndex).toBe(1);
		expect(state.missedChars).toEqual(['f', 'j']);
	});

	it('keeps the character asked, not the one typed, with the backspace policy too', () => {
		const state = play(createGame(['fj'], 'backspace'), [char('f'), char('d'), char('k')]);
		expect(state.missedChars).toEqual(['j']);
	});
});

describe('keys that are not characters', () => {
	it('ignores Enter, a habit at the end of a word, instead of calling it a mistake', () => {
		const state = createGame(['fj'], 'retry');

		const step = reduce(state, key('enter'));

		expect(step.state).toBe(state);
		expect(step.sounds).toEqual([]);
	});

	it('ignores Backspace when a wrong key does not need erasing', () => {
		const state = createGame(['fj'], 'retry');

		expect(reduce(state, key('backspace')).state).toBe(state);
	});

	it('expects Backspace to erase when the policy asks for it', () => {
		let state = createGame(['fj'], 'backspace');
		state = play(state, [char('d')]);
		expect(state.errorIndex).toBe(0);

		state = play(state, [key('backspace'), char('f'), char('j')]);

		expect(state.phase).toBe('celebrating');
	});
});

describe('the backspace policy', () => {
	it('writes a wrong key after the good ones, flags the character it took the place of', () => {
		const state = typeText(createGame(['fjd'], 'backspace', { charIndex }), 'f');

		const step = reduce(state, char('k'));

		expect(step.state.session.pending).toEqual(['k']);
		expect(step.state.session.position).toBe(1);
		expect(step.state.errorIndex).toBe(1);
		expect(step.state.wrongCode).toBe('KeyK');
		expect(step.state.mood).toBe('oops');
		expect(step.sounds).toEqual(['error']);
	});

	it('takes no right key while a wrong one is written, and plays the error sound for each', () => {
		const wrong = reduce(createGame(['fj'], 'backspace'), char('d')).state;
		const step = reduce(wrong, char('f'));
		const state = reduce(step.state, char('j')).state;

		expect(step.sounds).toEqual(['error']);
		expect(state.session.pending).toEqual(['d', 'f', 'j']);
		expect(state.session.position).toBe(0);
		expect(state.errorIndex).toBe(0);
		expect(state.phase).toBe('typing');
	});

	it('erases one wrong character per Backspace, silently, and keeps the error until the right key', () => {
		const wrong = play(createGame(['fj'], 'backspace'), [char('d'), char('s')]);

		const once = reduce(wrong, key('backspace'));
		expect(once.state.session.pending).toEqual(['d']);
		expect(once.sounds).toEqual([]);

		const twice = reduce(once.state, key('backspace'));
		expect(twice.state.session.pending).toEqual([]);
		expect(twice.state.errorIndex).toBe(0);
		expect(twice.sounds).toEqual([]);

		const right = reduce(twice.state, char('f'));
		expect(right.state.session.position).toBe(1);
		expect(right.state.errorIndex).toBeNull();
		expect(right.state.wrongCode).toBeNull();
		expect(right.sounds).toEqual(['correct']);
	});

	it('ignores a Backspace with nothing to erase', () => {
		const state = typeText(createGame(['fj'], 'backspace'), 'f');

		expect(reduce(state, key('backspace')).state).toBe(state);
	});

	it('counts one error for a mistake, not the keys typed over it nor the Backspaces', () => {
		const state = play(createGame(['fj'], 'backspace'), [
			char('d'),
			char('s'),
			key('backspace'),
			key('backspace'),
			char('f'),
			char('j')
		]);

		const metrics = exerciseMetrics(state);

		expect(state.phase).toBe('celebrating');
		expect(metrics.totalKeystrokes).toBe(3);
		expect(metrics.correctKeystrokes).toBe(2);
		expect(metrics.errorCount).toBe(1);
	});

	it('charges a word finished before its first mistake was seen with one error on that key', () => {
		const wrong = [...'xhat'].map((value) => char(value));
		const erased = wrong.map(() => key('backspace'));
		const state = typeText(play(createGame(['chat'], 'backspace'), [...wrong, ...erased]), 'chat');

		const metrics = exerciseMetrics(state);

		expect(metrics.accuracy).toBe(80);
		expect(metrics.perChar['c']).toMatchObject({ attempts: 2, errors: 1 });
		expect(metrics.perChar['h']).toMatchObject({ attempts: 1, errors: 0 });
		expect(state.missedChars).toEqual(['c']);
	});

	it('starts the next group with nothing left to erase', () => {
		let state = play(createGame(['f', 'j'], 'backspace'), [char('d'), key('backspace'), char('f')]);
		state = reduce(state, { type: 'advance' }).state;

		expect(state.session.pending).toEqual([]);
		expect(state.errorIndex).toBeNull();
		expect(state.session.options.errorPolicy).toBe('backspace');
	});
});

describe('groups that arrive begun with mistakes to erase', () => {
	const starts = [{ typed: 1, pending: ['k'] }, null, { typed: 2, pending: ['s', 'd'] }];
	const begin = (errorPolicy: 'retry' | 'backspace') =>
		createGame(['fj', 'jf', 'fjf'], errorPolicy, { starts });

	it('opens a begun group after its right beginning, with its mistakes written, whatever the policy', () => {
		for (const policy of ['retry', 'backspace'] as const) {
			const state = begin(policy);
			expect(state.session.position).toBe(1);
			expect(state.session.pending).toEqual(['k']);
			expect(state.session.options.errorPolicy).toBe('backspace');
			expect(state.errorIndex).toBeNull();
			expect(state.mood).toBe('idle');
		}
	});

	it('takes no right key before the mistake is erased, then goes on', () => {
		const early = reduce(begin('retry'), char('j'));
		expect(early.state.session.position).toBe(1);
		expect(early.sounds).toEqual(['error']);

		const repaired = play(begin('retry'), [key('backspace'), char('j')]);
		expect(repaired.phase).toBe('celebrating');
		expect(exerciseMetrics(repaired)).toMatchObject({ errorCount: 0, accuracy: 100 });
	});

	it('follows the policy of the adult in a group that arrives empty', () => {
		for (const policy of ['retry', 'backspace'] as const) {
			let state = play(begin(policy), [key('backspace'), char('j')]);
			state = reduce(state, { type: 'advance' }).state;
			expect(state.session.position).toBe(0);
			expect(state.session.pending).toEqual([]);
			expect(state.session.options.errorPolicy).toBe(policy);
		}
	});

	it('opens the next begun group with its own mistakes', () => {
		let state = play(begin('retry'), [key('backspace'), char('j')]);
		state = reduce(state, { type: 'advance' }).state;
		state = typeText(state, 'jf');
		state = reduce(state, { type: 'advance' }).state;
		expect(state.session.position).toBe(2);
		expect(state.session.pending).toEqual(['s', 'd']);
	});

	it('counts in the exercise only the keys of the child', () => {
		let state = play(begin('retry'), [char('x'), key('backspace'), key('backspace')]);
		state = play(state, [char('x'), key('backspace'), char('j')]);
		state = reduce(state, { type: 'advance' }).state;
		state = reduce(typeText(state, 'jf'), { type: 'advance' }).state;
		state = play(state, [key('backspace'), key('backspace'), char('f')]);
		const metrics = exerciseMetrics(state);
		expect(state.phase).toBe('celebrating');
		expect(metrics.totalKeystrokes).toBe(5);
		expect(metrics.errorCount).toBe(1);
	});
});

describe('a group typed to the end', () => {
	it('starts the reward with the group sound', () => {
		const state = typeText(createGame(['fj', 'jf'], 'retry'), 'f');

		const step = reduce(state, char('j'));

		expect(step.state.phase).toBe('celebrating');
		expect(step.state.mood).toBe('happy');
		expect(step.sounds).toEqual(['groupDone']);
		expect(completedCount(step.state)).toBe(1);
		expect(step.state.finished).toHaveLength(1);
	});

	it('moves to the next group when the time of the reward is over', () => {
		const rewarded = typeText(createGame(['fj', 'jf'], 'retry'), 'fj');

		const step = reduce(rewarded, { type: 'advance' });

		expect(step.state).toMatchObject({ groupIndex: 1, phase: 'typing', mood: 'idle' });
		expect(step.state.session.target).toEqual(['j', 'f']);
		expect(step.state.session.position).toBe(0);
		expect(completedCount(step.state)).toBe(1);
	});

	it('ignores the keys typed before the reward has been seen', () => {
		const rewarded = typeText(createGame(['fj', 'jf'], 'retry'), 'fj');

		const step = reduce(rewarded, char('x'));

		expect(step.state).toBe(rewarded);
		expect(step.state.settled).toBe(false);
		expect(step.sounds).toEqual([]);
	});

	it('settles once the reward has been seen, and not while paused or when typing', () => {
		const rewarded = typeText(createGame(['fj', 'jf'], 'retry'), 'fj');
		const paused = reduce(rewarded, { type: 'pause' }).state;
		const typing = createGame(['fj', 'jf'], 'retry');

		expect(reduce(rewarded, { type: 'settle' }).state.settled).toBe(true);
		expect(reduce(paused, { type: 'settle' }).state).toBe(paused);
		expect(reduce(typing, { type: 'settle' }).state).toBe(typing);
	});

	it('forgets the settling when the next group starts', () => {
		const rewarded = typeText(createGame(['fj', 'jf'], 'retry'), 'fj');

		const next = play(rewarded, [{ type: 'settle' }, { type: 'advance' }]);

		expect(next.settled).toBe(false);
	});

	it('moves to the next group at the next key once the reward is seen, without counting that key', () => {
		const rewarded = play(typeText(createGame(['fj', 'jf'], 'retry'), 'fj'), [{ type: 'settle' }]);

		const step = reduce(rewarded, char('x'));

		expect(step.state.groupIndex).toBe(1);
		expect(step.state.session.position).toBe(0);
		expect(step.state.errorIndex).toBeNull();
		expect(step.state.session.records).toHaveLength(0);
		expect(step.sounds).toEqual([]);
	});

	it('does not move on by itself while paused', () => {
		const rewarded = typeText(createGame(['fj', 'jf'], 'retry'), 'fj');
		const paused = reduce(rewarded, { type: 'pause' }).state;

		expect(reduce(paused, { type: 'advance' }).state).toBe(paused);
	});

	it('does not move on when nothing is waiting for it', () => {
		const typing = createGame(['fj', 'jf'], 'retry');

		expect(reduce(typing, { type: 'advance' }).state).toBe(typing);
	});
});

describe('the last group', () => {
	it('plays the lesson sound and cheers', () => {
		const state = typeText(createGame(['fj'], 'retry'), 'f');

		const step = reduce(state, char('j'));

		expect(step.sounds).toEqual(['lessonDone']);
		expect(step.state.mood).toBe('cheer');
		expect(step.state.phase).toBe('celebrating');
	});

	it('completes after its reward, and reports the metrics of every group', () => {
		let state = typeText(createGame(['fj', 'jf'], 'retry'), 'fj');
		state = play(state, [{ type: 'advance' }]);
		state = typeText(state, 'jf');

		state = play(state, [{ type: 'advance' }]);

		expect(state.phase).toBe('complete');
		expect(completedCount(state)).toBe(2);
		const metrics = exerciseMetrics(state);
		expect(metrics.totalKeystrokes).toBe(4);
		expect(metrics.accuracy).toBe(100);
	});

	it('completes at the next key too, once the reward has been seen', () => {
		const rewarded = play(typeText(createGame(['fj'], 'retry'), 'fj'), [{ type: 'settle' }]);

		expect(reduce(rewarded, char('x')).state.phase).toBe('complete');
	});

	it('ignores everything once complete', () => {
		const complete = play(typeText(createGame(['fj'], 'retry'), 'fj'), [{ type: 'advance' }]);

		expect(reduce(complete, char('f')).state).toBe(complete);
		expect(reduce(complete, { type: 'pause' }).state).toBe(complete);
		expect(reduce(complete, { type: 'finish' }).state).toBe(complete);
	});
});

describe('the outcome of an exercise', () => {
	function playGroups(groups: readonly string[], typed: readonly string[]): GameState {
		let state = createGame(groups, 'retry', { at: clock });
		for (const text of typed) {
			state = typeText(state, text);
			state = play(state, [{ type: 'advance', at: clock }]);
		}
		return state;
	}

	it('carries the metrics of the whole exercise', () => {
		const state = playGroups(['fjf', 'jf'], ['fjf', 'jf']);

		expect(exerciseOutcome(state).metrics).toEqual(exerciseMetrics(state));
	});

	it('gives the pace as one point at the end of each group, cumulated', () => {
		const state = playGroups(['fjf', 'jf'], ['fjf', 'jf']);

		expect(exerciseOutcome(state).pace).toEqual([
			{ correctChars: 3, activeMs: 200 },
			{ correctChars: 5, activeMs: 300 }
		]);
	});

	it('ends the pace on the correct keystrokes of the metrics, and on the time spent typing', () => {
		const { metrics, pace } = exerciseOutcome(playGroups(['fj', 'jfj', 'f'], ['fxj', 'jfj', 'f']));

		expect(pace).toHaveLength(3);
		expect(pace[pace.length - 1]).toEqual({
			correctChars: metrics.correctKeystrokes,
			activeMs: 400
		});
		// The measure counts the time before the first key of each group too; the ghost does not.
		expect(metrics.elapsedMs).toBe(700);
	});

	it('counts a mistake as time spent, not as a character', () => {
		const state = playGroups(['fj'], ['fxj']);

		expect(exerciseOutcome(state).pace).toEqual([{ correctChars: 2, activeMs: 200 }]);
	});

	it('leaves the time between two groups out of the pace', () => {
		let state = typeText(createGame(['fj', 'jf'], 'retry', { at: clock }), 'fj');
		clock += 60_000;
		state = play(state, [{ type: 'advance', at: clock }]);
		clock += 60_000;
		state = play(typeText(state, 'jf'), [{ type: 'advance', at: clock }]);

		expect(exerciseOutcome(state).pace).toEqual([
			{ correctChars: 2, activeMs: 100 },
			{ correctChars: 4, activeMs: 200 }
		]);
	});

	it('gives no time to a group of a single character in the pace, but in the measure', () => {
		const state = playGroups(['f', 'jf'], ['f', 'jf']);

		expect(exerciseOutcome(state).pace).toEqual([
			{ correctChars: 1, activeMs: 0 },
			{ correctChars: 3, activeMs: 100 }
		]);
		expect(state.finished.map((metrics) => metrics.elapsedMs)).toEqual([100, 200]);
	});

	it('measures a game that gives no moment from the first keystroke of each group, as before', () => {
		let state = typeText(createGame(['fjf', 'jf'], 'retry'), 'fjf');
		state = typeText(play(state, [{ type: 'advance' }]), 'jf');

		expect(exerciseMetrics(state).elapsedMs).toBe(300);
		expect(exerciseMetrics(state).speedRule).toBeUndefined();
	});
});

describe('the time and the speed of an exercise', () => {
	interface PauseAt {
		readonly group: number;
		readonly index: number;
		readonly ms: number;
	}

	function keyAt(value: string, timestamp: number): GameAction {
		return {
			type: 'keystroke',
			keystroke: { kind: 'char', char: value, code: null, timestamp, composed: false }
		};
	}

	/** A child who presses one key every `keyMs`; the reward of a group lasts `betweenMs`. */
	function playRegular(
		groups: readonly string[],
		keyMs: number,
		betweenMs: number,
		pauseAt?: PauseAt
	) {
		let at = 0;
		let state = createGame(groups, 'retry', { at });
		groups.forEach((group, groupIndex) => {
			[...group].forEach((value, index) => {
				at += keyMs;
				if (pauseAt && pauseAt.group === groupIndex && pauseAt.index === index) {
					state = reduce(state, { type: 'pause', at }).state;
					at += pauseAt.ms;
					state = reduce(state, { type: 'resume', at }).state;
				}
				state = reduce(state, keyAt(value, at)).state;
			});
			state = reduce(state, { type: 'settle' }).state;
			at += betweenMs;
			state = reduce(state, { type: 'advance', at }).state;
		});
		return exerciseOutcome(state);
	}

	it.each([
		['groups of 2 to 4', ['fj', 'jfj', 'ffjj', 'jf', 'fjf', 'jjf', 'fj', 'jfjf']],
		['words of 5', ['salut', 'livre', 'table', 'route', 'porte', 'lampe', 'tasse']],
		['one phrase of 35', ['le chat dort sur le lit de la maison']],
		['groups of one letter', ['f', 'j', 'f', 'j']]
	])('measures 60 characters per minute for one key per second, in %s', (_name, groups) => {
		const { metrics } = playRegular(groups, 1000, 3000);

		expect(metrics.correctCharsPerMinute).toBeCloseTo(60, 10);
		expect(metrics.wordsPerMinute).toBeCloseTo(12, 10);
		expect(metrics.speedRule).toBe(2);
	});

	it('counts neither a pause of two minutes in the middle of a word nor a hesitation after it', () => {
		const groups = ['salut', 'livre', 'table', 'route'];
		const plain = playRegular(groups, 1000, 3000).metrics;
		const paused = playRegular(groups, 1000, 3000, { group: 1, index: 2, ms: 120_000 }).metrics;

		expect(plain.elapsedMs).toBe(20_000);
		expect(paused.elapsedMs).toBe(20_000);
		expect(paused.correctCharsPerMinute).toBe(plain.correctCharsPerMinute);
		expect(plain.perChar['v']?.meanLatencyMs).toBe(1000);
		expect(paused.perChar['v']?.meanLatencyMs).toBeNull();
	});

	it('gives the ghost the same pace with and without a pause', () => {
		const groups = ['salut', 'livre'];
		const paused = playRegular(groups, 500, 2000, { group: 0, index: 3, ms: 90_000 });

		expect(paused.pace).toEqual(playRegular(groups, 500, 2000).pace);
		expect(paused.pace).toEqual([
			{ correctChars: 5, activeMs: 2000 },
			{ correctChars: 10, activeMs: 4000 }
		]);
	});

	it('counts the next group from the key that skipped the reward', () => {
		let state = createGame(['f', 'j'], 'retry', { at: 0 });
		state = play(state, [keyAt('f', 400), { type: 'settle' }, keyAt('x', 2000), keyAt('j', 2600)]);

		expect(state.phase).toBe('celebrating');
		expect(state.finished.map((metrics) => metrics.elapsedMs)).toEqual([400, 600]);
	});

	it('does not count a pause taken during a reward against the next group', () => {
		let state = createGame(['f', 'j'], 'retry', { at: 0 });
		state = play(state, [keyAt('f', 400), { type: 'pause', at: 500 }]);
		state = play(state, [
			{ type: 'resume', at: 90_000 },
			{ type: 'advance', at: 91_000 }
		]);
		state = play(state, [keyAt('j', 91_300)]);

		expect(exerciseMetrics(state).elapsedMs).toBe(700);
	});

	it('takes the keys again after a pause whose end is not given', () => {
		let state = createGame(['fj'], 'retry', { at: 0 });
		state = play(state, [{ type: 'pause', at: 100 }, { type: 'resume' }, keyAt('f', 300)]);

		expect(state.session.position).toBe(1);
		expect(state.session.pausedAt).toBeUndefined();
	});
});

describe('a game with a final picture', () => {
	const withFinale = () => createGame(['fj'], 'retry', { finale: true });

	it('shows the final picture after the last reward instead of completing', () => {
		const rewarded = typeText(withFinale(), 'fj');

		const state = play(rewarded, [{ type: 'advance' }]);

		expect(state.phase).toBe('finale');
		expect(state.mood).toBe('cheer');
	});

	it('shows it at the next key too, once the reward has been seen', () => {
		const rewarded = play(typeText(withFinale(), 'fj'), [{ type: 'settle' }]);

		expect(reduce(rewarded, char('x')).state.phase).toBe('finale');
	});

	it('waits for the child: keys and time do not end it', () => {
		const state = play(typeText(withFinale(), 'fj'), [{ type: 'advance' }]);

		expect(reduce(state, char('x')).state).toBe(state);
		expect(reduce(state, key('enter')).state).toBe(state);
		expect(reduce(state, { type: 'advance' }).state).toBe(state);
		expect(reduce(state, { type: 'pause' }).state).toBe(state);
	});

	it('completes when the child goes on', () => {
		const state = play(typeText(withFinale(), 'fj'), [{ type: 'advance' }]);

		const step = reduce(state, { type: 'finish' });

		expect(step.state.phase).toBe('complete');
		expect(exerciseMetrics(step.state).totalKeystrokes).toBe(2);
	});

	it('cannot be skipped before the last reward', () => {
		const typing = withFinale();

		expect(reduce(typing, { type: 'finish' }).state).toBe(typing);
	});
});

describe('pause', () => {
	it('ignores the keys until the child resumes', () => {
		let state = reduce(createGame(['fj'], 'retry'), { type: 'pause' }).state;
		expect(state.paused).toBe(true);

		state = play(state, [char('f')]);
		expect(state.session.position).toBe(0);

		state = play(state, [{ type: 'resume' }, char('f')]);
		expect(state.paused).toBe(false);
		expect(state.session.position).toBe(1);
	});

	it('loses nothing: the position and the mistake are kept', () => {
		let state = typeText(createGame(['fjd'], 'retry'), 'f');
		state = play(state, [char('x')]);

		const paused = play(state, [{ type: 'pause' }, { type: 'resume' }]);

		expect(paused.session.position).toBe(1);
		expect(paused.errorIndex).toBe(1);
	});

	it('is idempotent', () => {
		const paused = reduce(createGame(['fj'], 'retry'), { type: 'pause' }).state;

		expect(reduce(paused, { type: 'pause' }).state).toBe(paused);
		const running = createGame(['fj'], 'retry');
		expect(reduce(running, { type: 'resume' }).state).toBe(running);
	});
});

describe('determinism', () => {
	it('gives the same state for the same keys', () => {
		const actions = [char('f'), char('x'), char('j'), { type: 'advance' } as const];

		const first = play(createGame(['fj', 'jf'], 'retry'), actions);
		const second = play(createGame(['fj', 'jf'], 'retry'), actions);

		expect(second).toEqual(first);
	});
});

describe('a word typed from memory', () => {
	const HIDE = { kind: 'hide' } as const;
	const begin = () => createGame(['fj', 'jfj'], 'retry', { charIndex, prompts: [null, HIDE] });
	const second = () => play(typeText(begin(), 'fj'), [{ type: 'advance' }]);

	it('hides only the group that asks for it, once its first letter is typed', () => {
		expect(typeText(begin(), 'f').session.recall).toBeUndefined();
		expect(second().session.recall).toBe('text');
		expect(typeText(second(), 'j').session.recall).toBe('nothing');
	});

	it('shows the letter expected or the word, and changes nothing in a group to copy', () => {
		const typed = typeText(second(), 'j');
		expect(play(typed, [{ type: 'show-letter' }]).session.recall).toBe('letter');
		expect(play(typed, [{ type: 'show-text' }]).session.recall).toBe('text');
		const copied = typeText(begin(), 'f');
		expect(play(copied, [{ type: 'show-letter' }, { type: 'show-text' }])).toBe(copied);
	});

	it('does not write the key of a forgotten letter again, and keeps the accuracy', () => {
		const done = play(typeText(second(), 'j'), [char('x'), char('f'), char('j')]);
		expect(done.missedChars).toEqual([]);
		expect(exerciseMetrics(done)).toMatchObject({ accuracy: 100, errorCount: 0 });
	});

	it('shows the word again after a pause', () => {
		const paused = play(typeText(second(), 'j'), [{ type: 'pause' }]);
		expect(play(paused, [{ type: 'show-letter' }]).session.recall).toBe('nothing');
		expect(play(paused, [{ type: 'resume' }]).session.recall).toBe('text');
	});

	it('hides nothing any more once turned off, in this group and the next ones', () => {
		const off = play(begin(), [{ type: 'stop-hiding' }]);
		expect(play(typeText(off, 'fj'), [{ type: 'advance' }]).session.recall).toBeUndefined();
		const during = play(typeText(second(), 'j'), [{ type: 'stop-hiding' }]);
		expect(during.session.recall).toBeUndefined();
		expect(during.session.position).toBe(1);
		expect(play(during, [{ type: 'stop-hiding' }])).toBe(during);
	});
});

describe('a group whose answer the child picks', () => {
	const answers = ['des skis', 'jus'].map((text) => ({
		text,
		reaction: `re ${text}`,
		mood: 'delighted' as const
	}));
	const game = (policy: 'retry' | 'backspace' = 'retry') =>
		createGame(['fj', 'des skis', 'dk'], policy, {
			prompts: [null, { kind: 'choice', question: 'Quoi ?', answers }, { kind: 'hide' }]
		});
	const asked = (policy?: 'retry' | 'backspace') =>
		play(typeText(game(policy), 'fj'), [{ type: 'advance' }]);

	it('takes the answer picked as its text, kept to the end', () => {
		const picked = typeText(asked(), 'j');
		expect(picked.groups).toEqual(['fj', 'jus', 'dk']);
		const done = typeText(picked, 'us');
		expect(done.phase).toBe('celebrating');
		expect(done.groups).toEqual(['fj', 'jus', 'dk']);
		expect(done.finished.at(-1)).toMatchObject({ accuracy: 100, totalKeystrokes: 3 });
	});

	it.each(['retry', 'backspace'] as const)(
		'does not count, show nor sound a key that starts no answer (%s)',
		(policy) => {
			const state = asked(policy);
			expect(typeText(state, 'x')).toBe(state);
		}
	);

	it('stays a question after a pause, and once words no longer hide', () => {
		const paused = play(asked(), [{ type: 'pause' }, { type: 'resume' }, { type: 'stop-hiding' }]);
		expect(paused.session.choice?.chosen).toBeNull();
		expect(paused.prompts.map((prompt) => prompt?.kind ?? null)).toEqual([null, 'choice', null]);
		expect(typeText(paused, 'j').groups[1]).toBe('jus');
	});
});
