import type { HandwritingSample, Profile, SessionRecord } from '$lib/state/types';
import type { AdultRules } from './adult-rules';
import { isMeasuredFromShown, wordsPerMinuteOf } from './evolution';
import { readDigits } from './gate';

/**
 * The plays the speed at the keyboard is read from, oldest first. Once enough plays are measured
 * with the current rule, only those, the most recent ones: the two rules give speeds that do not
 * compare, and a median over both would say nothing. Before that, the most recent plays as they are.
 */
export function speedSessions(
	sessions: readonly SessionRecord[],
	rules: Pick<AdultRules, 'keyboardSpeedSessions' | 'keyboardSpeedMinCurrentRule'>
): readonly SessionRecord[] {
	const count = Math.max(0, rules.keyboardSpeedSessions);
	if (count === 0) return [];
	const current = sessions.filter(isMeasuredFromShown);
	const read = current.length >= rules.keyboardSpeedMinCurrentRule ? current : sessions;
	return read.slice(-count);
}

/** The speed at the keyboard: the median of the `count` most recent plays, `null` without any. */
export function keyboardSpeed(sessions: readonly SessionRecord[], count: number): number | null {
	if (count < 1) return null;
	const speeds = sessions
		.slice(-count)
		.map(wordsPerMinuteOf)
		.sort((first, second) => first - second);
	if (speeds.length === 0) return null;
	const middle = Math.floor(speeds.length / 2);
	const upper = speeds[middle] ?? 0;
	return speeds.length % 2 === 1 ? upper : ((speeds[middle - 1] ?? upper) + upper) / 2;
}

/** The speed at the keyboard the report compares with the hand, and where it was read. */
export type KeyboardReading =
	| {
			readonly source: 'minute';
			readonly wordsPerMinute: number;
			readonly accuracy: number;
			readonly measuredAt: number;
	  }
	| { readonly source: 'plays'; readonly wordsPerMinute: number; readonly count: number };

/**
 * The last minute of copying once there is one: the same task as by hand (D-10). Else the plays,
 * which are another task: words apart, pictures in between; the page says so.
 */
export function keyboardReading(
	profile: Pick<Profile, 'keyboardSamples' | 'sessions'>,
	rules: Pick<AdultRules, 'keyboardSpeedSessions' | 'keyboardSpeedMinCurrentRule'>
): KeyboardReading | null {
	const last = profile.keyboardSamples.at(-1);
	if (last !== undefined) {
		const { wordsPerMinute, accuracy, measuredAt } = last;
		return { source: 'minute', wordsPerMinute, accuracy, measuredAt };
	}
	const read = speedSessions(profile.sessions, rules);
	const wordsPerMinute = keyboardSpeed(read, read.length);
	return wordsPerMinute === null ? null : { source: 'plays', wordsPerMinute, count: read.length };
}

/** The handwriting speed measured last, `null` before the first measure. */
export function latestHandwriting(samples: readonly HandwritingSample[]): HandwritingSample | null {
	return samples.at(-1) ?? null;
}

/**
 * Where the child stands against the personal target, to beat the handwriting speed:
 * `no-measure` without a handwriting speed, `no-play` without a play, then `below` or `reached`.
 */
export type TargetStatus = 'no-measure' | 'no-play' | 'below' | 'reached';

export function targetStatus(keyboard: number | null, handwriting: number | null): TargetStatus {
	if (handwriting === null) return 'no-measure';
	if (keyboard === null) return 'no-play';
	return keyboard >= handwriting ? 'reached' : 'below';
}

/** The words the adult counted, a whole number within the limits; `null` for anything else. */
export function readHandwritingWords(text: string, min: number, max: number): number | null {
	const words = readDigits(text);
	return words !== null && words >= min && words <= max ? words : null;
}

/** The profile with one more handwriting speed, after the others. */
export function withHandwritingSample(profile: Profile, sample: HandwritingSample): Profile {
	if (!Number.isSafeInteger(sample.measuredAt) || sample.measuredAt < 0) {
		throw new RangeError('measuredAt must be a timestamp');
	}
	if (!Number.isFinite(sample.wordsPerMinute) || sample.wordsPerMinute <= 0) {
		throw new RangeError('wordsPerMinute must be a positive number');
	}
	return { ...profile, handwritingSamples: [...profile.handwritingSamples, sample] };
}
