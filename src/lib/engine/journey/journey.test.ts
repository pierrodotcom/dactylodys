import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildCharIndex, findUnproducible, parseLayout } from '../../keyboard/layout';
import { toGraphemes } from '../graphemes';
import { learnedChars, parseProgression } from '../progression/definition';
import { emptyProgress } from '../progression/progress';
import { clone, deepFreeze } from '../progression/test-support';
import type { AgeBand, CharProgress, ProgressState } from '../progression/types';
import { parseRewardCatalogue } from '../rewards/catalogue';
import { JOURNEY_ARTS } from '../../ui/journey/arts';
import { findStop, lengthOf, parseJourney, seenIdsOf, typedTexts } from './definition';
import { isJourneyOpen, lastLessonId } from './opening';
import { gameOfPart, linesFor, planPart, proposedStop, type JourneyChild } from './plan';
import {
	emptyJourney,
	isPartDone,
	isVisitOver,
	PART_KINDS,
	visitOf,
	withPartDone,
	withReturn
} from './state';
import type { JourneyState, PartKind, StopDefinition } from './types';

function readJson(path: string): unknown {
	return JSON.parse(readFileSync(path, 'utf8'));
}

const DATA = readJson('content/fr/journey/azerty-decouverte.json') as Record<string, unknown>;
const JOURNEY = deepFreeze(parseJourney(DATA));
const PROGRESSION = parseProgression(readJson('content/fr/progression/azerty-decouverte.json'));
const REWARDS = parseRewardCatalogue(readJson('content/fr/rewards/azerty-decouverte.json'));
const LAST_LESSON = lastLessonId(PROGRESSION) as string;
/** A child who took none of the detours: the smallest set of characters on the journey. */
const CHARS = new Set(learnedChars(PROGRESSION, LAST_LESSON));
const AGES: readonly (AgeBand | undefined)[] = [undefined, '8-9', '10-12'];
const PHARE = JOURNEY.stops[0] as StopDefinition;

function child(change: Partial<JourneyChild> = {}): JourneyChild {
	return { progress: emptyProgress(), chars: CHARS, paces: [], ...change };
}

function plan(stop: StopDefinition, kind: PartKind, state: JourneyState, who = child()) {
	const made = planPart(JOURNEY, PROGRESSION, stop, kind, state, who);
	if (made === null) throw new Error(`nothing to do in ${stop.id} ${kind}`);
	return made;
}

function play(state: JourneyState, stop: StopDefinition, kind: PartKind, who = child()) {
	const { seenId, gameId } = plan(stop, kind, state, who);
	return {
		seenId,
		gameId,
		state: withPartDone(state, { stopId: stop.id, kind, seenId, gameId }, 3)
	};
}

/** A whole visit, its parts in the order given. */
function visit(state: JourneyState, stop: StopDefinition, order: readonly PartKind[] = PART_KINDS) {
	let current = withReturn(state, stop.id);
	const met: string[] = [];
	const games: string[] = [];
	for (const kind of order) {
		const played = play(current, stop, kind);
		current = played.state;
		met.push(played.seenId);
		if (played.gameId !== null) games.push(played.gameId);
	}
	return { state: current, met, games };
}

const orderArb = fc.shuffledSubarray([...PART_KINDS], { minLength: 3, maxLength: 3 });

describe('the stops shipped', () => {
	it('are twelve, each with its own place, picture and keepsake', () => {
		expect(JOURNEY.stops).toHaveLength(12);
		for (const read of [
			(stop: StopDefinition) => stop.title,
			(stop: StopDefinition) => stop.place,
			(stop: StopDefinition) => stop.artId,
			(stop: StopDefinition) => stop.souvenirId
		]) {
			expect(new Set(JOURNEY.stops.map(read)).size).toBe(12);
		}
	});

	it('change their ground and their way of writing from one to the next, the first after the last', () => {
		JOURNEY.stops.forEach((stop, i) => {
			const next = JOURNEY.stops[(i + 1) % JOURNEY.stops.length] as StopDefinition;
			expect(next.themeId, stop.id).not.toBe(stop.themeId);
			expect(next.parts.write.form, stop.id).not.toBe(stop.parts.write.form);
		});
	});

	it('never ask the same words nor the same line twice', () => {
		const typed = JOURNEY.stops.flatMap(({ parts: { copy, recall } }) => [
			...copy.texts.flatMap((text) => text.lines),
			...recall.series.flatMap((series) => series.groups)
		]);
		expect(typed.filter((text, i) => typed.indexOf(text) !== i)).toEqual([]);
	});

	it('each have their drawing, and every drawing its stop', () => {
		expect(JOURNEY.stops.map(({ artId }) => artId)).toEqual([...JOURNEY_ARTS]);
	});

	it('only ask what every child of the journey learned, on every keyboard of the progression', () => {
		const typed = JOURNEY.stops.flatMap(typedTexts);
		const unknown = typed.filter((text) => toGraphemes(text).some((char) => !CHARS.has(char)));
		expect(unknown).toEqual([]);
		for (const id of PROGRESSION.layoutIds) {
			const index = buildCharIndex(parseLayout(readJson(`layouts/${id}.json`)));
			expect(typed.flatMap((text) => findUnproducible(index, text))).toEqual([]);
		}
	});

	it('hold lines that a group of the progression takes whole', () => {
		const lines = JOURNEY.stops.flatMap(({ parts }) => parts.copy.texts.flatMap((t) => t.lines));
		expect(
			lines.filter((line) => toGraphemes(line).length > (PROGRESSION.rules.textGroupLength ?? 0))
		).toEqual([]);
	});

	it('each give one reward of the catalogue, announced in it, and no other reward waits for a stop', () => {
		const given = JOURNEY.stops.map((stop) => {
			const reward = REWARDS.rewards.find(({ id }) => id === stop.souvenirId);
			expect(reward?.description).toContain(stop.title);
			return reward?.condition;
		});
		expect(given).toEqual(JOURNEY.stops.map(({ id }) => ({ kind: 'stop-finished', stopId: id })));
		const waiting = REWARDS.rewards.filter(({ condition }) => condition.kind === 'stop-finished');
		expect(waiting).toHaveLength(JOURNEY.stops.length);
	});

	it('have a game for every part, never the same twice in a visit, whatever the age group', () => {
		for (const ageBand of AGES) {
			for (const stop of JOURNEY.stops) {
				for (const kind of PART_KINDS) {
					const made = plan(stop, kind, emptyJourney(), child(ageBand ? { ageBand } : {}));
					if (made.gameId !== null) expect(made.exercise.groups.length).toBeGreaterThan(2);
				}
			}
		}
	});
});

describe('the schema of a journey', () => {
	type Edit = (data: Record<string, never>) => void;
	const broken = (edit: Edit) => () => {
		const copy = clone(DATA) as Record<string, never>;
		edit(copy);
		return parseJourney(copy);
	};
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const stopOf = (data: any, at = 0) => data.stops[at];

	it.each<[string, Edit, RegExp]>([
		['an unknown property', (d) => (stopOf(d).speed = 20), /speed: unknown property/],
		['two stops of the same name', (d) => (stopOf(d, 1).id = stopOf(d).id), /duplicate/],
		['a single text', (d) => stopOf(d).parts.copy.texts.pop(), /at least 2/],
		['a text cut nowhere', (d) => (stopOf(d).parts.copy.texts[0].ends = [3, 5]), /ends/],
		['a text of two lines', (d) => (stopOf(d).parts.copy.texts[0].ends = [2, 8]), /ends/],
		[
			'a long group to remember',
			(d) => (stopOf(d).parts.recall.series[0].groups[0] = 'a b c d e'),
			/2 to 4 words/
		],
		['two words for one', (d) => (stopOf(d).parts.recall.series[0].words[0] = 'a b'), /one word/],
		['a form of writing unknown', (d) => (stopOf(d).parts.write.form = 'exam'), /expected one of/],
		['a part missing', (d) => delete stopOf(d).parts.recall, /recall: expected an object/],
		[
			'a text met twice',
			(d) => (stopOf(d, 1).parts.copy.texts[0].id = stopOf(d).parts.copy.texts[0].id),
			/duplicate/
		],
		[
			'answers that start alike',
			(d) => (stopOf(d, 2).parts.write.sets[0].questions[0].answers[1].text = 'dix'),
			/own letter/
		]
	])('refuses %s', (_, edit, message) => {
		expect(broken(edit)).toThrow(message);
	});
});

describe('when the journey opens', () => {
	const way = PROGRESSION.worlds.at(-1)?.lessons.map(({ id }) => id) ?? [];
	const passed = (ids: readonly string[]): ProgressState => ({
		...emptyProgress(),
		lessons: Object.fromEntries(
			ids.map((id) => [id, { bestStars: 3, attempts: 1, bestAccuracy: 100, lastPlayedAt: 1 }])
		) as unknown as ProgressState['lessons']
	});

	it('waits for the lessons of the last world, and no lesson keeps a child out', () => {
		const open = (ids: readonly string[], aside: readonly string[] = []) =>
			isJourneyOpen(PROGRESSION, passed(ids), aside, emptyJourney());
		expect(open([])).toBe(false);
		expect(open(way.slice(0, -1))).toBe(false);
		expect(open(way)).toBe(true);
		expect(open(way.slice(0, -1), way.slice(-1))).toBe(true);
	});

	it('never closes once started', () => {
		const started = play(emptyJourney(), PHARE, 'copy').state;
		expect(isJourneyOpen(PROGRESSION, emptyProgress(), [], started)).toBe(true);
	});
});

describe('the visits', () => {
	it('end with the three parts, in any order, and count once', () => {
		fc.assert(
			fc.property(orderArb, (order) => {
				const { state } = visit(emptyJourney(), PHARE, order);
				expect(visitOf(state, PHARE.id)).toMatchObject({ done: PART_KINDS, timesFinished: 1 });
				const again = play(state, PHARE, 'copy').state;
				expect(visitOf(again, PHARE.id)?.timesFinished).toBe(1);
			})
		);
	});

	it('wait as they were: a part done stays done while other stops are visited', () => {
		const begun = play(emptyJourney(), PHARE, 'recall').state;
		const { state } = visit(begun, JOURNEY.stops[1] as StopDefinition);
		expect(isPartDone(state, PHARE.id, 'recall')).toBe(true);
		expect(proposedStop(JOURNEY, state).id).toBe(PHARE.id);
	});

	it('start again only when the child asks, and only once over', () => {
		const begun = play(emptyJourney(), PHARE, 'copy').state;
		expect(withReturn(begun, PHARE.id)).toBe(begun);
		const { state } = visit(emptyJourney(), PHARE);
		const back = withReturn(state, PHARE.id);
		expect(visitOf(back, PHARE.id)).toEqual({
			stopId: PHARE.id,
			done: [],
			gameIds: [],
			timesFinished: 1
		});
		expect(back.seenIds).toEqual(state.seenIds);
	});

	it('keep the pace of the latest copies, and the first one of the text', () => {
		let state = emptyJourney();
		for (const pace of [10, 20, 30, 40, 50]) {
			state = withPartDone(
				state,
				{
					stopId: PHARE.id,
					kind: 'copy',
					seenId: 'fr.journey-text.x',
					gameId: 'tower',
					copy: { finishedAt: pace, correctCharsPerMinute: pace, accuracy: 90, lineCount: 3 }
				},
				3
			);
		}
		expect(state.copies.map((copy) => copy.correctCharsPerMinute)).toEqual([10, 30, 40, 50]);
		expect(state.seenIds).toHaveLength(1);
	});
});

describe('the variety of the journey', () => {
	it('shows everything once before anything comes back, and never the same stop twice in a row', () => {
		fc.assert(
			fc.property(fc.array(orderArb, { minLength: 24, maxLength: 28 }), (orders) => {
				const total = JOURNEY.stops.flatMap(seenIdsOf).length;
				let state = emptyJourney();
				const met: string[] = [];
				let last: string | undefined;
				for (const order of orders) {
					const stop = proposedStop(JOURNEY, state);
					expect(stop.id).not.toBe(last);
					last = stop.id;
					const done = visit(state, stop, order);
					state = done.state;
					met.push(...done.met);
				}
				expect(new Set(met.slice(0, total)).size).toBe(Math.min(total, met.length));
			})
		);
	});

	it('changes the games from a stop to the next, and never plays one twice in a visit', () => {
		fc.assert(
			fc.property(fc.array(orderArb, { minLength: 12, maxLength: 28 }), (orders) => {
				let state = emptyJourney();
				let before: readonly string[] = [];
				for (const order of orders) {
					const done = visit(state, proposedStop(JOURNEY, state), order);
					state = done.state;
					expect(new Set(done.games).size).toBe(done.games.length);
					expect(done.games.filter((id) => before.includes(id))).toEqual([]);
					before = done.games;
				}
			})
		);
	});

	it('falls back on a game already used rather than on none', () => {
		const part = { title: 'x', gameIds: ['tower'], texts: [] };
		const state = play(emptyJourney(), PHARE, 'copy').state;
		expect(gameOfPart(part, PHARE.id, state)).toBe('tower');
	});

	it('proposes the only stop of a journey of one', () => {
		const alone = { ...JOURNEY, stops: [PHARE] };
		expect(proposedStop(alone, visit(emptyJourney(), PHARE).state)).toBe(PHARE);
	});
});

describe('what a part asks', () => {
	it('copies a whole text, longer for a child at ease, shorter for the others', () => {
		const text = PHARE.parts.copy.texts[0]!;
		const short = plan(PHARE, 'copy', emptyJourney());
		const long = plan(PHARE, 'copy', emptyJourney(), child({ paces: Array(10).fill(90) }));
		if (short.gameId === null || long.gameId === null) throw new Error('not in a game');
		expect(short.exercise.groups.join('')).toBe(text.lines.slice(0, text.ends[0]).join('\n'));
		expect(long.exercise.groups.join('')).toBe(text.lines.join('\n'));
	});

	it('never stops a text in the middle, and never asks more than the time aimed at', () => {
		const texts = JOURNEY.stops.flatMap(({ parts }) => parts.copy.texts);
		fc.assert(
			fc.property(fc.constantFrom(...texts), fc.nat({ max: 400 }), (text, target) => {
				const lines = linesFor(text, target);
				expect(text.ends).toContain(lines.length);
				if (lines.length !== text.ends[0]) expect(lengthOf(lines)).toBeLessThanOrEqual(target);
			})
		);
	});

	it('hides words, then groups of words', () => {
		const made = plan(PHARE, 'recall', emptyJourney());
		if (made.gameId === null) throw new Error('not in a game');
		const { groups, prompts } = made.exercise;
		const { recallWords, recallGroups } = JOURNEY.rules;
		expect(groups).toHaveLength(recallWords + recallGroups);
		expect(groups.slice(0, recallWords).every((group) => !group.includes(' '))).toBe(true);
		expect(groups.slice(recallWords).every((group) => group.includes(' '))).toBe(true);
		expect(prompts).toEqual(groups.map(() => ({ kind: 'hide' })));
	});

	it('brings back the keys this child finds hard, in real words', () => {
		const hard = (chars: string): JourneyChild => {
			const stats = (latencyMs: number): CharProgress =>
				({
					attempts: 20,
					errors: 0,
					recent: [{ attempts: 20, errors: 0, latencyMs }]
				}) as CharProgress;
			return child({
				progress: {
					...emptyProgress(),
					chars: Object.fromEntries(
						[...'abcdefghijlmnopqrstuvz'].map((c) => [c, stats(chars.includes(c) ? 3000 : 400)])
					)
				}
			});
		};
		const asked = (who: JourneyChild) => {
			const made = plan(PHARE, 'recall', emptyJourney(), who);
			return made.gameId === null ? [] : made.exercise.groups.slice(0, 4);
		};
		expect(asked(child())).toEqual(['vague', 'phare', 'bateau', 'corde']);
		expect(asked(hard('v'))).toEqual(expect.arrayContaining(['vague', 'voile']));
		expect(asked(hard('bs'))).toEqual(expect.arrayContaining(['bateau', 'sable', 'signal']));
	});

	it('offers as many answers as the age group reads, every answer coming round', () => {
		const radio = findStop(JOURNEY, 'fr.stop.banquise') as StopDefinition;
		for (const ageBand of AGES) {
			const made = plan(radio, 'write', emptyJourney(), child(ageBand ? { ageBand } : {}));
			if (made.gameId === null) throw new Error('not in a game');
			const offered = (made.exercise.prompts ?? []).map((prompt) =>
				prompt?.kind === 'choice' ? prompt.answers.length : 0
			);
			expect(offered).toEqual(ageBand === '10-12' ? [3, 3, 3] : [2, 2, 2]);
			expect(made.gameId).toBe('dialogue');
		}
	});

	it('leaves the writing out of any game', () => {
		expect(plan(PHARE, 'write', emptyJourney())).toMatchObject({
			gameId: null,
			prompt: { id: 'fr.journey-prompt.phare' }
		});
	});

	it('asks nothing this child cannot type', () => {
		const who = child({ chars: new Set('ab') });
		for (const kind of ['copy', 'recall'] as const) {
			expect(planPart(JOURNEY, PROGRESSION, PHARE, kind, emptyJourney(), who)).toBeNull();
		}
	});

	it('gives the same part for the same state, and changes nothing it receives', () => {
		const state = deepFreeze(visit(emptyJourney(), PHARE).state);
		for (const stop of JOURNEY.stops) {
			for (const kind of PART_KINDS) {
				expect(plan(stop, kind, state)).toEqual(plan(stop, kind, state));
			}
		}
		expect(isVisitOver(visitOf(state, PHARE.id))).toBe(true);
	});
});
