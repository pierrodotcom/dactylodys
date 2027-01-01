import { LAYOUT_PLATFORMS } from '../../keyboard/layout';
import type { LayoutPlatform } from '../../keyboard/types';
import { toGraphemes } from '../graphemes';
import type {
	EarlyPhraseRules,
	AgeBand,
	AnswerChoiceRules,
	FreeNoteRules,
	HiddenWordRules,
	DrillPatternRules,
	ExerciseMix,
	HandGuideRules,
	LessonDefinition,
	LessonStep,
	LessonTour,
	LessonUnlock,
	MasteryRules,
	ProgressionDefinition,
	ProgressionRules,
	RareCharRules,
	RepairRules,
	TourKeyMastery,
	TourRules,
	WarmUpReserve,
	WeakCharRules,
	WordWarmUpRules,
	WorldDefinition
} from './types';

const SPACE = ' ';
/** Enter: the only control character a lesson can bring, typed at the end of a line. */
export const LINE_BREAK = '\n';
/**
 * Stands for the key that erases (Backspace) where a lesson names the keys it works: never typed,
 * it is the key of a sentence of the instruction of a lesson of repairs (`LessonStep.char`).
 */
export const ERASE_CHAR = '\b';
const SLUG = '[a-z0-9]+(?:-[a-z0-9]+)*';
const SLUG_PATTERN = new RegExp(`^${SLUG}$`);
const LAYOUT_ID_PATTERN = /^[a-z]{2,3}-[a-z]{2}-[a-z0-9]+-[a-z]+$/;
const CONTROL_PATTERN = /\p{Cc}/u;
const PLAIN_LETTER_PATTERN = /^[a-z]$/;
const CAPITAL_PATTERN = /^[A-Z]$/;
const MAX_PERCENT = 100;
const MIN_SPACE_GROUP_LENGTH = 3;
const MAX_IDENTICAL_IN_A_ROW = 2;
const KNOWN_UNLOCKS: readonly LessonUnlock[] = ['uppercase'];
const MIX_KEYS = ['drills', 'words', 'phrases'] as const;

interface Introduced {
	readonly chars: Set<string>;
	/** Characters brought by the detours so far: known in a detour, never in a lesson on the way. */
	readonly detours: Set<string>;
	uppercase: boolean;
}

function fail(path: string, message: string): never {
	throw new Error(`${path}: ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function expectRecord(value: unknown, path: string): Record<string, unknown> {
	if (!isRecord(value)) fail(path, 'expected an object');
	return value;
}

function expectArray(value: unknown, path: string): unknown[] {
	if (!Array.isArray(value)) fail(path, 'expected an array');
	return value as unknown[];
}

function expectString(value: unknown, path: string): string {
	if (typeof value !== 'string' || value.trim() === '') fail(path, 'expected a non-empty string');
	return value;
}

function expectNumber(value: unknown, path: string): number {
	if (typeof value !== 'number' || !Number.isFinite(value)) fail(path, 'expected a finite number');
	return value;
}

function expectPercent(value: unknown, path: string): number {
	const number = expectNumber(value, path);
	if (number < 0 || number > MAX_PERCENT)
		fail(path, `expected a number between 0 and ${MAX_PERCENT}`);
	return number;
}

function expectNonNegative(value: unknown, path: string): number {
	const number = expectNumber(value, path);
	if (number < 0) fail(path, 'expected a number of at least 0');
	return number;
}

function expectInteger(value: unknown, path: string): number {
	const number = expectNumber(value, path);
	if (!Number.isInteger(number)) fail(path, 'expected an integer');
	return number;
}

function rejectUnknown(record: Record<string, unknown>, allowed: readonly string[], path: string) {
	for (const name of Object.keys(record)) {
		if (!allowed.includes(name)) fail(`${path}.${name}`, 'unknown property');
	}
}

function expectId(value: unknown, type: string, language: string | null, path: string): string {
	const id = expectString(value, path);
	const match = new RegExp(`^([a-z]{2,3})\\.${type}\\.${SLUG}$`).exec(id);
	if (match === null) fail(path, `expected <language>.${type}.<slug>`);
	if (language !== null && match[1] !== language) {
		fail(path, `expected the language prefix "${language}"`);
	}
	return id;
}

function expectSlug(value: unknown, path: string): string {
	const slug = expectString(value, path);
	if (!SLUG_PATTERN.test(slug)) fail(path, 'expected lowercase words separated by hyphens');
	return slug;
}

function expectGrapheme(value: unknown, path: string): string {
	if (typeof value !== 'string' || value === '') fail(path, 'expected a non-empty string');
	const text = value.normalize('NFC');
	if (toGraphemes(text).length !== 1) fail(path, 'expected exactly one character');
	if (text !== LINE_BREAK && CONTROL_PATTERN.test(text)) {
		fail(path, 'expected a printable character or a line break');
	}
	return text;
}

function capitalsOf(chars: Iterable<string>): string[] {
	const capitals = new Set<string>();
	for (const char of chars) {
		if (PLAIN_LETTER_PATTERN.test(char)) capitals.add(char.toUpperCase());
	}
	return [...capitals];
}

function knownChars(introduced: Introduced): Set<string> {
	const known = new Set(introduced.chars);
	if (introduced.uppercase) for (const capital of capitalsOf(known)) known.add(capital);
	return known;
}

/** The rules of an exercise that grows with the pace of the child: all of them, or none. */
const PACED_LENGTH_RULES = [
	'targetMinutes',
	'maxTargetLength',
	'paceRecentPlays',
	'paceMinPlays',
	'maxGroupCount',
	'extraWordsPerGroup'
] as const;

type PacedLengthRules = Pick<ProgressionRules, (typeof PACED_LENGTH_RULES)[number]>;

function parseRules(value: unknown, path: string): ProgressionRules {
	const record = expectRecord(value, path);
	rejectUnknown(
		record,
		[
			'unlockAccuracy',
			'starThresholds',
			'newCharWeight',
			'weakCharBoost',
			'themeBoost',
			'newCharMinCount',
			'recentCharWindow',
			'lengthSlack',
			'handGuide',
			'starAlmostMargin',
			'storyPhraseEvery',
			'keyboardFade',
			'textGroupLength',
			'wordWarmUp',
			'writtenWarmUpMinCount',
			'warmUpReserveSlack',
			'drillPatterns',
			'suiteFreeMinWords',
			'uppercaseMinCount',
			'weakChars',
			'rareChars',
			'earlyPhrases',
			'hiddenWords',
			'answerChoices',
			'freeNote',
			'phraseEnd',
			'wholePhraseMinCount',
			'tour',
			...PACED_LENGTH_RULES
		],
		path
	);
	const unlockAccuracy = expectPercent(record['unlockAccuracy'], `${path}.unlockAccuracy`);
	const rawThresholds = expectArray(record['starThresholds'], `${path}.starThresholds`);
	if (rawThresholds.length !== 3) fail(`${path}.starThresholds`, 'expected exactly 3 thresholds');
	const thresholds = rawThresholds.map((threshold, i) =>
		expectPercent(threshold, `${path}.starThresholds[${i}]`)
	);
	thresholds.forEach((threshold, i) => {
		const previous = thresholds[i - 1];
		if (previous !== undefined && threshold <= previous) {
			fail(`${path}.starThresholds[${i}]`, 'expected thresholds in strictly ascending order');
		}
	});
	const newCharWeight = expectNumber(record['newCharWeight'], `${path}.newCharWeight`);
	if (newCharWeight < 0 || newCharWeight > 1) {
		fail(`${path}.newCharWeight`, 'expected a number between 0 and 1');
	}
	const newCharMinCount = expectInteger(record['newCharMinCount'], `${path}.newCharMinCount`);
	if (newCharMinCount < 0) fail(`${path}.newCharMinCount`, 'expected an integer of at least 0');
	const recentCharWindow = expectInteger(record['recentCharWindow'], `${path}.recentCharWindow`);
	if (recentCharWindow < 1) fail(`${path}.recentCharWindow`, 'expected an integer of at least 1');
	const lengthSlack =
		record['lengthSlack'] === undefined
			? undefined
			: expectInteger(record['lengthSlack'], `${path}.lengthSlack`);
	if (lengthSlack !== undefined && lengthSlack < 0) {
		fail(`${path}.lengthSlack`, 'expected an integer of at least 0');
	}
	const handGuide =
		record['handGuide'] === undefined
			? undefined
			: parseHandGuide(record['handGuide'], `${path}.handGuide`);
	const starAlmostMargin =
		record['starAlmostMargin'] === undefined
			? undefined
			: expectNonNegative(record['starAlmostMargin'], `${path}.starAlmostMargin`);
	const storyPhraseEvery =
		record['storyPhraseEvery'] === undefined
			? undefined
			: expectInteger(record['storyPhraseEvery'], `${path}.storyPhraseEvery`);
	if (storyPhraseEvery !== undefined && storyPhraseEvery < 1) {
		fail(`${path}.storyPhraseEvery`, 'expected an integer of at least 1');
	}
	const keyboardFade =
		record['keyboardFade'] === undefined
			? undefined
			: parseMasteryRules(record['keyboardFade'], `${path}.keyboardFade`);
	const textGroupLength =
		record['textGroupLength'] === undefined
			? undefined
			: expectAtLeastOne(record['textGroupLength'], `${path}.textGroupLength`);
	const wordWarmUp =
		record['wordWarmUp'] === undefined
			? undefined
			: parseWordWarmUp(record['wordWarmUp'], `${path}.wordWarmUp`);
	const writtenWarmUpMinCount =
		record['writtenWarmUpMinCount'] === undefined
			? undefined
			: expectAtLeastOne(record['writtenWarmUpMinCount'], `${path}.writtenWarmUpMinCount`);
	const warmUpReserveSlack =
		record['warmUpReserveSlack'] === undefined
			? undefined
			: expectInteger(record['warmUpReserveSlack'], `${path}.warmUpReserveSlack`);
	if (warmUpReserveSlack !== undefined && warmUpReserveSlack < 0) {
		fail(`${path}.warmUpReserveSlack`, 'expected an integer of at least 0');
	}
	const drillPatterns =
		record['drillPatterns'] === undefined
			? undefined
			: parseDrillPatterns(record['drillPatterns'], `${path}.drillPatterns`);
	const suiteFreeMinWords =
		record['suiteFreeMinWords'] === undefined
			? undefined
			: expectAtLeastOne(record['suiteFreeMinWords'], `${path}.suiteFreeMinWords`);
	const uppercaseMinCount =
		record['uppercaseMinCount'] === undefined
			? undefined
			: expectInteger(record['uppercaseMinCount'], `${path}.uppercaseMinCount`);
	if (uppercaseMinCount !== undefined && uppercaseMinCount < 0) {
		fail(`${path}.uppercaseMinCount`, 'expected an integer of at least 0');
	}
	const weakChars =
		record['weakChars'] === undefined
			? undefined
			: parseWeakChars(record['weakChars'], `${path}.weakChars`);
	const rareChars =
		record['rareChars'] === undefined
			? undefined
			: parseRareChars(record['rareChars'], `${path}.rareChars`);
	const hiddenWords =
		record['hiddenWords'] === undefined
			? undefined
			: parseHiddenWords(record['hiddenWords'], `${path}.hiddenWords`);
	const answerChoices =
		record['answerChoices'] === undefined
			? undefined
			: parseAnswerChoices(record['answerChoices'], `${path}.answerChoices`);
	const freeNote =
		record['freeNote'] === undefined
			? undefined
			: parseFreeNote(record['freeNote'], `${path}.freeNote`);
	const earlyPhrases =
		record['earlyPhrases'] === undefined
			? undefined
			: parseEarlyPhrases(record['earlyPhrases'], `${path}.earlyPhrases`);
	const phraseEnd =
		record['phraseEnd'] === undefined
			? undefined
			: expectGrapheme(record['phraseEnd'], `${path}.phraseEnd`);
	if (phraseEnd !== undefined && (phraseEnd === SPACE || phraseEnd === LINE_BREAK)) {
		fail(`${path}.phraseEnd`, 'expected a punctuation mark');
	}
	const wholePhraseMinCount =
		record['wholePhraseMinCount'] === undefined
			? undefined
			: expectInteger(record['wholePhraseMinCount'], `${path}.wholePhraseMinCount`);
	if (wholePhraseMinCount !== undefined && wholePhraseMinCount < 0) {
		fail(`${path}.wholePhraseMinCount`, 'expected an integer of at least 0');
	}
	if (wholePhraseMinCount !== undefined && wholePhraseMinCount > 0 && phraseEnd === undefined) {
		fail(`${path}.wholePhraseMinCount`, 'expected rules.phraseEnd: a whole phrase ends with it');
	}
	const pacedLength = parsePacedLength(record, path);
	const tour =
		record['tour'] === undefined ? undefined : parseTourRules(record['tour'], `${path}.tour`);
	if (tour !== undefined && keyboardFade === undefined) {
		fail(`${path}.tour`, 'expected rules.keyboardFade: the weights of a tour follow the mastery');
	}
	return {
		unlockAccuracy,
		starThresholds: [thresholds[0] ?? 0, thresholds[1] ?? 0, thresholds[2] ?? 0],
		newCharWeight,
		weakCharBoost: expectNonNegative(record['weakCharBoost'], `${path}.weakCharBoost`),
		themeBoost: expectNonNegative(record['themeBoost'], `${path}.themeBoost`),
		newCharMinCount,
		recentCharWindow,
		...(lengthSlack === undefined ? {} : { lengthSlack }),
		...(handGuide === undefined ? {} : { handGuide }),
		...(starAlmostMargin === undefined ? {} : { starAlmostMargin }),
		...(storyPhraseEvery === undefined ? {} : { storyPhraseEvery }),
		...(keyboardFade === undefined ? {} : { keyboardFade }),
		...(textGroupLength === undefined ? {} : { textGroupLength }),
		...(wordWarmUp === undefined ? {} : { wordWarmUp }),
		...(writtenWarmUpMinCount === undefined ? {} : { writtenWarmUpMinCount }),
		...(warmUpReserveSlack === undefined ? {} : { warmUpReserveSlack }),
		...(drillPatterns === undefined ? {} : { drillPatterns }),
		...(suiteFreeMinWords === undefined ? {} : { suiteFreeMinWords }),
		...(uppercaseMinCount === undefined ? {} : { uppercaseMinCount }),
		...(weakChars === undefined ? {} : { weakChars }),
		...(rareChars === undefined ? {} : { rareChars }),
		...(earlyPhrases === undefined ? {} : { earlyPhrases }),
		...(hiddenWords === undefined ? {} : { hiddenWords }),
		...(answerChoices === undefined ? {} : { answerChoices }),
		...(freeNote === undefined ? {} : { freeNote }),
		...(phraseEnd === undefined ? {} : { phraseEnd }),
		...(wholePhraseMinCount === undefined ? {} : { wholePhraseMinCount }),
		...pacedLength,
		...(tour === undefined ? {} : { tour })
	};
}

const TOUR_KEY_MASTERIES: readonly TourKeyMastery[] = ['acquired', 'learning', 'fragile'];

function parseTourRules(value: unknown, path: string): TourRules {
	const record = expectRecord(value, path);
	rejectUnknown(record, ['minWorldKeystrokes', 'keyWeights', 'scoreShare'], path);
	const weights = expectRecord(record['keyWeights'], `${path}.keyWeights`);
	rejectUnknown(weights, TOUR_KEY_MASTERIES, `${path}.keyWeights`);
	const [acquired, learning, fragile] = TOUR_KEY_MASTERIES.map((name) =>
		expectAtLeastOne(weights[name], `${path}.keyWeights.${name}`)
	) as [number, number, number];
	const scoreShare = expectRate(record['scoreShare'], `${path}.scoreShare`);
	if (scoreShare <= 0) fail(`${path}.scoreShare`, 'expected a number above 0 and up to 1');
	return {
		minWorldKeystrokes: expectAtLeastOne(
			record['minWorldKeystrokes'],
			`${path}.minWorldKeystrokes`
		),
		keyWeights: { acquired, learning, fragile },
		scoreShare
	};
}

/**
 * A grand tour names the world it ends, is a detour that brings nothing (no key, no unlock, no
 * warm-up, no repair), and is made of words and phrases only: never a suite.
 */
function parseTour(
	value: unknown,
	lesson: LessonDefinition,
	worldId: string,
	rules: ProgressionRules,
	path: string
): LessonTour {
	const record = expectRecord(value, path);
	rejectUnknown(record, ['worldId'], path);
	const tourWorldId = expectString(record['worldId'], `${path}.worldId`);
	if (tourWorldId !== worldId) fail(`${path}.worldId`, `expected "${worldId}", the world it ends`);
	if (rules.tour === undefined) fail(path, 'expected rules.tour: they say how a tour is made');
	if (lesson.optional !== true) fail(path, 'a tour is a detour: expected "optional": true');
	if (lesson.newChars.length > 0) fail(path, 'a tour brings no new character');
	if (lesson.warmUp !== undefined || lesson.repair !== undefined) {
		fail(path, 'a tour has neither a warm-up nor repairs');
	}
	if (lesson.mix.drills > 0)
		fail(path, 'a tour is made of words and phrases: expected mix.drills 0');
	return { worldId: tourWorldId };
}

function parsePacedLength(record: Record<string, unknown>, path: string): PacedLengthRules {
	const given = PACED_LENGTH_RULES.filter((name) => record[name] !== undefined);
	if (given.length === 0) return {};
	const missing = PACED_LENGTH_RULES.find((name) => record[name] === undefined);
	if (missing !== undefined) {
		fail(`${path}.${missing}`, `expected with ${given[0] as string}: the six rules go together`);
	}
	const targetMinutes = expectNumber(record['targetMinutes'], `${path}.targetMinutes`);
	if (targetMinutes <= 0) fail(`${path}.targetMinutes`, 'expected a positive number');
	const paceRecentPlays = expectAtLeastOne(record['paceRecentPlays'], `${path}.paceRecentPlays`);
	const paceMinPlays = expectAtLeastOne(record['paceMinPlays'], `${path}.paceMinPlays`);
	if (paceMinPlays > paceRecentPlays) {
		fail(`${path}.paceMinPlays`, `expected at most ${paceRecentPlays} (rules.paceRecentPlays)`);
	}
	return {
		targetMinutes,
		maxTargetLength: expectAtLeastOne(record['maxTargetLength'], `${path}.maxTargetLength`),
		paceRecentPlays,
		paceMinPlays,
		maxGroupCount: expectAtLeastOne(record['maxGroupCount'], `${path}.maxGroupCount`),
		extraWordsPerGroup: expectAtLeastOne(record['extraWordsPerGroup'], `${path}.extraWordsPerGroup`)
	};
}

function parseScoreShare(record: Record<string, unknown>, path: string): number | undefined {
	if (record['scoreShare'] === undefined) return undefined;
	const scoreShare = expectRate(record['scoreShare'], `${path}.scoreShare`);
	if (scoreShare <= 0) fail(`${path}.scoreShare`, 'expected a number above 0 and up to 1');
	return scoreShare;
}

function parseWordWarmUp(value: unknown, path: string): WordWarmUpRules {
	const record = expectRecord(value, path);
	rejectUnknown(record, ['minWords', 'maxWordLength', 'scoreShare'], path);
	const scoreShare = parseScoreShare(record, path);
	return {
		minWords: expectAtLeastOne(record['minWords'], `${path}.minWords`),
		maxWordLength: expectAtLeastOne(record['maxWordLength'], `${path}.maxWordLength`),
		...(scoreShare === undefined ? {} : { scoreShare })
	};
}

const SHAPE_PATTERN = /^[CDVW]+(?: [CDVW]+)*$/;

function parseDrillPatterns(value: unknown, path: string): DrillPatternRules {
	const record = expectRecord(value, path);
	rejectUnknown(record, ['vowels', 'shapes'], path);
	const vowels: string[] = [];
	expectArray(record['vowels'], `${path}.vowels`).forEach((raw, i) => {
		const vowel = expectGrapheme(raw, `${path}.vowels[${i}]`);
		if (vowels.includes(vowel)) fail(`${path}.vowels[${i}]`, `duplicate vowel "${vowel}"`);
		vowels.push(vowel);
	});
	const shapes: string[] = [];
	expectArray(record['shapes'], `${path}.shapes`).forEach((raw, i) => {
		const shape = expectString(raw, `${path}.shapes[${i}]`);
		if (!SHAPE_PATTERN.test(shape)) {
			fail(
				`${path}.shapes[${i}]`,
				'expected C and D (consonants), V and W (vowels), and single spaces inside'
			);
		}
		if (shapes.includes(shape)) fail(`${path}.shapes[${i}]`, `duplicate shape "${shape}"`);
		shapes.push(shape);
	});
	if (shapes.length === 0) fail(`${path}.shapes`, 'expected at least one shape');
	return { vowels, shapes };
}

function parseWeakChars(value: unknown, path: string): WeakCharRules {
	const record = expectRecord(value, path);
	rejectUnknown(
		record,
		['minCount', 'maxChars', 'minAttempts', 'minErrorRate', 'scoreShare'],
		path
	);
	const scoreShare = parseScoreShare(record, path);
	return {
		minCount: expectAtLeastOne(record['minCount'], `${path}.minCount`),
		maxChars: expectAtLeastOne(record['maxChars'], `${path}.maxChars`),
		minAttempts: expectAtLeastOne(record['minAttempts'], `${path}.minAttempts`),
		minErrorRate: expectRate(record['minErrorRate'], `${path}.minErrorRate`),
		...(scoreShare === undefined ? {} : { scoreShare })
	};
}

function parseRareChars(value: unknown, path: string): RareCharRules {
	const record = expectRecord(value, path);
	rejectUnknown(record, ['maxAttempts', 'maxGroups'], path);
	return {
		maxAttempts: expectAtLeastOne(record['maxAttempts'], `${path}.maxAttempts`),
		maxGroups: expectAtLeastOne(record['maxGroups'], `${path}.maxGroups`)
	};
}

function parseEarlyPhrases(value: unknown, path: string): EarlyPhraseRules {
	const record = expectRecord(value, path);
	rejectUnknown(record, ['worlds', 'fromWorld', 'weight'], path);
	const worlds = expectAtLeastOne(record['worlds'], `${path}.worlds`);
	const fromWorld = expectAtLeastOne(record['fromWorld'], `${path}.fromWorld`);
	if (fromWorld <= worlds) fail(`${path}.fromWorld`, 'expected a world after the early ones');
	const weight = expectRate(record['weight'], `${path}.weight`);
	if (weight <= 0) fail(`${path}.weight`, 'expected a number above 0 and up to 1');
	return { worlds, fromWorld, weight };
}

function parseFreeNote(value: unknown, path: string): FreeNoteRules {
	const record = expectRecord(value, path);
	rejectUnknown(record, ['fromWorld', 'afterLessons'], path);
	return {
		fromWorld: expectAtLeastOne(record['fromWorld'], `${path}.fromWorld`),
		afterLessons: expectArray(record['afterLessons'], `${path}.afterLessons`).map((id, i) =>
			expectString(id, `${path}.afterLessons[${i}]`)
		)
	};
}

const MIN_ANSWERS = 2;

function parseAnswerChoices(value: unknown, path: string): AnswerChoiceRules {
	const record = expectRecord(value, path);
	rejectUnknown(record, ['minPerPlay', 'maxPerPlay', 'answers'], path);
	const answers = expectRecord(record['answers'], `${path}.answers`);
	rejectUnknown(answers, ['8-9', '10-12'], `${path}.answers`);
	const countFor = (band: AgeBand): number => {
		const count = expectInteger(answers[band], `${path}.answers.${band}`);
		if (count < MIN_ANSWERS) fail(`${path}.answers.${band}`, `expected at least ${MIN_ANSWERS}`);
		return count;
	};
	const minPerPlay = expectInteger(record['minPerPlay'], `${path}.minPerPlay`);
	const maxPerPlay = expectAtLeastOne(record['maxPerPlay'], `${path}.maxPerPlay`);
	if (minPerPlay < 0 || minPerPlay > maxPerPlay) {
		fail(`${path}.minPerPlay`, 'expected an integer from 0 to maxPerPlay');
	}
	return {
		minPerPlay,
		maxPerPlay,
		answers: { '8-9': countFor('8-9'), '10-12': countFor('10-12') }
	};
}

function parseHiddenWords(value: unknown, path: string): HiddenWordRules {
	const record = expectRecord(value, path);
	const counts = [
		'fromWorld',
		'minPlays',
		'minLength',
		'maxLength',
		'maxPerPlay',
		'minAttempts'
	] as const;
	rejectUnknown(record, [...counts, 'maxErrorRate'], path);
	const [fromWorld, minPlays, minLength, maxLength, maxPerPlay, minAttempts] = counts.map((name) =>
		expectAtLeastOne(record[name], `${path}.${name}`)
	) as [number, number, number, number, number, number];
	if (maxLength < minLength) fail(`${path}.maxLength`, 'expected at least minLength');
	return {
		fromWorld,
		minPlays,
		minLength,
		maxLength,
		maxPerPlay,
		minAttempts,
		maxErrorRate: expectRate(record['maxErrorRate'], `${path}.maxErrorRate`)
	};
}

function expectRate(value: unknown, path: string): number {
	const rate = expectNumber(value, path);
	if (rate < 0 || rate > 1) fail(path, 'expected a number between 0 and 1');
	return rate;
}

function expectAtLeastOne(value: unknown, path: string): number {
	const count = expectInteger(value, path);
	if (count < 1) fail(path, 'expected an integer of at least 1');
	return count;
}

function parseMasteryRules(value: unknown, path: string): MasteryRules {
	const record = expectRecord(value, path);
	rejectUnknown(
		record,
		['acquiredMinAttempts', 'acquiredMaxErrorRate', 'fragileMinAttempts', 'fragileMinErrorRate'],
		path
	);
	return {
		acquiredMinAttempts: expectAtLeastOne(
			record['acquiredMinAttempts'],
			`${path}.acquiredMinAttempts`
		),
		acquiredMaxErrorRate: expectRate(
			record['acquiredMaxErrorRate'],
			`${path}.acquiredMaxErrorRate`
		),
		fragileMinAttempts: expectAtLeastOne(
			record['fragileMinAttempts'],
			`${path}.fragileMinAttempts`
		),
		fragileMinErrorRate: expectRate(record['fragileMinErrorRate'], `${path}.fragileMinErrorRate`)
	};
}

/** One sentence for each platform it names, at least one: a platform it does not name reads `intro`. */
function parseIntroByPlatform(
	value: unknown,
	path: string
): Partial<Record<LayoutPlatform, string>> {
	const record = expectRecord(value, path);
	rejectUnknown(record, LAYOUT_PLATFORMS, path);
	const intros = LAYOUT_PLATFORMS.flatMap((platform) =>
		record[platform] === undefined
			? []
			: [[platform, expectString(record[platform], `${path}.${platform}`)] as const]
	);
	if (intros.length === 0) fail(path, 'expected an instruction for at least one platform');
	return Object.fromEntries(intros);
}

/**
 * The keys a sentence of the instruction may show: those the lesson brings, the capitals it
 * unlocks, and the key that erases in a lesson of repairs. A lesson that works none has no steps.
 */
function stepKeys(
	newChars: readonly string[],
	capitals: readonly string[],
	repairs: boolean
): ReadonlySet<string> {
	return new Set([...newChars, ...capitals, ...(repairs ? [ERASE_CHAR] : [])]);
}

/** Printable in a message: a space, a line break or the key that erases is named by its escape. */
function shownChar(char: string): string {
	return JSON.stringify(char);
}

/** One sentence per key or gesture, in the order they are said; two identical sentences are one. */
function parseSteps(value: unknown, keys: ReadonlySet<string>, path: string): LessonStep[] {
	const raw = expectArray(value, path);
	if (raw.length === 0) fail(path, 'expected at least one sentence');
	if (keys.size === 0) fail(path, 'a lesson that shows no key has no sentence to say with it');
	const said = new Set<string>();
	return raw.map((item, i) => {
		const itemPath = `${path}[${i}]`;
		const record = expectRecord(item, itemPath);
		rejectUnknown(record, ['char', 'text'], itemPath);
		const char = typeof record['char'] === 'string' ? record['char'].normalize('NFC') : '';
		if (!keys.has(char)) {
			fail(
				`${itemPath}.char`,
				`expected a key of the lesson: ${[...keys].map(shownChar).join(', ')}`
			);
		}
		const text = expectString(record['text'], `${itemPath}.text`);
		if (said.has(text)) fail(`${itemPath}.text`, `duplicate sentence "${text}"`);
		said.add(text);
		return { char, text };
	});
}

/** The rules that make the wait of the hand follow the time of the child: all three, or none. */
const PERSONAL_HESITATION = [
	'hesitationFactor',
	'hesitationMinKeys',
	'hesitationMinCorrect'
] as const;

function parsePersonalHesitation(
	record: Record<string, unknown>,
	hesitationMs: number | undefined,
	path: string
): Pick<HandGuideRules, (typeof PERSONAL_HESITATION)[number]> {
	const given = PERSONAL_HESITATION.filter((name) => record[name] !== undefined);
	if (given.length === 0) return {};
	const missing = PERSONAL_HESITATION.find((name) => record[name] === undefined);
	if (missing !== undefined) {
		fail(`${path}.${missing}`, `expected with ${given.join(', ')}: the three rules go together`);
	}
	if (hesitationMs === undefined || hesitationMs <= 0) {
		fail(`${path}.hesitationFactor`, 'expected with a positive hesitationMs, the shortest wait');
	}
	const hesitationFactor = expectNumber(record['hesitationFactor'], `${path}.hesitationFactor`);
	if (hesitationFactor < 1) fail(`${path}.hesitationFactor`, 'expected a number of at least 1');
	return {
		hesitationFactor,
		hesitationMinKeys: expectAtLeastOne(record['hesitationMinKeys'], `${path}.hesitationMinKeys`),
		hesitationMinCorrect: expectAtLeastOne(
			record['hesitationMinCorrect'],
			`${path}.hesitationMinCorrect`
		)
	};
}

function parseHandGuide(value: unknown, path: string): HandGuideRules {
	const record = expectRecord(value, path);
	rejectUnknown(
		record,
		['everyKeyUntil', 'newKeysUntil', 'hesitationMs', ...PERSONAL_HESITATION],
		path
	);
	const everyKeyUntil = expectInteger(record['everyKeyUntil'], `${path}.everyKeyUntil`);
	const newKeysUntil = expectInteger(record['newKeysUntil'], `${path}.newKeysUntil`);
	if (everyKeyUntil < 0) fail(`${path}.everyKeyUntil`, 'expected an integer of at least 0');
	if (newKeysUntil < everyKeyUntil) {
		fail(`${path}.newKeysUntil`, 'expected at least everyKeyUntil');
	}
	const hesitationMs =
		record['hesitationMs'] === undefined
			? undefined
			: expectInteger(record['hesitationMs'], `${path}.hesitationMs`);
	if (hesitationMs !== undefined && hesitationMs < 0) {
		fail(`${path}.hesitationMs`, 'expected an integer of at least 0');
	}
	return {
		everyKeyUntil,
		newKeysUntil,
		...(hesitationMs === undefined ? {} : { hesitationMs }),
		...parsePersonalHesitation(record, hesitationMs, path)
	};
}

function parseMix(value: unknown, path: string): ExerciseMix {
	const record = expectRecord(value, path);
	rejectUnknown(record, MIX_KEYS, path);
	const [drills, words, phrases] = MIX_KEYS.map((key) =>
		expectNonNegative(record[key], `${path}.${key}`)
	) as [number, number, number];
	if (drills + words + phrases <= 0) fail(path, 'expected at least one positive weight');
	return { drills, words, phrases };
}

function parseUnlocks(value: unknown, path: string): LessonUnlock[] {
	const unlocks: LessonUnlock[] = [];
	expectArray(value, path).forEach((raw, i) => {
		const unlock = KNOWN_UNLOCKS.find((known) => known === raw);
		if (unlock === undefined) fail(`${path}[${i}]`, `expected one of: ${KNOWN_UNLOCKS.join(', ')}`);
		if (unlocks.includes(unlock)) fail(`${path}[${i}]`, `duplicate unlock "${unlock}"`);
		unlocks.push(unlock);
	});
	return unlocks;
}

function parseWord(value: unknown, known: ReadonlySet<string>, path: string): string {
	const word = expectString(value, path).normalize('NFC');
	const graphemes = toGraphemes(word);
	if (word.startsWith(SPACE) || word.endsWith(SPACE)) {
		fail(path, 'a word must not start or end with a space');
	}
	graphemes.forEach((grapheme, i) => {
		if (CONTROL_PATTERN.test(grapheme)) fail(path, 'a word must only contain printable characters');
		if (!known.has(grapheme)) fail(path, `character "${grapheme}" is not learned at this stage`);
		if (grapheme === SPACE && graphemes[i - 1] === SPACE) {
			fail(path, 'a word must not contain two spaces in a row');
		}
		if (
			i >= MAX_IDENTICAL_IN_A_ROW &&
			graphemes.slice(i - MAX_IDENTICAL_IN_A_ROW, i).every((g) => g === grapheme)
		) {
			fail(path, `character "${grapheme}" appears three times in a row`);
		}
	});
	return word;
}

/**
 * A warm-up group holds once each new character still below the minimum, so the minimum needs as
 * many groups; a single known character fills its groups, which must then differ in length.
 */
function checkMinimumFits(
	lesson: LessonDefinition,
	typable: number,
	newCharMinCount: number,
	path: string
): void {
	if (lesson.newChars.length === 0 || newCharMinCount === 0) return;
	if (newCharMinCount > lesson.groupCount) {
		fail(
			`${path}.groupCount`,
			`expected at least ${newCharMinCount} groups to ask each new character ${newCharMinCount} times (rules.newCharMinCount)`
		);
	}
	const [min, max] = lesson.groupLength;
	if (typable < 2 && min === max && newCharMinCount > max) {
		fail(
			`${path}.groupCount`,
			`asking the only known character ${newCharMinCount} times (rules.newCharMinCount) needs identical consecutive groups`
		);
	}
}

function checkGeneratable(
	lesson: LessonDefinition,
	learned: ReadonlySet<string>,
	newCharMinCount: number,
	path: string
): void {
	const [min, max] = lesson.groupLength;
	const typable = [...learned].filter((char) => char !== SPACE && char !== LINE_BREAK).length;
	if (typable === 0) fail(`${path}.newChars`, 'no typable character is known at this stage');
	if (typable < 2 && max > MAX_IDENTICAL_IN_A_ROW) {
		fail(`${path}.groupLength`, 'a single known character cannot fill groups longer than 2');
	}
	if (typable < 2 && lesson.groupCount > 1 && min === max && lesson.words.length === 0) {
		fail(`${path}.groupCount`, 'not enough variety to avoid identical consecutive groups');
	}
	if (lesson.newChars.includes(SPACE) && min < MIN_SPACE_GROUP_LENGTH) {
		fail(
			`${path}.groupLength`,
			`a lesson that introduces the space needs groups of at least ${MIN_SPACE_GROUP_LENGTH}`
		);
	}
	if (lesson.newChars.length > lesson.groupCount) {
		fail(`${path}.groupCount`, 'expected at least one group per new character');
	}
	if (lesson.newChars.length > max) {
		fail(`${path}.groupLength`, 'expected groups long enough to hold all the new characters');
	}
	checkMinimumFits(lesson, typable, newCharMinCount, path);
}

/**
 * A warm-up written by hand: groups typed as they are, each one like a word of the lesson, at
 * least as long as its shortest group and no longer than a whole exercise, two in a row never the
 * same, asking each new character at least `minCount` times in all (`rule` names where it comes
 * from).
 */
function parseWarmUp(
	value: unknown,
	newChars: readonly string[],
	unlocksCapitals: boolean,
	known: ReadonlySet<string>,
	[minLength, maxLength]: readonly [number, number],
	{ minCount, rule }: { readonly minCount: number; readonly rule: string },
	path: string
): string[] {
	if (newChars.length === 0 && !unlocksCapitals) {
		fail(path, 'only a lesson with new characters, or that unlocks capitals, has a warm-up');
	}
	const raw = expectArray(value, path);
	if (raw.length === 0) fail(path, 'expected at least one group');
	const groups: string[] = [];
	raw.forEach((item, i) => {
		const group = parseWarmUpGroup(item, known, [minLength, maxLength], `${path}[${i}]`);
		if (group === groups.at(-1)) fail(`${path}[${i}]`, 'the same group twice in a row');
		groups.push(group);
	});
	const counts = new Map<string, number>();
	for (const group of groups) {
		for (const char of toGraphemes(group)) counts.set(char, (counts.get(char) ?? 0) + 1);
	}
	for (const char of newChars) {
		if ((counts.get(char) ?? 0) < minCount) {
			fail(path, `expected "${char}" at least ${minCount} times (rules.${rule})`);
		}
	}
	return groups;
}

function parseWarmUpGroup(
	value: unknown,
	known: ReadonlySet<string>,
	[minLength, maxLength]: readonly [number, number],
	path: string
): string {
	const group = parseWord(value, known, path);
	const length = toGraphemes(group).length;
	if (length < minLength || length > maxLength) {
		fail(
			path,
			`expected ${minLength} to ${maxLength} characters: a group of the lesson at least, a whole exercise at most`
		);
	}
	return group;
}

function isCapital(char: string): boolean {
	return CAPITAL_PATTERN.test(char);
}

function countOf(group: string, matches: (char: string) => boolean): number {
	return toGraphemes(group).filter(matches).length;
}

/**
 * The reserve of a warm-up written by hand. Whatever the draw (one group for each place, the
 * written one or one of its alternatives), no group comes twice, each new character is asked
 * `minCount` times at least, the capitals of a lesson that unlocks them are as many as written,
 * and the length stays within `slack` characters of the warm-up as written.
 */
function parseWarmUpReserve(
	value: unknown,
	warmUp: readonly string[],
	newChars: readonly string[],
	unlocksCapitals: boolean,
	known: ReadonlySet<string>,
	lengths: readonly [number, number],
	{ minCount, rule }: { readonly minCount: number; readonly rule: string },
	slack: number | undefined,
	path: string
): WarmUpReserve {
	const record = expectRecord(value, path);
	rejectUnknown(record, ['alternatives', 'keepFirst'], path);
	const keepFirst = record['keepFirst'];
	if (keepFirst !== undefined && typeof keepFirst !== 'boolean') {
		fail(`${path}.keepFirst`, 'expected true or false');
	}
	const seen = new Set<string>();
	warmUp.forEach((group) => {
		if (seen.has(group)) fail(path, `"${group}" is written twice: a draw could type it twice`);
		seen.add(group);
	});

	let alternatives: string[][] | undefined;
	if (record['alternatives'] !== undefined) {
		const here = `${path}.alternatives`;
		const raw = expectArray(record['alternatives'], here);
		if (raw.length !== warmUp.length) {
			fail(here, `expected ${warmUp.length} lists, one for each group of the warm-up`);
		}
		alternatives = raw.map((list, place) =>
			expectArray(list, `${here}[${place}]`).map((item, i) => {
				const at = `${here}[${place}][${i}]`;
				const group = parseWarmUpGroup(item, known, lengths, at);
				if (seen.has(group)) fail(at, `duplicate group "${group}"`);
				seen.add(group);
				const written = warmUp[place] as string;
				if (unlocksCapitals && countOf(group, isCapital) < countOf(written, isCapital)) {
					fail(at, `expected at least as many capitals as "${written}"`);
				}
				return group;
			})
		);
	}

	const options = warmUp.map((group, place) => [group, ...(alternatives?.[place] ?? [])]);
	for (const char of newChars) {
		const least = options.reduce(
			(sum, list) => sum + Math.min(...list.map((group) => countOf(group, (c) => c === char))),
			0
		);
		if (least < minCount) {
			fail(path, `expected "${char}" at least ${minCount} times whatever the draw (rules.${rule})`);
		}
	}
	if (slack !== undefined) {
		const lengthOf = (group: string) => toGraphemes(group).length;
		const total = (pick: (list: readonly number[]) => number) =>
			options.reduce((sum, list) => sum + pick(list.map(lengthOf)), 0);
		const written = warmUp.reduce((sum, group) => sum + lengthOf(group), 0);
		const longest = total((list) => Math.max(...list));
		const shortest = total((list) => Math.min(...list));
		if (longest - written > slack || written - shortest > slack) {
			fail(
				path,
				`a draw has ${shortest} to ${longest} characters, more than ${slack} away from the ${written} written (rules.warmUpReserveSlack)`
			);
		}
	}
	return {
		...(alternatives === undefined ? {} : { alternatives }),
		...(keepFirst === true ? { keepFirst: true } : {})
	};
}

/** A group arrives begun after at least one right grapheme, and leaves at least one to type. */
const MIN_REPAIR_GROUP_LENGTH = 2;

function parseRepair(value: unknown, minGroupLength: number, path: string): RepairRules {
	const record = expectRecord(value, path);
	rejectUnknown(record, ['share', 'maxPending'], path);
	const share = expectRate(record['share'], `${path}.share`);
	const maxPending = expectAtLeastOne(record['maxPending'], `${path}.maxPending`);
	if (minGroupLength < MIN_REPAIR_GROUP_LENGTH) {
		fail(
			path,
			`expected groups of at least ${MIN_REPAIR_GROUP_LENGTH} characters (groupLength), to arrive begun`
		);
	}
	return { share, maxPending };
}

function parseLesson(
	value: unknown,
	introduced: Introduced,
	lessonIds: Set<string>,
	language: string,
	rules: ProgressionRules,
	worldId: string,
	path: string
): LessonDefinition {
	const record = expectRecord(value, path);
	rejectUnknown(
		record,
		[
			'id',
			'title',
			'intro',
			'introByPlatform',
			'steps',
			'newChars',
			'words',
			'mix',
			'unlocks',
			'groupCount',
			'targetLength',
			'groupLength',
			'warmUp',
			'warmUpReserve',
			'repair',
			'optional',
			'tour'
		],
		path
	);
	const optional = record['optional'];
	if (optional !== undefined && typeof optional !== 'boolean') {
		fail(`${path}.optional`, 'expected true or false');
	}
	const isDetour = optional === true;
	// A tour asks what a detour brought only of the child who passed it: it does not know it.
	const knowsDetours = isDetour && record['tour'] === undefined;
	const id = expectId(record['id'], 'lesson', language, `${path}.id`);
	if (lessonIds.has(id)) fail(`${path}.id`, `duplicate lesson id "${id}"`);
	lessonIds.add(id);
	const title = expectString(record['title'], `${path}.title`);
	const intro = expectString(record['intro'], `${path}.intro`);
	const introByPlatform =
		record['introByPlatform'] === undefined
			? undefined
			: parseIntroByPlatform(record['introByPlatform'], `${path}.introByPlatform`);

	const newChars = expectArray(record['newChars'], `${path}.newChars`).map((raw, i) => {
		const char = expectGrapheme(raw, `${path}.newChars[${i}]`);
		if (knownChars(introduced).has(char) || introduced.detours.has(char)) {
			fail(`${path}.newChars[${i}]`, `character "${char}" is already introduced`);
		}
		(isDetour ? introduced.detours : introduced.chars).add(char);
		return char;
	});

	const mix = parseMix(record['mix'], `${path}.mix`);
	const unlocks = parseUnlocks(record['unlocks'], `${path}.unlocks`);
	if (isDetour && unlocks.length > 0) {
		fail(`${path}.unlocks`, 'a detour unlocks nothing: the lessons after it do not wait for it');
	}
	if (unlocks.includes('uppercase')) introduced.uppercase = true;

	const groupCount = expectInteger(record['groupCount'], `${path}.groupCount`);
	if (groupCount < 1) fail(`${path}.groupCount`, 'expected at least 1');
	const targetLength = expectInteger(record['targetLength'], `${path}.targetLength`);
	if (targetLength < 1) fail(`${path}.targetLength`, 'expected at least 1');
	const rawLength = expectArray(record['groupLength'], `${path}.groupLength`);
	if (rawLength.length !== 2) fail(`${path}.groupLength`, 'expected [min, max]');
	const min = expectInteger(rawLength[0], `${path}.groupLength[0]`);
	const max = expectInteger(rawLength[1], `${path}.groupLength[1]`);
	if (min < 1) fail(`${path}.groupLength[0]`, 'expected at least 1');
	if (max < min) fail(`${path}.groupLength[1]`, 'expected a value not below the minimum');

	const known = knownChars(introduced);
	if (knowsDetours) for (const char of introduced.detours) known.add(char);
	const words: string[] = [];
	expectArray(record['words'], `${path}.words`).forEach((raw, i) => {
		const word = parseWord(raw, known, `${path}.words[${i}]`);
		if (words.includes(word)) fail(`${path}.words[${i}]`, `duplicate word "${word}"`);
		words.push(word);
	});

	const writtenLengths = [min, Math.max(max, targetLength)] as const;
	const writtenMinimum =
		rules.writtenWarmUpMinCount === undefined
			? { minCount: rules.newCharMinCount, rule: 'newCharMinCount' }
			: { minCount: rules.writtenWarmUpMinCount, rule: 'writtenWarmUpMinCount' };
	const warmUp =
		record['warmUp'] === undefined
			? undefined
			: parseWarmUp(
					record['warmUp'],
					newChars,
					unlocks.includes('uppercase'),
					known,
					writtenLengths,
					writtenMinimum,
					`${path}.warmUp`
				);
	if (record['warmUpReserve'] !== undefined && warmUp === undefined) {
		fail(`${path}.warmUpReserve`, 'only a warm-up written by hand has a reserve');
	}
	const warmUpReserve =
		record['warmUpReserve'] === undefined || warmUp === undefined
			? undefined
			: parseWarmUpReserve(
					record['warmUpReserve'],
					warmUp,
					newChars,
					unlocks.includes('uppercase'),
					known,
					writtenLengths,
					writtenMinimum,
					rules.warmUpReserveSlack,
					`${path}.warmUpReserve`
				);

	const repair =
		record['repair'] === undefined
			? undefined
			: parseRepair(record['repair'], min, `${path}.repair`);
	const unlockedCapitals = unlocks.includes('uppercase')
		? [...known].filter((char) => CAPITAL_PATTERN.test(char))
		: [];
	const steps =
		record['steps'] === undefined
			? undefined
			: parseSteps(
					record['steps'],
					stepKeys(newChars, unlockedCapitals, repair !== undefined),
					`${path}.steps`
				);

	const parsed: LessonDefinition = {
		id,
		title,
		intro,
		...(introByPlatform === undefined ? {} : { introByPlatform }),
		...(steps === undefined ? {} : { steps }),
		newChars,
		words,
		mix,
		unlocks,
		groupCount,
		targetLength,
		groupLength: [min, max],
		...(warmUp === undefined ? {} : { warmUp }),
		...(warmUpReserve === undefined ? {} : { warmUpReserve }),
		...(repair === undefined ? {} : { repair }),
		...(isDetour ? { optional: true as const } : {})
	};
	const lesson: LessonDefinition =
		record['tour'] === undefined
			? parsed
			: { ...parsed, tour: parseTour(record['tour'], parsed, worldId, rules, `${path}.tour`) };
	checkGeneratable(lesson, known, rules.newCharMinCount, path);
	if (warmUp !== undefined && warmUp.length > groupCount) {
		fail(`${path}.warmUp`, `expected at most ${groupCount} groups (groupCount)`);
	}
	const warmUpGroups = warmUp?.length ?? (newChars.length === 0 ? 0 : rules.newCharMinCount);
	if (rules.storyPhraseEvery !== undefined && warmUpGroups >= groupCount) {
		fail(
			`${path}.groupCount`,
			`expected more than ${warmUpGroups} groups to leave room for a story phrase after the warm-up (rules.storyPhraseEvery)`
		);
	}
	return lesson;
}

function parseWorld(
	value: unknown,
	introduced: Introduced,
	lessonIds: Set<string>,
	worldIds: Set<string>,
	language: string,
	rules: ProgressionRules,
	path: string
): WorldDefinition {
	const record = expectRecord(value, path);
	rejectUnknown(record, ['id', 'title', 'themeId', 'gameIds', 'errorPolicy', 'lessons'], path);
	const errorPolicy = record['errorPolicy'];
	if (errorPolicy !== undefined && errorPolicy !== 'retry' && errorPolicy !== 'backspace') {
		fail(`${path}.errorPolicy`, 'expected one of: retry, backspace');
	}
	const id = expectId(record['id'], 'world', language, `${path}.id`);
	if (worldIds.has(id)) fail(`${path}.id`, `duplicate world id "${id}"`);
	worldIds.add(id);

	const rawGames = expectArray(record['gameIds'], `${path}.gameIds`);
	if (rawGames.length === 0) fail(`${path}.gameIds`, 'expected at least one game');
	const gameIds: string[] = [];
	rawGames.forEach((raw, i) => {
		const gameId = expectSlug(raw, `${path}.gameIds[${i}]`);
		if (gameIds.includes(gameId)) fail(`${path}.gameIds[${i}]`, `duplicate game id "${gameId}"`);
		gameIds.push(gameId);
	});

	const rawLessons = expectArray(record['lessons'], `${path}.lessons`);
	if (rawLessons.length === 0) fail(`${path}.lessons`, 'expected at least one lesson');
	const lessons = rawLessons.map((lesson, i) =>
		parseLesson(lesson, introduced, lessonIds, language, rules, id, `${path}.lessons[${i}]`)
	);
	if (lessons[0]?.optional === true) {
		fail(`${path}.lessons[0].optional`, 'a world starts with a lesson on the way, not a detour');
	}
	lessons.forEach((lesson, i) => {
		if (lesson.tour !== undefined && i !== lessons.length - 1) {
			fail(`${path}.lessons[${i}].tour`, 'a tour ends its world: expected its last lesson');
		}
	});
	return {
		id,
		title: expectString(record['title'], `${path}.title`),
		themeId: expectString(record['themeId'], `${path}.themeId`),
		gameIds,
		...(errorPolicy === undefined ? {} : { errorPolicy }),
		lessons
	};
}

export function parseProgression(data: unknown): ProgressionDefinition {
	const root = expectRecord(data, 'progression');
	rejectUnknown(
		root,
		['schemaVersion', 'id', 'locale', 'layoutIds', 'rules', 'worlds'],
		'progression'
	);
	if (root['schemaVersion'] !== 1) fail('progression.schemaVersion', 'expected 1');

	const locale = expectString(root['locale'], 'progression.locale');
	let language: string;
	try {
		Intl.getCanonicalLocales(locale);
		language = new Intl.Locale(locale).language;
	} catch {
		fail('progression.locale', 'expected a BCP 47 language tag');
	}
	const id = expectId(root['id'], 'progression', language, 'progression.id');

	const rawLayouts = expectArray(root['layoutIds'], 'progression.layoutIds');
	if (rawLayouts.length === 0) fail('progression.layoutIds', 'expected at least one layout');
	const layoutIds: string[] = [];
	rawLayouts.forEach((raw, i) => {
		const path = `progression.layoutIds[${i}]`;
		const layoutId = expectString(raw, path);
		if (!LAYOUT_ID_PATTERN.test(layoutId)) fail(path, 'invalid layout id');
		if (layoutIds.includes(layoutId)) fail(path, `duplicate layout id "${layoutId}"`);
		layoutIds.push(layoutId);
	});

	const rules = parseRules(root['rules'], 'progression.rules');

	const rawWorlds = expectArray(root['worlds'], 'progression.worlds');
	if (rawWorlds.length === 0) fail('progression.worlds', 'expected at least one world');
	const introduced: Introduced = {
		chars: new Set<string>(),
		detours: new Set<string>(),
		uppercase: false
	};
	const lessonIdSet = new Set<string>();
	const worldIdSet = new Set<string>();
	const worlds = rawWorlds.map((world, i) =>
		parseWorld(
			world,
			introduced,
			lessonIdSet,
			worldIdSet,
			language,
			rules,
			`progression.worlds[${i}]`
		)
	);

	// An exercise that grows never has fewer groups nor a shorter aim than a lesson gives it.
	const { maxGroupCount, maxTargetLength } = rules;
	worlds.forEach((world, w) => {
		world.lessons.forEach((lesson, l) => {
			const path = `progression.worlds[${w}].lessons[${l}]`;
			if (maxGroupCount !== undefined && lesson.groupCount > maxGroupCount) {
				fail(`${path}.groupCount`, `expected at most ${maxGroupCount} (rules.maxGroupCount)`);
			}
			if (maxTargetLength !== undefined && lesson.targetLength > maxTargetLength) {
				fail(`${path}.targetLength`, `expected at most ${maxTargetLength} (rules.maxTargetLength)`);
			}
		});
	});

	const { freeNote } = rules;
	if (freeNote !== undefined) {
		const offering = worlds.slice(freeNote.fromWorld - 1).flatMap((world) => world.lessons);
		freeNote.afterLessons.forEach((lessonId, i) => {
			if (!offering.some((lesson) => lesson.id === lessonId)) {
				fail(
					`progression.rules.freeNote.afterLessons[${i}]`,
					`expected a lesson from world ${freeNote.fromWorld} on`
				);
			}
		});
	}

	return { schemaVersion: 1, id, locale, layoutIds, rules, worlds };
}

export function lessonIds(progression: ProgressionDefinition): string[] {
	return progression.worlds.flatMap((world) => world.lessons.map((lesson) => lesson.id));
}

export function findLesson(
	progression: ProgressionDefinition,
	lessonId: string
): LessonDefinition | undefined {
	for (const world of progression.worlds) {
		const lesson = world.lessons.find((candidate) => candidate.id === lessonId);
		if (lesson !== undefined) return lesson;
	}
	return undefined;
}

/**
 * The instruction of a lesson, said and shown to a child whose layout is made for `platform`: the
 * sentence written for that platform, else the common one (audit P-09).
 */
export function lessonIntro(lesson: LessonDefinition, platform: LayoutPlatform): string {
	return lesson.introByPlatform?.[platform] ?? lesson.intro;
}

/** A detour: a lesson nothing waits for (`LessonDefinition.optional`). */
export function isDetour(lesson: LessonDefinition): boolean {
	return lesson.optional === true;
}

/** A grand tour: the detour that ends a world and goes over its keys (`LessonDefinition.tour`). */
export function isTour(lesson: LessonDefinition): boolean {
	return lesson.tour !== undefined;
}

/** The grand tour of a world, when it has one. */
export function tourOfWorld(
	progression: ProgressionDefinition,
	worldId: string
): LessonDefinition | undefined {
	return progression.worlds
		.find((world) => world.id === worldId)
		?.lessons.find((lesson) => lesson.tour?.worldId === worldId);
}

/**
 * The keys a world brings on the way, in their order: the new characters of its lessons that are
 * not detours. What every child of the world has learned there, whatever the detours taken.
 */
export function wayCharsOfWorld(progression: ProgressionDefinition, worldId: string): string[] {
	const world = progression.worlds.find((candidate) => candidate.id === worldId);
	return (world?.lessons ?? [])
		.filter((lesson) => !isDetour(lesson))
		.flatMap((lesson) => lesson.newChars);
}

/**
 * Rank of a lesson among those on the way, from 1: the number the child reads. `null` for a
 * detour, which has none, and for a lesson the progression does not have.
 */
export function lessonNumber(progression: ProgressionDefinition, lessonId: string): number | null {
	let number = 0;
	for (const world of progression.worlds) {
		for (const lesson of world.lessons) {
			if (!isDetour(lesson)) number += 1;
			if (lesson.id === lessonId) return isDetour(lesson) ? null : number;
		}
	}
	return null;
}

/**
 * Characters known up to this lesson, in the order they are brought. `detours`: whether the
 * characters of the detours before it count; those of a detour always count in that detour and in
 * the ones after it, except in a grand tour, which counts on them only for a child who passed
 * them (`detourChars`).
 */
function charsUpTo(
	progression: ProgressionDefinition,
	lessonId: string,
	detours: boolean
): string[] {
	const brought: { readonly char: string; readonly detour: boolean }[] = [];
	let uppercase = false;
	for (const world of progression.worlds) {
		for (const lesson of world.lessons) {
			for (const char of lesson.newChars) brought.push({ char, detour: isDetour(lesson) });
			if (lesson.unlocks.includes('uppercase')) uppercase = true;
			if (lesson.id === lessonId) {
				const inDetour = isDetour(lesson) && !isTour(lesson);
				const learned = brought
					.filter((entry) => detours || inDetour || !entry.detour)
					.map((entry) => entry.char);
				if (!uppercase) return learned;
				const present = new Set(learned);
				return [...learned, ...capitalsOf(learned).filter((capital) => !present.has(capital))];
			}
		}
	}
	throw new RangeError(`Unknown lesson: ${lessonId}`);
}

/**
 * Characters every child knows at this lesson, this lesson included. What a detour brings is
 * known in that detour and in the detours after it only: a lesson on the way never counts on it,
 * and neither does a grand tour.
 */
export function learnedChars(progression: ProgressionDefinition, lessonId: string): string[] {
	return charsUpTo(progression, lessonId, false);
}

/**
 * Characters a child may know at this lesson: `learnedChars`, and what the detours before it
 * bring. A text may use them; it is then offered only to a child who took the detour.
 */
export function reachableChars(progression: ProgressionDefinition, lessonId: string): string[] {
	return charsUpTo(progression, lessonId, true);
}

/** Characters a lesson brings: its new characters, and the capitals it unlocks. */
export function freshChars(progression: ProgressionDefinition, lessonId: string): string[] {
	const lesson = findLesson(progression, lessonId);
	if (lesson === undefined) throw new RangeError(`Unknown lesson: ${lessonId}`);
	const capitals = lesson.unlocks.includes('uppercase')
		? learnedChars(progression, lessonId).filter((char) => CAPITAL_PATTERN.test(char))
		: [];
	return [...lesson.newChars, ...capitals];
}
