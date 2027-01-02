import { copyingPace, type CopyingPace } from './journey/notebook';
import type { JourneyCopy, JourneyRules } from './journey/types';
import { toGraphemes } from './graphemes';
import { computeMetrics } from './metrics';
import type { ReviewStatus } from './progression/types';
import type { SessionState } from './types';

/*
 * One minute of copying a text at the keyboard, started by the adult: the same task as the minute of
 * copying by hand, so that the two speeds compare.
 */

/** `<language>.minute-text.<slug>`: a text to copy in one go, without Enter. */
export interface MinuteText {
	readonly id: string;
	readonly text: string;
	readonly review: ReviewStatus;
}

export interface MinuteTextBank {
	readonly schemaVersion: 1;
	readonly id: string;
	readonly locale: string;
	readonly texts: readonly MinuteText[];
}

/** What the profile keeps of a minute of copying: never what was typed. */
export interface KeyboardSample {
	readonly measuredAt: number;
	readonly textId: string;
	readonly wordsPerMinute: number;
	/** 0 to 100. */
	readonly accuracy: number;
}

const ID_PATTERN = /^[a-z]{2}\.minute-text\.[a-z0-9]+(-[a-z0-9]+)*$/;
const CONTROL_PATTERN = /\p{Cc}/u;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseText(raw: unknown, path: string): MinuteText {
	const { id, text, review } = isRecord(raw) ? raw : {};
	if (typeof id !== 'string' || !ID_PATTERN.test(id)) {
		throw new TypeError(`${path}.id: expected <language>.minute-text.<slug>`);
	}
	if (
		typeof text !== 'string' ||
		text === '' ||
		text !== text.trim().normalize('NFC') ||
		CONTROL_PATTERN.test(text)
	) {
		throw new TypeError(`${path}.text: expected a text on one line`);
	}
	if (review !== 'agent' && review !== 'human') {
		throw new TypeError(`${path}.review: expected agent or human`);
	}
	return { id, text, review };
}

export function parseMinuteTexts(data: unknown): MinuteTextBank {
	const { schemaVersion, id, locale, texts } = isRecord(data) ? data : {};
	if (schemaVersion !== 1 || typeof id !== 'string' || typeof locale !== 'string') {
		throw new TypeError('minute texts: expected a schema version, an id and a locale');
	}
	if (!Array.isArray(texts) || texts.length === 0) {
		throw new TypeError('minute texts: expected at least one text');
	}
	const parsed = texts.map((raw, index) => parseText(raw, `texts[${index}]`));
	if (new Set(parsed.map((entry) => entry.id)).size !== parsed.length) {
		throw new TypeError('minute texts: an id appears twice');
	}
	return { schemaVersion, id, locale, texts: parsed };
}

/**
 * The text of the next measure, among those written with the characters the child learned: one never
 * copied, the hardest first (the last of the bank), else the one copied the longest ago. `null` when
 * the child does not know enough keys yet.
 */
export function nextMinuteText(
	{ texts }: Pick<MinuteTextBank, 'texts'>,
	learned: Iterable<string>,
	samples: readonly KeyboardSample[]
): MinuteText | null {
	const known = new Set(learned);
	const lastUse = ({ id }: MinuteText) => samples.findLastIndex(({ textId }) => textId === id);
	return (
		texts
			.filter(({ text }) => toGraphemes(text).every((char) => known.has(char)))
			.toReversed()
			.sort((first, second) => lastUse(first) - lastUse(second))[0] ?? null
	);
}

/** The speed and the accuracy of a copy. */
export interface MinuteReading {
	readonly wordsPerMinute: number;
	readonly accuracy: number;
}

/**
 * What was copied in `limitMs` from the first key on, as the pen starts the minute by hand; a text
 * finished before that counts the time it took. `null` when no right character was typed.
 */
export function readMinute(session: SessionState, limitMs: number): MinuteReading | null {
	if (session.startedAt === null) return null;
	const end = session.startedAt + limitMs;
	const { wordsPerMinute, accuracy } = computeMetrics(session, end);
	return wordsPerMinute > 0 ? { wordsPerMinute, accuracy } : null;
}

/** How the child copies a true text at the keyboard, and where it was read. */
export type TextPace =
	| (MinuteReading & { readonly source: 'minute'; readonly measuredAt: number })
	| (CopyingPace & { readonly source: 'journey' });

/**
 * The one speed at the keyboard that compares with the hand, wherever it is shown: the last minute of
 * copying once there is one, else the new texts of the journey; `null` before either.
 */
export function textPace(
	samples: readonly KeyboardSample[],
	copies: readonly JourneyCopy[],
	rules: Pick<JourneyRules, 'freshAfterCopies' | 'paceCopies'>
): TextPace | null {
	const last = samples.at(-1);
	if (last !== undefined) {
		const { wordsPerMinute, accuracy, measuredAt } = last;
		return { source: 'minute', wordsPerMinute, accuracy, measuredAt };
	}
	const pace = copyingPace(copies, rules);
	return pace === null ? null : { source: 'journey', ...pace };
}
