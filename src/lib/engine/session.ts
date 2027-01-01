import type { NormalizedKeystroke } from '../keyboard/types';
import { matchingOption, parseOptions } from './choice';
import { toGraphemes } from './graphemes';
import { countsAs } from './typed-equivalents';
import type {
	KeystrokeRecord,
	SessionEvent,
	SessionSetup,
	SessionStart,
	SessionState,
	SessionStep
} from './types';

const LINE_BREAK = '\n';
const CONTROL_PATTERN = /\p{Cc}/u;

export function createSession(text: string, options: SessionSetup = {}): SessionState {
	const target = toGraphemes(text);
	if (target.length === 0) {
		throw new RangeError('Session text must not be empty');
	}
	const { start, shownAt, hides, choices } = options;
	if (start !== undefined) checkStart(target, start);
	if (start !== undefined && choices !== undefined) {
		throw new RangeError('A text to pick cannot arrive begun');
	}
	return {
		target,
		position: start?.typed ?? 0,
		pending: start === undefined ? [] : start.pending.map((char) => char.normalize('NFC')),
		startedAt: null,
		endedAt: null,
		records: [],
		// Mistakes already written can only be erased: the group asks for Backspace, whatever the setting.
		options: { errorPolicy: start === undefined ? (options.errorPolicy ?? 'retry') : 'backspace' },
		...(shownAt === undefined ? {} : { shownAt }),
		...(hides ? { recall: 'text' as const } : {}),
		...(choices === undefined
			? {}
			: { choice: { options: parseOptions(target, choices), chosen: null } })
	};
}

/**
 * The group stops being typed at `at` (pause of the game, hidden page): the time until
 * `resumeSession` is not counted, and no keystroke is taken meanwhile. Nothing to do for a group
 * already paused or finished.
 */
export function pauseSession(state: SessionState, at: number): SessionState {
	if (state.endedAt !== null || state.pausedAt !== undefined) return state;
	return { ...state, pausedAt: at };
}

/** The group is typed again from `at`. Nothing to do for a group that is not paused. */
export function resumeSession(state: SessionState, at: number): SessionState {
	const { pausedAt, ...rest } = state;
	if (pausedAt === undefined) return state;
	const pause = { from: pausedAt, to: Math.max(pausedAt, at) };
	return { ...rest, pauses: [...(state.pauses ?? []), pause] };
}

/** Shows the whole text again, until the next right character. Nothing to do for a text to copy. */
export function showText(state: SessionState): SessionState {
	return state.recall === undefined || state.recall === 'text'
		? state
		: { ...state, recall: 'text' };
}

/** Shows the character expected while it is hidden. */
export function showLetter(state: SessionState): SessionState {
	return state.recall === 'nothing' ? { ...state, recall: 'letter' } : state;
}

/** The rest of the text is copied: nothing hides any more. */
export function stopHiding(state: SessionState): SessionState {
	const { recall, ...rest } = state;
	return recall === undefined ? state : rest;
}

function checkStart(target: readonly string[], start: SessionStart): void {
	const { typed, pending } = start;
	if (!Number.isSafeInteger(typed) || typed < 0 || typed >= target.length) {
		throw new RangeError('A session start must leave at least one grapheme to type');
	}
	if (pending.length === 0) {
		throw new RangeError('A session start needs at least one wrong character to erase');
	}
	for (const char of pending) {
		const graphemes = toGraphemes(char);
		if (graphemes.length !== 1 || graphemes[0] === LINE_BREAK || CONTROL_PATTERN.test(char)) {
			throw new RangeError('A wrong character of a session start must be one printable grapheme');
		}
	}
	if (pending[0]?.normalize('NFC') === target[typed]) {
		throw new RangeError(
			'The first wrong character of a session start must not be the expected one'
		);
	}
}

export function isComplete(state: SessionState): boolean {
	return state.endedAt !== null;
}

export function applyKeystroke(state: SessionState, keystroke: NormalizedKeystroke): SessionStep {
	if (state.endedAt !== null || state.pausedAt !== undefined) {
		return ignored(state);
	}
	if (keystroke.kind === 'backspace') {
		return applyBackspace(state, keystroke);
	}
	const typed = typedCharacter(keystroke);
	if (typed === null) {
		return ignored(state);
	}
	const picked = pick(state, typed);
	return picked === null ? ignored(state) : applyCharacter(picked, keystroke, typed);
}

/**
 * The state once the character has picked its text, the same when there is nothing to pick; `null`
 * for a character that starts none of the texts: it is not a mistake, nothing was expected.
 */
function pick(state: SessionState, typed: string): SessionState | null {
	const { choice } = state;
	if (choice === undefined || choice.chosen !== null) return state;
	const chosen = matchingOption(choice.options, typed);
	const target = choice.options[chosen];
	return target === undefined ? null : { ...state, target, choice: { ...choice, chosen } };
}

function ignored(state: SessionState): SessionStep {
	return { state, events: [] };
}

function typedCharacter(keystroke: NormalizedKeystroke): string | null {
	if (keystroke.kind === 'enter') {
		return '\n';
	}
	if (keystroke.char === null || keystroke.char === '') {
		return null;
	}
	return keystroke.char.normalize('NFC');
}

function applyCharacter(
	state: SessionState,
	keystroke: NormalizedKeystroke,
	typed: string
): SessionStep {
	const expected = state.target[state.position];
	if (expected === undefined) {
		return ignored(state);
	}
	const waitingForErase = state.options.errorPolicy === 'backspace' && state.pending.length > 0;
	const correct = !waitingForErase && countsAs(typed, expected);
	const record: KeystrokeRecord = {
		targetIndex: state.position,
		expected,
		typed,
		kind: keystroke.kind,
		correct,
		code: keystroke.code,
		timestamp: keystroke.timestamp,
		// One mistake, one error: what is typed before it is erased is written, not counted again.
		...(waitingForErase ? { overMistake: true as const } : {}),
		...(!correct && !waitingForErase && state.recall === 'nothing'
			? { forgotten: true as const }
			: {})
	};
	const startedAt = state.startedAt ?? keystroke.timestamp;
	const records = [...state.records, record];

	if (!correct) {
		const pending =
			state.options.errorPolicy === 'backspace' ? [...state.pending, typed] : state.pending;
		const event: SessionEvent = {
			type: 'error',
			index: state.position + state.pending.length,
			expected,
			typed
		};
		return {
			state: { ...showLetter(state), pending, startedAt, records },
			events: [event]
		};
	}

	const position = state.position + 1;
	const events: SessionEvent[] = [{ type: 'correct', index: state.position, char: expected }];
	let endedAt: number | null = null;
	if (position === state.target.length) {
		endedAt = keystroke.timestamp;
		events.push({ type: 'completed', endedAt });
	}
	const recall = state.recall === undefined ? {} : { recall: 'nothing' as const };
	return { state: { ...state, position, startedAt, endedAt, records, ...recall }, events };
}

function applyBackspace(state: SessionState, keystroke: NormalizedKeystroke): SessionStep {
	const expected = state.target[state.position];
	if (
		state.options.errorPolicy !== 'backspace' ||
		state.pending.length === 0 ||
		expected === undefined
	) {
		return ignored(state);
	}
	const pending = state.pending.slice(0, -1);
	const record: KeystrokeRecord = {
		targetIndex: state.position,
		expected,
		typed: null,
		kind: 'backspace',
		correct: false,
		code: keystroke.code,
		timestamp: keystroke.timestamp
	};
	return {
		state: {
			...state,
			pending,
			startedAt: state.startedAt ?? keystroke.timestamp,
			records: [...state.records, record]
		},
		events: [{ type: 'erased', index: state.position + pending.length }]
	};
}
