import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { learnedChars, parseProgression } from '../progression/definition';
import { emptyProgress } from '../progression/progress';
import { parseJourney } from './definition';
import { copyingPace, freshCopies, keptCopiesOf, notebookPages } from './notebook';
import { lastLessonId } from './opening';
import { planCopyAgain, type JourneyChild } from './plan';
import { emptyJourney, withPartDone } from './state';
import type { JourneyCopy } from './types';

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const JOURNEY = parseJourney(readJson('content/fr/journey/azerty-decouverte.json'));
const PROGRESSION = parseProgression(readJson('content/fr/progression/azerty-decouverte.json'));
const TEXTS = JOURNEY.stops.flatMap(({ parts }) => parts.copy.texts);
const [A, B] = TEXTS.map(({ id }) => id) as [string, string];

const copyOf = (textId: string, pace = 50, change: Partial<JourneyCopy> = {}): JourneyCopy => ({
	textId,
	finishedAt: 1,
	correctCharsPerMinute: pace,
	accuracy: 90,
	lineCount: 3,
	...change
});
const copiesArb = fc
	.array(fc.constantFrom(...TEXTS.map(({ id }) => id)), { maxLength: 120 })
	.map((ids) => ids.map((id, i) => copyOf(id, i + 1)));

describe('what is kept of the copies', () => {
	it('is the latest ones, and the first and the last of every text, in their order', () => {
		fc.assert(
			fc.property(copiesArb, fc.integer({ min: 1, max: 40 }), (copies, count) => {
				const kept = keptCopiesOf(copies, count);
				expect(kept.slice(-count)).toEqual(copies.slice(-count));
				expect(kept).toEqual(copies.filter((copy) => kept.includes(copy)));
				expect(kept.length).toBeLessThanOrEqual(count + 2 * TEXTS.length);
				expect(notebookPages(JOURNEY, kept)).toEqual(notebookPages(JOURNEY, copies));
			})
		);
	});

	it('gives the same whether it is cut at every copy or once', () => {
		fc.assert(
			fc.property(copiesArb, (copies) => {
				const cut = copies.reduce<JourneyCopy[]>(
					(kept, copy) => keptCopiesOf([...kept, copy], 30),
					[]
				);
				expect(notebookPages(JOURNEY, cut)).toEqual(notebookPages(JOURNEY, copies));
				expect(copyingPace(cut.slice(-30), JOURNEY.rules)).toEqual(
					copyingPace(copies.slice(-30), JOURNEY.rules)
				);
			})
		);
	});
});

describe('the pages of the notebook', () => {
	it('hold each text once, as it was copied, its first copy beside once it was done again', () => {
		const pages = notebookPages(JOURNEY, [
			copyOf(A, 30, { lineCount: 3 }),
			copyOf(B, 40),
			copyOf(A, 45),
			copyOf(A, 60, { lineCount: 8 })
		]);
		expect(pages.map(({ text }) => text.id)).toEqual([A, B]);
		expect(pages[0]?.first?.lines).toHaveLength(3);
		expect(pages[0]?.latest).toMatchObject({ correctCharsPerMinute: 60 });
		expect(pages[0]?.latest.lines).toHaveLength(8);
		expect(pages[1]?.first).toBeNull();
	});

	it('show the shortest copy when its length is not known, and skip a text that is gone', () => {
		const pages = notebookPages(JOURNEY, [
			copyOf('fr.journey-text.gone'),
			copyOf(A, 30, { lineCount: null })
		]);
		expect(pages).toHaveLength(1);
		expect(pages[0]?.latest.lines).toHaveLength(TEXTS[0]?.ends[0] ?? 0);
	});
});

describe('the pace of a new text', () => {
	const rules = { freshAfterCopies: 2, paceCopies: 3 };

	it('leaves out a text done again at once, and takes it back after others', () => {
		const ids = [A, A, 'x', A, 'y', 'z', 'w', A];
		const fresh = freshCopies(
			ids.map((id, i) => copyOf(id, i)),
			rules
		);
		expect(fresh.map((copy) => copy.correctCharsPerMinute)).toEqual([0, 2, 4, 5, 6, 7]);
	});

	it('is the median of the latest ones, in words, and nothing before the first', () => {
		expect(copyingPace([], rules)).toBeNull();
		const copies = [500, 40, 60, 50].map((pace, i) => copyOf(`t${i}`, pace, { accuracy: 80 + i }));
		expect(copyingPace(copies, rules)).toEqual({ wordsPerMinute: 10, accuracy: 82, count: 3 });
		expect(copyingPace(copies.slice(1, 2), rules)).toMatchObject({ wordsPerMinute: 8, count: 1 });
	});
});

describe('a text copied once more', () => {
	const child: JourneyChild = {
		progress: emptyProgress(),
		chars: new Set(learnedChars(PROGRESSION, lastLessonId(PROGRESSION) as string)),
		paces: []
	};

	it('is the one asked for, and brings neither a stop nor a keepsake by itself', () => {
		const again = planCopyAgain(JOURNEY, PROGRESSION, B, emptyJourney(), child);
		expect(again?.stop).toBe(JOURNEY.stops[0]);
		expect(again?.plan).toMatchObject({ kind: 'copy', seenId: B });
		const over = {
			...emptyJourney(),
			visits: [
				{
					stopId: JOURNEY.stops[0]!.id,
					done: ['copy', 'recall', 'write'] as const,
					gameIds: [],
					timesFinished: 1
				}
			]
		};
		const after = withPartDone(
			over,
			{ stopId: JOURNEY.stops[0]!.id, kind: 'copy', seenId: B, gameId: 'tower' },
			30
		);
		expect(after.visits[0]?.timesFinished).toBe(1);
	});

	it('is not offered when it cannot be typed or no longer exists', () => {
		expect(planCopyAgain(JOURNEY, PROGRESSION, 'gone', emptyJourney(), child)).toBeNull();
		const few = { ...child, chars: new Set('ab') };
		expect(planCopyAgain(JOURNEY, PROGRESSION, B, emptyJourney(), few)).toBeNull();
	});
});
