import { toGraphemes } from '../graphemes';
import {
	lessonTexts,
	storyPhrases,
	textGroups,
	typableTexts,
	usablePhraseCuts,
	usableWordCuts
} from './banks';
import { LINE_BREAK, findLesson, freshChars, isDetour, learnedChars } from './definition';
import { pacedTargetLength } from './pace';
import { detourChars, isLessonPassed, recentErrorRate } from './progress';
import { repairStarts } from './repair';
import { buildPatternSuite } from './suites';
import { generateTourExercise } from './tour';
import type {
	DrillPatternRules,
	Exercise,
	ExerciseContext,
	ExerciseMix,
	LessonDefinition,
	ProgressionDefinition,
	ProgressState,
	Rng,
	WordLevel
} from './types';
import {
	capitalOf,
	capitalized,
	completedGraphemes,
	coverage,
	earlyPhraseFactor,
	inGroupOrder,
	isCapital,
	isLetterOrDigit,
	joinsGroup,
	pickPracticeWord,
	rareCharsOf,
	weakCharsOf
} from './word-practice';

const SPACE = ' ';
const MAX_ATTEMPTS = 64;
const RELAXED_AFTER_ATTEMPT = 16;
const MAX_IDENTICAL_IN_A_ROW = 2;
/** A character is reviewed by words only when two of them hold it: none comes twice in a row. */
const MIN_REVIEW_WORDS = 2;
/** What is not a letter nor a digit at the start or the end of a word of a group. */
const EDGE_MARKS_PATTERN = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
/** Times a word may come in an exercise before a group added to it is refused for holding it. */
const MAX_SAME_WORD = 2;
/** Graphemes from which a word counts for that: shorter ones (`le`, `de`, `un`) come back anyway. */
const MIN_COUNTED_WORD_LENGTH = 4;

/** The words of a group as the banks write them: without capital, nor the marks around them. */
function wordsOf(group: string): string[] {
	return group
		.split(/\s+/u)
		.map((token) => token.toLowerCase().replace(EDGE_MARKS_PATTERN, ''))
		.filter((word) => word !== '');
}

/** The lessons before this one that the child went through: the way to it, and the detours passed. */
function lessonsGoneThrough(
	progression: ProgressionDefinition,
	lessonId: string,
	progress: ProgressState | undefined
): readonly LessonDefinition[] {
	const lessons = progression.worlds.flatMap((world) => world.lessons);
	return lessons
		.slice(
			0,
			lessons.findIndex((lesson) => lesson.id === lessonId)
		)
		.filter(
			(lesson) =>
				!isDetour(lesson) ||
				(progress !== undefined && isLessonPassed(progression.rules, progress, lesson.id))
		);
}

type Genre = 'drill' | 'word' | 'phrase';

interface Item {
	readonly text: string;
	readonly graphemes: readonly string[];
	readonly weight: number;
	/** Level of a word of the bank; absent for a phrase or a word picked by hand. */
	readonly level?: WordLevel;
}

interface Reserve {
	readonly items: readonly Item[];
	readonly used: Set<string>;
}

interface Candidate {
	readonly text: string;
	readonly reserve?: Reserve;
	/** Words of the lesson or of the bank the group is made of, when it is not one of them alone. */
	readonly madeOf?: readonly string[];
}

interface Settings {
	readonly lesson: LessonDefinition;
	/** New characters a suite may hold: never a capital. */
	readonly fresh: readonly string[];
	/** Known characters a suite may hold: never a capital. */
	readonly known: readonly string[];
	readonly newCharWeight: number;
	readonly weakCharBoost: number;
	readonly errorRate: (char: string) => number;
	readonly rng: Rng;
	readonly patterns: DrillPatternRules | undefined;
	/** A suite holds a letter or a digit as soon as one is known: never marks alone. */
	readonly wantsLetter: boolean;
}

/** A whole phrase: several words, a capital first, a mark last. */
export function isWhole(graphemes: readonly string[]): boolean {
	const first = graphemes[0];
	const last = graphemes[graphemes.length - 1];
	return (
		first !== undefined &&
		last !== undefined &&
		isCapital(first) &&
		graphemes.includes(SPACE) &&
		last !== LINE_BREAK &&
		!isLetterOrDigit(last)
	);
}

export function between(min: number, max: number, rng: Rng): number {
	return min + Math.min(max - min, Math.floor(rng() * (max - min + 1)));
}

function pickWeighted<T>(items: readonly T[], weights: readonly number[], rng: Rng): T {
	const total = weights.reduce((sum, weight) => sum + weight, 0);
	let remaining = rng() * total;
	for (let i = 0; i < items.length; i++) {
		remaining -= weights[i] as number;
		if (remaining < 0) return items[i] as T;
	}
	return items[items.length - 1] as T;
}

function isAllowed(sequence: readonly string[], char: string, length: number): boolean {
	const index = sequence.length;
	// Enter ends a line: only at the end of a group, never right after a space.
	if (char === LINE_BREAK) return index === length - 1 && sequence[index - 1] !== SPACE;
	if (char === SPACE) {
		return index > 0 && index < length - 1 && sequence[index - 1] !== SPACE;
	}
	return !(
		index >= MAX_IDENTICAL_IN_A_ROW &&
		sequence[index - 1] === char &&
		sequence[index - 2] === char
	);
}

function pickChar(
	sequence: readonly string[],
	length: number,
	settings: Settings,
	relaxed: boolean
): string {
	const { fresh, known, newCharWeight, weakCharBoost, errorRate, rng } = settings;
	const allowed = (pool: readonly string[]) =>
		pool.filter((char) => isAllowed(sequence, char, length));
	const pools = relaxed
		? [allowed([...fresh, ...known])]
		: rng() < newCharWeight
			? [allowed(fresh), allowed(known)]
			: [allowed(known), allowed(fresh)];
	const pool = pools.find((candidate) => candidate.length > 0);
	if (pool === undefined) {
		throw new Error(`Lesson ${settings.lesson.id}: no character can be placed in a group`);
	}
	return pickWeighted(
		pool,
		pool.map((char) => 1 + weakCharBoost * errorRate(char)),
		rng
	);
}

function isValidSequence(sequence: readonly string[]): boolean {
	return sequence.every((char, index) => {
		if (char === LINE_BREAK) {
			return index === sequence.length - 1 && sequence[index - 1] !== SPACE;
		}
		if (char === SPACE) {
			return index > 0 && index < sequence.length - 1 && sequence[index - 1] !== SPACE;
		}
		return !(
			index >= MAX_IDENTICAL_IN_A_ROW &&
			sequence[index - 1] === char &&
			sequence[index - 2] === char
		);
	});
}

export function placeForced(
	natural: readonly string[],
	forced: readonly string[],
	rng: Rng
): string[] | undefined {
	const sequence = [...natural];
	const reserved = new Set<number>();
	for (const char of forced) {
		const index = sequence.indexOf(char);
		if (index >= 0) reserved.add(index);
	}
	const absent = forced.filter((char) => !sequence.includes(char));
	const rank = (char: string) => (char === LINE_BREAK ? 2 : char === SPACE ? 1 : 0);
	absent.sort((a, b) => rank(b) - rank(a));
	const last = sequence.length - 1;
	for (const char of absent) {
		const slots = sequence
			.map((_, index) => index)
			.filter(
				(index) =>
					!reserved.has(index) &&
					(char === LINE_BREAK ? index === last : char !== SPACE || (index > 0 && index < last))
			);
		if (slots.length === 0) return undefined;
		const slot = slots[between(0, slots.length - 1, rng)] as number;
		sequence[slot] = char;
		reserved.add(slot);
	}
	return isValidSequence(sequence) ? sequence : undefined;
}

/**
 * A suite: one of the regular shapes of the rules when they have some that fit, else characters
 * drawn one by one. It never holds a capital, and holds a letter or a digit whenever it can.
 */
function buildDrill(forced: readonly string[], settings: Settings, relaxed: boolean): Candidate {
	const { lesson, rng, patterns } = settings;
	if (patterns !== undefined && !relaxed) {
		const text = buildPatternSuite(
			patterns,
			{
				forced,
				fresh: settings.fresh.filter((char) => !forced.includes(char)),
				known: settings.known.filter((char) => !forced.includes(char))
			},
			{
				length: lesson.groupLength,
				newCharWeight: settings.newCharWeight,
				weightOf: (char) => 1 + settings.weakCharBoost * settings.errorRate(char),
				rng
			}
		);
		if (text !== undefined) return { text };
	}
	const [min, max] = lesson.groupLength;
	let marksOnly: string | undefined;
	for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
		const length = Math.max(between(min, max, rng), forced.length);
		const natural: string[] = [];
		while (natural.length < length) {
			natural.push(pickChar(natural, length, settings, relaxed));
		}
		const sequence = forced.length === 0 ? natural : placeForced(natural, forced, rng);
		if (sequence === undefined) continue;
		if (!settings.wantsLetter || sequence.some(isLetterOrDigit)) return { text: sequence.join('') };
		marksOnly ??= sequence.join('');
	}
	if (marksOnly !== undefined) return { text: marksOnly };
	throw new Error(`Lesson ${lesson.id}: cannot place the new characters in a group`);
}

function remaining(reserve: Reserve): readonly Item[] {
	const unused = reserve.items.filter((item) => !reserve.used.has(item.text));
	if (unused.length > 0) return unused;
	reserve.used.clear();
	return reserve.items;
}

function buildEntry(
	reserve: Reserve,
	preferred: readonly string[],
	settings: Settings,
	room = Number.POSITIVE_INFINITY
): Candidate | undefined {
	const { newCharWeight, rng } = settings;
	const fits = (item: Item) => item.graphemes.length <= room;
	let pool = remaining(reserve).filter(fits);
	if (pool.length === 0) pool = reserve.items.filter(fits);
	if (pool.length === 0) return undefined;
	if (preferred.length > 0) {
		const matching = pool.filter((item) => item.graphemes.some((char) => preferred.includes(char)));
		if (matching.length > 0 && rng() < newCharWeight) pool = matching;
	}
	const item = pickWeighted(
		pool,
		pool.map((candidate) => candidate.weight),
		rng
	);
	return { text: item.text, reserve };
}

function chooseGenre(mix: ExerciseMix, hasWords: boolean, hasPhrases: boolean, rng: Rng): Genre {
	const weights: [Genre, number][] = [
		['drill', mix.drills],
		['word', hasWords ? mix.words : 0],
		['phrase', hasPhrases ? mix.phrases : 0]
	];
	const available = weights.filter(([, weight]) => weight > 0);
	if (available.length === 0) return 'drill';
	return pickWeighted(
		available.map(([genre]) => genre),
		available.map(([, weight]) => weight),
		rng
	);
}

/**
 * The story phrase this exercise ends with, if the lesson has some and its plays so far are a
 * multiple of `storyPhraseEvery`; the lesson's phrases take turns.
 */
function dueStoryPhrase(
	progression: ProgressionDefinition,
	lessonId: string,
	learned: readonly string[],
	context: ExerciseContext
): string | undefined {
	const every = progression.rules.storyPhraseEvery;
	if (every === undefined || context.phrases === undefined) return undefined;
	const known = new Set(learned);
	const phrases = storyPhrases(context.phrases, lessonId, context.ageBand).filter((phrase) =>
		toGraphemes(phrase.text).every((char) => known.has(char))
	);
	const plays = context.progress?.lessons[lessonId]?.attempts ?? 0;
	if (phrases.length === 0 || plays % every !== 0) return undefined;
	return phrases[Math.floor(plays / every) % phrases.length]?.text;
}

/**
 * The text this exercise ends with, cut into its groups, if the lesson has texts of the level
 * allowed written with the characters learned there; they take turns, one per play of the lesson.
 */
function dueText(
	progression: ProgressionDefinition,
	lessonId: string,
	learned: readonly string[],
	context: ExerciseContext
): string[] | undefined {
	if (context.texts === undefined) return undefined;
	const maxLevel = context.maxLevel ?? 3;
	const texts = typableTexts(lessonTexts(context.texts, lessonId, context.ageBand), learned).filter(
		(entry) => entry.level <= maxLevel
	);
	if (texts.length === 0) return undefined;
	const plays = context.progress?.lessons[lessonId]?.attempts ?? 0;
	const text = texts[plays % texts.length];
	return text === undefined ? undefined : textGroups(text, progression.rules.textGroupLength);
}

/**
 * The warm-up written by hand for one exercise: as written, or, with a reserve, one group drawn
 * for each place (the written one or one of its alternatives), the places in a drawn order (the
 * first one stays first when the reserve says so).
 */
export function drawWarmUp(lesson: LessonDefinition, rng: Rng): readonly string[] {
	const written = lesson.warmUp ?? [];
	const reserve = lesson.warmUpReserve;
	if (reserve === undefined) return written;
	const drawn = written.map((group, place) => {
		const options = [group, ...(reserve.alternatives?.[place] ?? [])];
		return options.length === 1 ? group : (options[between(0, options.length - 1, rng)] as string);
	});
	const fixed = reserve.keepFirst === true ? 1 : 0;
	for (let i = drawn.length - 1; i > fixed; i--) {
		const j = between(fixed, i, rng);
		[drawn[i], drawn[j]] = [drawn[j] as string, drawn[i] as string];
	}
	return drawn;
}

export function generateExercise(
	progression: ProgressionDefinition,
	lessonId: string,
	rng: Rng,
	context: ExerciseContext = {}
): Exercise {
	const lesson = findLesson(progression, lessonId);
	if (lesson === undefined) throw new RangeError(`Unknown lesson: ${lessonId}`);
	// A grand tour goes over the keys of its world with words and phrases only (ADR-075, choice 3).
	if (lesson.tour !== undefined) return generateTourExercise(progression, lesson, rng, context);

	const { progress, aid } = context;
	// What a detour brought is asked of the child who passed it, and of no other.
	const learned = [
		...learnedChars(progression, lessonId),
		...(progress === undefined ? [] : detourChars(progression, progress, lessonId))
	];
	const known = new Set(learned);
	const { rules } = progression;
	const { newCharWeight, weakCharBoost, themeBoost, newCharMinCount, lengthSlack } = rules;
	// Asked for every character of every word of the banks: read once, for those typed wrong lately.
	const errorRates = new Map<string, number>();
	for (const char of progress === undefined ? [] : Object.keys(progress.chars)) {
		const rate = recentErrorRate(progress as ProgressState, char);
		if (rate > 0) errorRates.set(char, rate);
	}
	const errorRate = (char: string): number => errorRates.get(char) ?? 0;

	const fresh = freshChars(progression, lessonId);
	const suiteFresh = fresh.filter((char) => !isCapital(char));
	const suiteKnown = learned.filter((char) => !fresh.includes(char) && !isCapital(char));
	const settings: Settings = {
		lesson,
		fresh: suiteFresh,
		known: suiteKnown,
		newCharWeight,
		weakCharBoost,
		errorRate,
		rng,
		patterns: rules.drillPatterns,
		wantsLetter: [...suiteFresh, ...suiteKnown].some(isLetterOrDigit)
	};

	const weightOf = (themes: readonly string[], graphemes: readonly string[]): number => {
		const themeFactor =
			1 + (context.themeId !== undefined && themes.includes(context.themeId) ? themeBoost : 0);
		let worst = 0;
		if (errorRates.size > 0) {
			for (const char of graphemes) worst = Math.max(worst, errorRate(char));
		}
		const weakFactor = 1 + weakCharBoost * worst;
		return themeFactor * weakFactor;
	};

	const options = { maxLevel: context.maxLevel, ageBand: context.ageBand };
	const wordItems = new Map<string, Item>();
	for (const text of lesson.words) {
		const graphemes = toGraphemes(text);
		wordItems.set(text, { text, graphemes, weight: weightOf([], graphemes) });
	}
	if (context.words !== undefined) {
		const wordOptions = { ...options, maxWordLength: context.maxWordLength };
		for (const { entry, graphemes } of usableWordCuts(context.words, learned, wordOptions)) {
			const { text, themes, level } = entry;
			wordItems.set(text, { text, graphemes, weight: weightOf(themes, graphemes), level });
		}
	}
	// Once capitals and the mark that ends a sentence are learned, an early phrase gets them.
	const { phraseEnd } = rules;
	const completes = phraseEnd !== undefined && known.has(phraseEnd) && learned.some(isCapital);
	const phraseItems = new Map<string, Item>();
	const earlyFactor = earlyPhraseFactor(progression, lessonId);
	if (context.phrases !== undefined) {
		for (const { entry, graphemes } of usablePhraseCuts(context.phrases, learned, options)) {
			const typed = completes ? completedGraphemes(graphemes, known, phraseEnd) : graphemes;
			const text = completes ? typed.join('') : entry.text;
			if (phraseItems.has(text)) continue;
			const weight = weightOf(entry.themes, typed) * earlyFactor(graphemes);
			phraseItems.set(text, { text, graphemes: typed, weight });
		}
	}
	const words: Reserve = { items: [...wordItems.values()], used: new Set() };
	const phrases: Reserve = { items: [...phraseItems.values()], used: new Set() };

	// With enough words, a mixed group is never a suite: a suite only stays where no word can do.
	const suiteFree =
		rules.suiteFreeMinWords !== undefined && words.items.length >= rules.suiteFreeMinWords;
	const mix: ExerciseMix = !suiteFree
		? lesson.mix
		: lesson.mix.words + lesson.mix.phrases > 0
			? { ...lesson.mix, drills: 0 }
			: { drills: 0, words: 1, phrases: 0 };

	// A lesson that asks for words gives at least one, even when long phrases would fill it.
	let owesWord = lesson.mix.words > 0 && words.items.length > 0;

	/** A word or a phrase of at most `room` graphemes; a phrase too long gives way to a word. */
	const buildFitting = (genre: Genre, room: number): Candidate | undefined => {
		if (genre === 'drill') return undefined;
		if (genre === 'word') return buildEntry(words, lesson.newChars, settings, room);
		return (
			buildEntry(phrases, fresh, settings, room) ??
			buildEntry(words, lesson.newChars, settings, room)
		);
	};

	const buildMixed = (
		missing: readonly string[],
		groupIndex: number,
		length: number,
		relaxed: boolean
	): Candidate => {
		const genre = relaxed
			? 'drill'
			: chooseGenre(mix, words.items.length > 0, phrases.items.length > 0, rng);
		const room =
			lengthSlack === undefined
				? Number.POSITIVE_INFINITY
				: Math.max(0, lesson.targetLength + lengthSlack - length);
		const candidate =
			buildFitting(genre, room) ??
			// With enough words, even one too long for the room left is better than a suite.
			(suiteFree && genre !== 'drill' ? buildEntry(words, lesson.newChars, settings) : undefined) ??
			buildDrill([], settings, relaxed);
		const present = toGraphemes(candidate.text);
		const stops =
			groupIndex + 1 >= lesson.groupCount || length + present.length >= lesson.targetLength;
		if (stops && missing.some((char) => !present.includes(char))) {
			return buildDrill(missing, settings, relaxed);
		}
		return stops && owesWord && candidate.reserve !== words
			? (buildEntry(words, lesson.newChars, settings) ?? candidate)
			: candidate;
	};

	/** A mixed group of at most `room` graphemes, different from `previous`, if one can be found. */
	const buildFiller = (room: number, previous: string | undefined): Candidate | undefined => {
		if (room < 1) return undefined;
		for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
			const relaxed = attempt >= RELAXED_AFTER_ATTEMPT;
			const genre = relaxed
				? 'drill'
				: chooseGenre(mix, words.items.length > 0, phrases.items.length > 0, rng);
			// A suite is never shorter than the lesson's minimum group length.
			const candidate =
				buildFitting(genre, room) ??
				(!suiteFree && room >= lesson.groupLength[0]
					? buildDrill([], settings, relaxed)
					: undefined);
			if (
				candidate !== undefined &&
				candidate.text !== previous &&
				toGraphemes(candidate.text).length <= room
			) {
				return candidate;
			}
		}
		return undefined;
	};

	/**
	 * A warm-up group for Enter is a line of a list: a word, else a suite, then Enter. It holds the
	 * other new characters still lacking, if it can.
	 */
	const buildLine = (lacking: readonly string[], relaxed: boolean): Candidate => {
		const others = lacking.filter((char) => char !== LINE_BREAK);
		// The word and its Enter keep to the length of a suite of the lesson.
		const [min, max] = lesson.groupLength;
		const pool = words.items.filter(
			(item) =>
				item.graphemes.length >= min - 1 &&
				item.graphemes.length <= max - 1 &&
				others.every((char) => item.graphemes.includes(char))
		);
		if (pool.length > 0 && !relaxed) {
			const unused = pool.filter((item) => !words.used.has(item.text));
			const choice = unused.length > 0 ? unused : pool;
			const item = pickWeighted(
				choice,
				choice.map((candidate) => candidate.weight),
				rng
			);
			words.used.add(item.text);
			return { text: `${item.text}${LINE_BREAK}` };
		}
		return buildDrill(lacking, settings, relaxed);
	};

	// The end of the exercise: the lesson's text, else its story phrase when one is due.
	const text = dueText(progression, lessonId, learned, context);
	const story =
		text === undefined && aid === undefined
			? dueStoryPhrase(progression, lessonId, learned, context)
			: undefined;
	const ending = text ?? (story === undefined ? undefined : [story]);
	const endingGraphemes = (ending ?? []).flatMap((group) => toGraphemes(group));
	// Without a slack, the ending and what comes before it keep to the target length.
	const endingLength = endingGraphemes.length;
	const endingRoom =
		ending === undefined ? 0 : lesson.targetLength + (lengthSlack ?? 0) - endingLength;
	/**
	 * Most graphemes of an aided play: the length of the lesson, its text included when it ends with
	 * one, and the slack. Any other play only follows the target length.
	 */
	const mostGraphemes =
		aid === undefined
			? Number.POSITIVE_INFINITY
			: Math.max(
					lesson.targetLength,
					(lesson.warmUp ?? []).flatMap((group) => toGraphemes(group)).length + endingLength
				) + (lengthSlack ?? 0);
	const groups: string[] = [];
	const asked = new Map<string, number>();
	let total = 0;
	/** Index of the first group of the ending, once it is placed. */
	let endingFrom: number | undefined;
	/** Last word of the last group, when that group is made of words. */
	let lastWord: string | undefined;
	const record = (group: string) => {
		groups.push(group);
		const graphemes = toGraphemes(group);
		total += graphemes.length;
		for (const grapheme of graphemes) asked.set(grapheme, (asked.get(grapheme) ?? 0) + 1);
	};

	// Short words serve the warm-up of a new character and the review of a weak one.
	const { wordWarmUp, weakChars: weakRules } = rules;
	const practicePool =
		wordWarmUp === undefined
			? words.items
			: words.items.filter((item) => item.graphemes.length <= wordWarmUp.maxWordLength);
	/** Words that no other one may follow in a group (`WordBank.lastInGroup`). */
	const lastOnly = new Set(context.words?.lastInGroup);
	const holders = new Map<string, number>();
	for (const { graphemes } of practicePool) {
		graphemes.forEach((char, index) => {
			if (graphemes.indexOf(char) === index) holders.set(char, (holders.get(char) ?? 0) + 1);
		});
	}
	const reviewed =
		weakRules === undefined || progress === undefined
			? []
			: weakCharsOf(
					progress,
					learned.filter((char) => (holders.get(char) ?? 0) >= MIN_REVIEW_WORDS),
					aid === undefined
						? weakRules
						: { ...weakRules, maxChars: Math.min(weakRules.maxChars, aid.reviewedChars) }
				);
	const capitalsWanted = lesson.unlocks.includes('uppercase') ? (rules.uppercaseMinCount ?? 0) : 0;
	const endingCapitals = endingGraphemes.filter(isCapital).length;
	const countIn = (list: readonly string[], char: string): number =>
		list.filter((grapheme) => grapheme === char).length;
	/** How much of what still lacks a word brings for its length: short and rich words first. */
	const density = (word: Item, lacking: ReadonlyMap<string, number>): number =>
		coverage(word, lacking) / Math.max(1, word.graphemes.length);
	// A warm-up written by hand asks each new character as much as it must (checked by the parser):
	// nothing is generated after it.
	const minCount = lesson.warmUp === undefined ? newCharMinCount : 0;
	// A warm-up made of words is longer than suites: what the story phrase holds counts for it.
	const countsEnding = wordWarmUp !== undefined && !lesson.newChars.includes(LINE_BREAK);
	/** An aided play has no room left for its warm-up: every new character was asked already. */
	let warmUpFull = false;
	const askedOf = (char: string): number =>
		(asked.get(char) ?? 0) + (countsEnding ? countIn(endingGraphemes, char) : 0);

	/**
	 * Warm-up of the new characters still lacking: one word that holds it for each of them (the
	 * richest for its length first), side by side; a suite for those no word holds.
	 */
	const buildWarmUp = (
		lacking: readonly string[],
		previous: string | undefined,
		relaxed: boolean
	): Candidate => {
		if (wordWarmUp === undefined || relaxed) return buildDrill(lacking, settings, relaxed);
		const still = new Map(lacking.map((char) => [char, minCount - askedOf(char)] as const));
		const picked: Item[] = [];
		for (const char of lacking) {
			if (picked.some((item) => item.graphemes.includes(char))) continue;
			if ((holders.get(char) ?? 0) < wordWarmUp.minWords) continue;
			const item = pickPracticeWord(
				practicePool.filter((word) => joinsGroup(picked, word.text, lastOnly)),
				(word) => (word.graphemes.includes(char) ? density(word, still) : 0),
				{
					used: new Set([...words.used, ...picked.map((word) => word.text)]),
					// A word alone never follows itself; side by side, the order below sees to it.
					avoid: [
						picked.every((word) => lastOnly.has(word.text)) ? lastWord : undefined,
						previous,
						...picked.map((word) => word.text)
					],
					rng,
					scoreShare: wordWarmUp.scoreShare,
					// Two words side by side are of the same level when they can be.
					level: picked[0]?.level
				}
			);
			if (item === undefined) continue;
			picked.push(item);
			for (const grapheme of item.graphemes) {
				const count = still.get(grapheme);
				if (count !== undefined) still.set(grapheme, count - 1);
			}
		}
		// Words side by side come in a drawn order, the last word of the group before never first.
		for (let i = picked.length - 1; i > 0; i--) {
			const j = between(0, i, rng);
			[picked[i], picked[j]] = [picked[j] as Item, picked[i] as Item];
		}
		if (picked.length > 1 && picked[0]?.text === lastWord) picked.push(picked.shift() as Item);
		picked.splice(0, picked.length, ...inGroupOrder(picked, lastOnly));
		const rest = lacking.filter((char) => !picked.some((item) => item.graphemes.includes(char)));
		const pieces = picked.map((item) => item.text);
		if (rest.length > 0) pieces.push(buildDrill(rest, settings, relaxed).text);
		if (picked.length === 0 || (pieces.length > 1 && !known.has(SPACE))) {
			return buildDrill(lacking, settings, relaxed);
		}
		return { text: pieces.join(SPACE), madeOf: picked.map((item) => item.text) };
	};

	/**
	 * Words for what the exercise still owes once the new characters are warmed up: the weak
	 * characters of the child, and the capitals of a lesson that unlocks them. They are put side by
	 * side as much as the groups left require; the ending counts for what it holds.
	 */
	const buildReview = (previous: string | undefined): Candidate | undefined => {
		const slots = lesson.groupCount - groups.length - (ending?.length ?? 0);
		if (slots < 1 || practicePool.length === 0) return undefined;
		const needs = new Map<string, number>();
		if (weakRules !== undefined) {
			for (const char of reviewed) {
				const lack = weakRules.minCount - (asked.get(char) ?? 0) - countIn(endingGraphemes, char);
				if (lack > 0) needs.set(char, lack);
			}
		}
		let capitalsAsked = 0;
		for (const [char, count] of asked) if (isCapital(char)) capitalsAsked += count;
		let capitals = Math.max(0, capitalsWanted - capitalsAsked - endingCapitals);
		const owed = [...needs.values()].reduce((sum, count) => sum + count, 0) + capitals;
		if (owed === 0) return undefined;
		const perGroup = known.has(SPACE) ? Math.ceil(owed / slots) : 1;
		const pieces: { readonly text: string; readonly typed: string }[] = [];
		const typedOf = (list: typeof pieces) =>
			inGroupOrder(list, lastOnly)
				.map((piece) => piece.typed)
				.join(SPACE);
		/** The group just typed again, that a word at its end keeps from being turned round below. */
		const endsLikePrevious = ({ text }: Item) => {
			const list = [...pieces, { text, typed: text }];
			return list.some((piece) => lastOnly.has(piece.text)) && typedOf(list) === previous;
		};
		let room = mostGraphemes - total - endingLength;
		while (pieces.length < perGroup && (needs.size > 0 || capitals > 0)) {
			const item = pickPracticeWord(
				practicePool.filter(
					(word) =>
						word.graphemes.length <= room &&
						joinsGroup(pieces, word.text, lastOnly) &&
						!endsLikePrevious(word)
				),
				needs.size > 0
					? (word) => density(word, needs)
					: (word) => (capitalOf(word.graphemes[0], known) === undefined ? 0 : 1),
				{
					used: new Set([...words.used, ...pieces.map((piece) => piece.text)]),
					// The word it comes after: one that ends the group stays behind it.
					avoid: [
						pieces.findLast((piece) => !lastOnly.has(piece.text))?.text ?? lastWord,
						previous
					],
					rng,
					scoreShare: weakRules?.scoreShare
				}
			);
			if (item === undefined) break;
			const first = item.graphemes[0];
			const upper =
				capitals > 0 && (first === undefined || !needs.has(first))
					? capitalized(item.text, known)
					: undefined;
			if (upper !== undefined) capitals -= 1;
			pieces.push({ text: item.text, typed: upper ?? item.text });
			room -= item.graphemes.length + 1;
			for (const grapheme of toGraphemes(upper ?? item.text)) {
				const count = needs.get(grapheme);
				if (count === undefined) continue;
				if (count <= 1) needs.delete(grapheme);
				else needs.set(grapheme, count - 1);
			}
		}
		if (pieces.length === 0) return undefined;
		// Two words that take turns would give the same group twice: the second one starts it then.
		const turned = inGroupOrder(
			typedOf(pieces) === previous ? [...pieces.slice(1), ...pieces.slice(0, 1)] : pieces,
			lastOnly
		);
		const group = typedOf(turned);
		return group === previous
			? undefined
			: { text: group, madeOf: turned.map((piece) => piece.text) };
	};

	const lessonsBefore = lessonsGoneThrough(progression, lessonId, progress);
	const { rareChars: rareRules } = rules;
	/** Rare keys still to bring back, the least typed first; none after the first play of the day. */
	const rare =
		rareRules === undefined ||
		progress === undefined ||
		context.firstOfDay !== true ||
		aid !== undefined
			? []
			: rareCharsOf(progress, lessonsBefore, rareRules).filter(
					(char) => char !== SPACE && char !== LINE_BREAK && !lesson.newChars.includes(char)
				);
	let rareGroups = 0;
	/**
	 * The words that can hold a rare key: those of this exercise, and those picked by hand for the
	 * lessons before, which hold the marks and accents hardly any word of the bank has.
	 */
	const rarePool: readonly Item[] =
		rare.length === 0
			? []
			: [
					...practicePool,
					...[...new Set(lessonsBefore.flatMap((candidate) => candidate.words))]
						.filter((word) => !words.items.some((item) => item.text === word))
						.map((word) => ({ text: word, graphemes: toGraphemes(word), weight: 1 }))
						.filter(
							({ graphemes }) =>
								graphemes.length <= (wordWarmUp?.maxWordLength ?? Number.POSITIVE_INFINITY)
						)
				];
	/**
	 * A group that brings rare keys back: words that hold them, side by side as the groups that
	 * follow the pace of the child; for a key no word holds, a warm-up written for its lesson, or a
	 * suite while there are not enough words to do without.
	 */
	const buildRare = (previous: string | undefined): Candidate | undefined => {
		if (rareRules === undefined || rareGroups >= rareRules.maxGroups) return undefined;
		const perGroup = known.has(SPACE) ? (rules.extraWordsPerGroup ?? 1) : 1;
		const picked: Item[] = [];
		for (const char of rare) {
			if (picked.length >= perGroup) break;
			if (asked.has(char) || endingGraphemes.includes(char)) continue;
			if (picked.some((item) => item.graphemes.includes(char))) continue;
			const needs = new Map(rare.map((key) => [key, 1] as const));
			const item = pickPracticeWord(
				rarePool.filter((word) => joinsGroup(picked, word.text, lastOnly)),
				(word) => (word.graphemes.includes(char) ? density(word, needs) : 0),
				{
					used: new Set([...words.used, ...picked.map((word) => word.text)]),
					avoid: [lastWord, previous, ...picked.map((word) => word.text)],
					rng,
					scoreShare: weakRules?.scoreShare
				}
			);
			if (item !== undefined) {
				picked.push(item);
				continue;
			}
			if (picked.length > 0) continue;
			const written = lessonsBefore
				.filter((candidate) => candidate.newChars.includes(char))
				.flatMap(({ warmUp, warmUpReserve }) => [
					...(warmUp ?? []),
					...(warmUpReserve?.alternatives ?? []).flat()
				])
				.filter((group) => group !== previous && toGraphemes(group).includes(char));
			const group = written[Math.floor(rng() * written.length)];
			if (group !== undefined) return { text: group };
			if (!suiteFree) return buildDrill([char], settings, false);
		}
		if (picked.length === 0) return undefined;
		const ordered = inGroupOrder(picked, lastOnly).map((item) => item.text);
		return { text: ordered.join(SPACE), madeOf: ordered };
	};

	// A warm-up written by hand opens the exercise, as it is or drawn from its reserve: it already
	// asks every new character enough (checked by the parser), so none is generated for them.
	for (const group of drawWarmUp(lesson, rng)) record(group);

	while (groups.length < lesson.groupCount) {
		// Warm-up: groups that hold the new characters open the exercise until each was asked enough.
		const lacking = warmUpFull ? [] : lesson.newChars.filter((char) => askedOf(char) < minCount);
		const previous = groups[groups.length - 1];
		let accepted: Candidate | undefined = lacking.length === 0 ? buildReview(previous) : undefined;
		if (
			accepted === undefined &&
			lacking.length === 0 &&
			groups.length + (ending?.length ?? 0) < lesson.groupCount
		) {
			accepted = buildRare(previous);
			if (accepted !== undefined) rareGroups += 1;
		}

		if (accepted !== undefined) {
			// The review comes right after the warm-up, before anything else, then the rare keys.
		} else if (lacking.length === 0 && ending !== undefined) {
			// After the warm-up, mixed groups fill the room left before the text or the story phrase,
			// which ends the exercise whatever its length.
			if (groups.length + ending.length < lesson.groupCount) {
				accepted = buildFiller(endingRoom - total, previous);
			}
			if (accepted === undefined) {
				endingFrom = groups.length;
				groups.push(...ending);
				break;
			}
		} else {
			if (lacking.length === 0 && total >= lesson.targetLength) break;
			const missing = lesson.newChars.filter((char) => !asked.has(char));
			for (let attempt = 0; attempt < MAX_ATTEMPTS && accepted === undefined; attempt++) {
				const relaxed = attempt >= RELAXED_AFTER_ATTEMPT;
				const candidate =
					lacking.length === 0
						? buildMixed(missing, groups.length, total, relaxed)
						: lacking.includes(LINE_BREAK)
							? buildLine(lacking, relaxed)
							: buildWarmUp(lacking, previous, relaxed);
				if (candidate.text !== previous) accepted = candidate;
			}
			if (accepted === undefined) {
				throw new Error(`Lesson ${lessonId}: cannot build two different consecutive groups`);
			}
			if (
				lacking.length > 0 &&
				missing.length === 0 &&
				toGraphemes(accepted.text).length > mostGraphemes - total - endingLength
			) {
				warmUpFull = true;
				continue;
			}
		}

		accepted.reserve?.used.add(accepted.text);
		for (const word of accepted.madeOf ?? []) words.used.add(word);
		if (accepted.reserve === words || (accepted.madeOf ?? []).length > 0) owesWord = false;
		lastWord = accepted.madeOf?.[accepted.madeOf.length - 1];
		record(accepted.text);
	}

	// What comes now is added to the exercise the lesson gives: it never takes anything from it.
	// A lesson whose warm-up and text take every group gets one more for the rare keys.
	if (rareGroups === 0 && groups.length < (rules.maxGroupCount ?? lesson.groupCount)) {
		const at = endingFrom ?? groups.length;
		const group = buildRare(groups[at - 1])?.text;
		if (group !== undefined && group !== groups[at]) {
			groups.splice(at, 0, group);
			if (endingFrom !== undefined) endingFrom += 1;
		}
	}
	/** Every word and phrase of the exercise so far: none of them is added a second time. */
	const typed = new Set<string>();
	/** How many times each word was typed so far, as the banks write it. */
	const seen = new Map<string, number>();
	const noteTyped = (group: string) => {
		typed.add(group);
		for (const word of wordsOf(group)) seen.set(word, (seen.get(word) ?? 0) + 1);
	};
	groups.forEach(noteTyped);
	/** A word alone is new when it was typed nowhere; a phrase, when none of its words tires. */
	const countedBy = new Map<Item, readonly string[]>();
	/**
	 * The words of a phrase long enough to tire when they come back. Counted in code points, never
	 * fewer than graphemes: cutting every phrase of the bank into graphemes again would be slow.
	 */
	const countedWordsOf = (item: Item): readonly string[] => {
		let counted = countedBy.get(item);
		if (counted === undefined) {
			counted = wordsOf(item.text).filter(
				(word) => Array.from(word).length >= MIN_COUNTED_WORD_LENGTH
			);
			countedBy.set(item, counted);
		}
		return counted;
	};
	const isNew = (item: Item, alone: boolean): boolean => {
		if (typed.has(item.text)) return false;
		// The banks write a word as `wordsOf` gives it: no need to cut it again.
		if (alone) return !seen.has(item.text);
		const counted = countedWordsOf(item);
		return counted.every(
			(word) =>
				(seen.get(word) ?? 0) + counted.filter((other) => other === word).length <= MAX_SAME_WORD
		);
	};
	/** An entry new to this exercise, of at most `room` graphemes; it is never taken twice. */
	const drawNew = (
		reserve: Reserve,
		preferred: readonly string[],
		room: number,
		keep: (item: Item) => boolean = () => true
	): Item | undefined => {
		let pool = reserve.items.filter(
			(item) => item.graphemes.length <= room && isNew(item, reserve === words) && keep(item)
		);
		if (pool.length === 0) return undefined;
		const matching = pool.filter((item) => item.graphemes.some((char) => preferred.includes(char)));
		if (matching.length > 0 && rng() < newCharWeight) pool = matching;
		const item = pickWeighted(
			pool,
			pool.map((candidate) => candidate.weight),
			rng
		);
		noteTyped(item.text);
		return item;
	};
	/** Index of the first group of what ends the exercise: the groups added go before it. */
	let tailFrom = endingFrom;
	let length = groups.reduce((sum, group) => sum + toGraphemes(group).length, 0);

	// Once whole phrases can be written, an exercise whose mix has phrases holds one, even when the
	// warm-up of the new characters has filled it; a text is whole on its own.
	const wholeWanted =
		completes && text === undefined && lesson.mix.phrases > 0
			? (rules.wholePhraseMinCount ?? 0)
			: 0;
	let whole = wholeWanted === 0 ? 0 : groups.filter((group) => isWhole(toGraphemes(group))).length;
	while (whole < wholeWanted && groups.length < (rules.maxGroupCount ?? lesson.groupCount)) {
		const item =
			drawNew(phrases, fresh, Math.min(lesson.targetLength, mostGraphemes - length), (phrase) =>
				isWhole(phrase.graphemes)
			) ?? drawNew(phrases, fresh, mostGraphemes - length, (phrase) => isWhole(phrase.graphemes));
		if (item === undefined) break;
		const at = endingFrom ?? groups.length;
		groups.splice(at, 0, item.text);
		tailFrom ??= at;
		if (endingFrom !== undefined) endingFrom += 1;
		length += item.graphemes.length;
		whole += 1;
	}

	// A child whose pace is known gets more groups, up to what that pace types in the minutes aimed
	// at: words and phrases, never suites. The groups come one after the other whatever the length
	// aimed at, so that a faster pace only adds some: the exercise never gets shorter with it.
	const aimed = pacedTargetLength(rules, lesson, context.paces);
	const { maxGroupCount, maxTargetLength } = rules;
	if (aimed > lesson.targetLength && maxGroupCount !== undefined && maxTargetLength !== undefined) {
		const ceiling = maxTargetLength + (lengthSlack ?? 0);
		const wordsPerGroup = known.has(SPACE) ? (rules.extraWordsPerGroup ?? 1) : 1;
		const hasNew = (reserve: Reserve, room: number): boolean =>
			reserve.items.some((item) => item.graphemes.length <= room && isNew(item, reserve === words));
		const added: string[] = [];
		while (length < aimed && groups.length + added.length < maxGroupCount) {
			const room = ceiling - length;
			const genres: [Genre, number][] = [
				['word', hasNew(words, room) ? lesson.mix.words : 0],
				['phrase', hasNew(phrases, room) ? lesson.mix.phrases : 0]
			];
			const open = genres.filter(([, weight]) => weight > 0);
			if (open.length === 0) break;
			const genre = pickWeighted(
				open.map(([name]) => name),
				open.map(([, weight]) => weight),
				rng
			);
			const pieces: Item[] = [];
			if (genre === 'phrase') {
				const phrase = drawNew(phrases, fresh, room);
				if (phrase !== undefined) pieces.push(phrase);
			} else {
				let left = room;
				while (pieces.length < wordsPerGroup) {
					const word = drawNew(words, lesson.newChars, left, (item) =>
						joinsGroup(pieces, item.text, lastOnly)
					);
					if (word === undefined) break;
					pieces.push(word);
					// The next word comes after a space.
					left -= word.graphemes.length + 1;
				}
			}
			if (pieces.length === 0) break;
			const group = inGroupOrder(pieces, lastOnly)
				.map((item) => item.text)
				.join(SPACE);
			added.push(group);
			length += toGraphemes(group).length;
		}
		const at = tailFrom ?? groups.length;
		groups.splice(at, 0, ...added);
		if (endingFrom !== undefined) endingFrom += added.length;
	}
	if (lesson.repair === undefined) return { lessonId, groups };
	// The mistakes are planted last, so that the groups are those the lesson would give without them.
	const starts = repairStarts(
		groups,
		endingFrom ?? groups.length,
		lesson.repair,
		learned,
		context.neighbors,
		rng
	);
	return { lessonId, groups, starts };
}
