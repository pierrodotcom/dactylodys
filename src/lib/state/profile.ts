import { AMBIENCE_IDS } from '../audio/ambience';
import { parseGhostRun } from '../engine/ghost/ghost';
import type { GhostRun } from '../engine/ghost/types';
import { toGraphemes } from '../engine/graphemes';
import { emptyJourney, PART_KINDS } from '../engine/journey/state';
import type { JourneyCopy, JourneyState, StopVisit } from '../engine/journey/types';
import { AGE_BANDS } from '../engine/progression/banks';
import { emptyProgress } from '../engine/progression/progress';
import type {
	CharProgress,
	CharSample,
	HandGuidePreference,
	LessonProgress,
	ProgressState,
	StarCount
} from '../engine/progression/types';
import {
	FINGERING_PROFILE_IDS,
	LAYOUT_IDS,
	type FingeringProfileId,
	type LayoutId
} from '../keyboard/layout-ids';
import type { LayoutPlatform } from '../keyboard/types';
import type {
	AmbiencePreference,
	CharDay,
	CompanionChoice,
	ErrorPolicyPreference,
	HandDrawing,
	HandwritingSample,
	KeyboardSample,
	HelpQuestRecord,
	HideoutAmbience,
	HideoutState,
	KeyboardColors,
	MotionPreference,
	PlacedAt,
	PlacedObject,
	PlacedSize,
	Profile,
	SessionLength,
	SessionRecord,
	Settings,
	TextScale,
	TextSpacing,
	ThemePreference
} from './types';

const DEFAULT_LAYOUT_BY_PLATFORM: Readonly<Record<LayoutPlatform, LayoutId>> = {
	pc: 'fr-fr-azerty-pc',
	mac: 'fr-fr-azerty-mac'
};
const DEFAULT_FINGERING_PROFILE_ID: FingeringProfileId = 'ten-fingers-iso';
const DEFAULT_SETTINGS_COMMON = {
	fingeringProfileId: DEFAULT_FINGERING_PROFILE_ID,
	soundEnabled: true,
	voiceEnabled: true,
	theme: 'system',
	motion: 'system',
	textScale: 'md',
	textSpacing: 'normal',
	showKeyboard: true,
	handGuide: 'auto',
	handDrawing: 'filled',
	keyboardColors: 'all',
	errorPolicy: 'world',
	sessionLength: 'normal',
	keyboardFade: true,
	hiddenWords: true,
	effects: true,
	ambience: 'none',
	ageBand: '8-9'
} as const satisfies Omit<Settings, 'layoutId'>;

const THEMES = ['system', 'light', 'dark'] as const satisfies readonly ThemePreference[];
const MOTIONS = ['system', 'reduced', 'full'] as const satisfies readonly MotionPreference[];
const HAND_GUIDES = ['auto', 'always', 'off'] as const satisfies readonly HandGuidePreference[];
/** In the order the child reads them: filled first, the default. */
export const HAND_DRAWINGS = ['filled', 'outline'] as const satisfies readonly HandDrawing[];
export const KEYBOARD_COLORS = ['all', 'finger'] as const satisfies readonly KeyboardColors[];
const ERROR_POLICIES = [
	'world',
	'backspace',
	'retry'
] as const satisfies readonly ErrorPolicyPreference[];
export const SESSION_LENGTHS = [
	'short',
	'normal',
	'long'
] as const satisfies readonly SessionLength[];
const TEXT_SCALES = ['md', 'lg', 'xl'] as const satisfies readonly TextScale[];
const TEXT_SPACINGS = ['normal', 'wide', 'wider'] as const satisfies readonly TextSpacing[];
const AMBIENCES = ['none', ...AMBIENCE_IDS] as const satisfies readonly AmbiencePreference[];
export const HIDEOUT_AMBIENCES = [
	'day',
	'evening',
	'party'
] as const satisfies readonly HideoutAmbience[];
/** From the smallest to the largest. */
export const PLACED_SIZES = [
	'small',
	'normal',
	'large',
	'huge'
] as const satisfies readonly PlacedSize[];
const STAR_COUNTS = [0, 1, 2, 3] as const satisfies readonly StarCount[];

/** Version of the profiles this code writes; older ones go through `migrations.ts` first. */
export const PROFILE_SCHEMA_VERSION = 26;
/** Bounds of a nickname, in graphemes. */
export const MIN_NAME_LENGTH = 1;
export const MAX_NAME_LENGTH = 20;
const MAX_ACCURACY = 100;
/** Time zones of the world lie from 12 hours behind UTC to 14 hours ahead: a margin either way. */
const MAX_UTC_OFFSET_MINUTES = 14 * 60;
const MS_PER_MINUTE = 60_000;
const LOCAL_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_DAY_LENGTH = 10;
const CONTROL_CHARACTER_PATTERN = /\p{Cc}/u;

const PROFILE_KEYS = [
	'schemaVersion',
	'id',
	'name',
	'createdAt',
	'calibrated',
	'settings',
	'progress',
	'companion',
	'lastGameByWorld',
	'ghosts',
	'earnedRewardIds',
	'helpQuest',
	'gamePlays',
	'sessions',
	'practiceDays',
	'handwritingSamples',
	'keyboardSamples',
	'adultWords',
	'openedWorldIds',
	'keptOpenLessonIds',
	'setAsideLessonIds',
	'hideout',
	'charDays',
	'journey'
] as const satisfies readonly (keyof Profile)[];
const HIDEOUT_KEYS = ['ambience', 'objects'] as const satisfies readonly (keyof HideoutState)[];
const PLACED_OBJECT_KEYS = [
	'objectId',
	'roomId',
	'at',
	'flipped',
	'size'
] as const satisfies readonly (keyof PlacedObject)[];
/** Far beyond the drawing of any room: a guard against a damaged number, not a rule of layout. */
const MAX_HIDEOUT_COORDINATE = 10_000;
const CHAR_DAY_KEYS = ['day', 'attempts', 'errors'] as const satisfies readonly (keyof CharDay)[];
const SESSION_KEYS = [
	'lessonId',
	'gameId',
	'finishedAt',
	'utcOffsetMinutes',
	'durationMs',
	'totalKeystrokes',
	'correctKeystrokes',
	'errorCount',
	'accuracy',
	'correctCharsPerMinute',
	'stars',
	'passed'
] as const satisfies readonly (keyof SessionRecord)[];
/** Written only for a play measured with the rule it names: absent, never `undefined`. */
const SESSION_SPEED_RULE_KEY = 'speedRule' satisfies keyof SessionRecord;
const SESSION_SPEED_RULE = 2 satisfies SessionRecord['speedRule'];
const KEYBOARD_SAMPLE_KEYS = [
	'measuredAt',
	'textId',
	'wordsPerMinute',
	'accuracy'
] as const satisfies readonly (keyof KeyboardSample)[];
const HANDWRITING_KEYS = [
	'measuredAt',
	'wordsPerMinute'
] as const satisfies readonly (keyof HandwritingSample)[];
const SETTINGS_KEYS = [
	'layoutId',
	'fingeringProfileId',
	'soundEnabled',
	'voiceEnabled',
	'theme',
	'motion',
	'textScale',
	'textSpacing',
	'showKeyboard',
	'handGuide',
	'handDrawing',
	'keyboardColors',
	'errorPolicy',
	'sessionLength',
	'keyboardFade',
	'hiddenWords',
	'effects',
	'ambience',
	'ageBand'
] as const satisfies readonly (keyof Settings)[];
const PROGRESS_KEYS = ['lessons', 'chars'] as const;
const LESSON_PROGRESS_KEYS = ['bestAccuracy', 'stars', 'attempts', 'lastPlayedAt'] as const;
const CHAR_PROGRESS_KEYS = [
	'attempts',
	'errors',
	'recent'
] as const satisfies readonly (keyof CharProgress)[];
const CHAR_SAMPLE_KEYS = [
	'attempts',
	'errors',
	'latencyMs'
] as const satisfies readonly (keyof CharSample)[];
const COMPANION_KEYS = [
	'name',
	'colorId',
	'wornItemIds'
] as const satisfies readonly (keyof CompanionChoice)[];
const HELP_QUEST_KEYS = [
	'char',
	'lessonPlays'
] as const satisfies readonly (keyof HelpQuestRecord)[];
const JOURNEY_KEYS = [
	'visits',
	'seenIds',
	'copies'
] as const satisfies readonly (keyof JourneyState)[];
const VISIT_KEYS = [
	'stopId',
	'done',
	'gameIds',
	'timesFinished'
] as const satisfies readonly (keyof StopVisit)[];
const JOURNEY_COPY_KEYS = [
	'textId',
	'finishedAt',
	'correctCharsPerMinute',
	'accuracy',
	'lineCount'
] as const satisfies readonly (keyof JourneyCopy)[];
const UNNAMED = '';

export interface NewProfileInput {
	readonly id: string;
	readonly name: string;
	readonly now: number;
	readonly platform: LayoutPlatform;
}

export function defaultSettings(platform: LayoutPlatform): Settings {
	return { layoutId: DEFAULT_LAYOUT_BY_PLATFORM[platform], ...DEFAULT_SETTINGS_COMMON };
}

/**
 * The nickname as it is kept (NFC, trimmed), or `null` when it breaks the rules: the only
 * definition, used by the screens to explain a refusal before a profile is created.
 */
export function normalizeName(name: string): string | null {
	const text = name.normalize('NFC').trim().normalize('NFC');
	const length = toGraphemes(text).length;
	const valid =
		length >= MIN_NAME_LENGTH && length <= MAX_NAME_LENGTH && !CONTROL_CHARACTER_PATTERN.test(text);
	return valid ? text : null;
}

/*
 * Case and accents apart, as the children see them on the player screen: « Zoé » and « zoe »
 * cannot be told apart there. A space, a digit or a sign still makes two nicknames different.
 */
const NICKNAME_COLLATOR = new Intl.Collator(undefined, { sensitivity: 'base' });

function spacedOnce(name: string): string {
	return name.normalize('NFC').trim().replace(/\s+/gu, ' ');
}

/** Whether two children of one device would take these nicknames for the same one. */
export function sameNickname(one: string, other: string): boolean {
	return NICKNAME_COLLATOR.compare(spacedOnce(one), spacedOnce(other)) === 0;
}

/** The nickname of `names` that is the same as `name` (`sameNickname`), as it is written there. */
export function findNickname(name: string, names: readonly string[]): string | null {
	return names.find((other) => sameNickname(name, other)) ?? null;
}

function cleanName(name: string): string {
	const text = normalizeName(name);
	if (text === null) {
		throw new RangeError(
			`name must have ${MIN_NAME_LENGTH} to ${MAX_NAME_LENGTH} characters and no control character`
		);
	}
	return text;
}

function isTimestamp(value: unknown): value is number {
	return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function createProfile(input: NewProfileInput): Profile {
	if (input.id === '') throw new RangeError('id must not be empty');
	if (!isTimestamp(input.now)) throw new RangeError('now must be a non-negative integer');
	return {
		schemaVersion: PROFILE_SCHEMA_VERSION,
		id: input.id,
		name: cleanName(input.name),
		createdAt: input.now,
		calibrated: false,
		settings: defaultSettings(input.platform),
		progress: emptyProgress(),
		companion: { name: UNNAMED, colorId: null, wornItemIds: [] },
		lastGameByWorld: {},
		ghosts: {},
		earnedRewardIds: [],
		helpQuest: null,
		gamePlays: {},
		sessions: [],
		practiceDays: [],
		handwritingSamples: [],
		keyboardSamples: [],
		adultWords: [],
		openedWorldIds: [],
		keptOpenLessonIds: [],
		setAsideLessonIds: [],
		hideout: emptyHideout(),
		charDays: {},
		journey: emptyJourney()
	};
}

export function renameProfile(profile: Profile, name: string): Profile {
	return { ...profile, name: cleanName(name) };
}

export function updateSettings(profile: Profile, patch: Partial<Settings>): Profile {
	const defined = Object.entries(patch).filter(([, value]) => value !== undefined);
	const settings = parseSettings(
		{ ...profile.settings, ...Object.fromEntries(defined) },
		'settings'
	);
	return { ...profile, settings };
}

export function withProgress(profile: Profile, progress: ProgressState): Profile {
	return { ...profile, progress };
}

export function markCalibrated(profile: Profile): Profile {
	return { ...profile, calibrated: true };
}

/** The name is cleaned like a nickname; a blank one means the companion is not named yet. */
export function withCompanion(profile: Profile, companion: CompanionChoice): Profile {
	const blank = companion.name.trim() === UNNAMED;
	const name = blank ? UNNAMED : cleanName(companion.name);
	return { ...profile, companion: parseCompanion({ ...companion, name }, 'companion') };
}

export function withLastGame(profile: Profile, worldId: string, gameId: string): Profile {
	if (gameId === '') throw new RangeError('gameId must not be empty');
	return { ...profile, lastGameByWorld: { ...profile.lastGameByWorld, [worldId]: gameId } };
}

/** Replaces the ghost of the lesson: only the last passed play is raced against. */
export function withGhost(profile: Profile, lessonId: string, run: GhostRun): Profile {
	return { ...profile, ghosts: { ...profile.ghosts, [lessonId]: parseGhostRun(run) } };
}

/** Adds the identifiers not yet kept, after the others: an earned reward is never removed (ADR-027). */
export function withEarnedRewards(profile: Profile, rewardIds: readonly string[]): Profile {
	const added = rewardIds.filter(
		(id, index) => !profile.earnedRewardIds.includes(id) && rewardIds.indexOf(id) === index
	);
	if (added.length === 0) return profile;
	return {
		...profile,
		earnedRewardIds: parseEarnedRewards([...profile.earnedRewardIds, ...added], 'earnedRewardIds')
	};
}

/** One more play finished with this mini-game. */
export function withGamePlayed(profile: Profile, gameId: string): Profile {
	const id = expectIdentifier(gameId, 'gameId');
	const played = Object.hasOwn(profile.gamePlays, id) ? (profile.gamePlays[id] ?? 0) : 0;
	return { ...profile, gamePlays: { ...profile.gamePlays, [id]: played + 1 } };
}

export function withHelpQuest(profile: Profile, record: HelpQuestRecord): Profile {
	return { ...profile, helpQuest: parseHelpQuest(record, 'helpQuest') };
}

/** A world opened ahead by the adult, after the others; the same profile when it already is. */
export function withOpenedWorld(profile: Profile, worldId: string): Profile {
	const id = expectIdentifier(worldId, 'worldId');
	if (profile.openedWorldIds.includes(id)) return profile;
	return { ...profile, openedWorldIds: [...profile.openedWorldIds, id] };
}

/** Nothing set down yet, and no mood chosen. */
export function emptyHideout(): HideoutState {
	return { ambience: null, objects: [] };
}

/**
 * The hideout as the child arranged it, in place of the previous one. Which rooms, places and
 * rewards make sense is decided with the catalogue, by the caller.
 */
export function withHideout(profile: Profile, hideout: HideoutState): Profile {
	return { ...profile, hideout: parseHideout(hideout, 'hideout') };
}

export function withJourney(profile: Profile, journey: JourneyState): Profile {
	return { ...profile, journey };
}

/** The words given by the adult, in place of the previous ones; an empty list removes them. */
export function withAdultWords(profile: Profile, words: readonly string[]): Profile {
	const adultWords = words.map((word, index) => expectIdentifier(word, `adultWords[${index}]`));
	return { ...profile, adultWords };
}

/**
 * The local day (`YYYY-MM-DD`) of an instant, for a device that was `utcOffsetMinutes` ahead of
 * UTC then. Throws a `RangeError` for an offset out of the time zones or a date out of reach.
 */
export function localDay(at: number, utcOffsetMinutes: number): string {
	if (!isUtcOffset(utcOffsetMinutes)) {
		throw new RangeError(
			`utcOffsetMinutes must be whole minutes within ${MAX_UTC_OFFSET_MINUTES} of UTC`
		);
	}
	const local = new Date(at + utcOffsetMinutes * MS_PER_MINUTE);
	const day = Number.isNaN(local.getTime()) ? '' : local.toISOString().slice(0, LOCAL_DAY_LENGTH);
	if (!isLocalDay(day)) throw new RangeError(`no local day for ${at}`);
	return day;
}

/** A real day of the calendar written `YYYY-MM-DD`, from year 0000 to 9999. */
export function isLocalDay(value: unknown): value is string {
	if (typeof value !== 'string' || !LOCAL_DAY_PATTERN.test(value)) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, LOCAL_DAY_LENGTH) === value;
}

function isUtcOffset(value: unknown): value is number {
	return (
		typeof value === 'number' &&
		Number.isSafeInteger(value) &&
		Math.abs(value) <= MAX_UTC_OFFSET_MINUTES
	);
}

function fail(path: string, message: string): never {
	throw new Error(`${path}: ${message}`);
}

function expectRecord(value: unknown, path: string): Record<string, unknown> {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		fail(path, 'expected an object');
	}
	return value as Record<string, unknown>;
}

function expectExactKeys(record: Record<string, unknown>, keys: readonly string[], path: string) {
	for (const name of Object.keys(record)) {
		if (!keys.includes(name)) fail(`${path}.${name}`, 'unknown property');
	}
	for (const name of keys) {
		if (!Object.hasOwn(record, name)) fail(`${path}.${name}`, 'missing property');
	}
}

function expectBoolean(value: unknown, path: string): boolean {
	if (typeof value !== 'boolean') fail(path, 'expected a boolean');
	return value;
}

function expectOneOf<T extends string>(value: unknown, allowed: readonly T[], path: string): T {
	const found = allowed.find((candidate) => candidate === value);
	if (found === undefined) fail(path, `expected one of ${allowed.join(', ')}`);
	return found;
}

function expectCount(value: unknown, path: string): number {
	if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
		fail(path, 'expected a non-negative integer');
	}
	return value;
}

function expectIdentifier(value: unknown, path: string): string {
	if (typeof value !== 'string' || value === '') fail(path, 'expected a non-empty string');
	return value;
}

function parseSettings(data: unknown, path: string): Settings {
	const record = expectRecord(data, path);
	expectExactKeys(record, SETTINGS_KEYS, path);
	return {
		layoutId: expectOneOf(record['layoutId'], LAYOUT_IDS, `${path}.layoutId`),
		fingeringProfileId: expectOneOf(
			record['fingeringProfileId'],
			FINGERING_PROFILE_IDS,
			`${path}.fingeringProfileId`
		),
		soundEnabled: expectBoolean(record['soundEnabled'], `${path}.soundEnabled`),
		voiceEnabled: expectBoolean(record['voiceEnabled'], `${path}.voiceEnabled`),
		theme: expectOneOf(record['theme'], THEMES, `${path}.theme`),
		motion: expectOneOf(record['motion'], MOTIONS, `${path}.motion`),
		textScale: expectOneOf(record['textScale'], TEXT_SCALES, `${path}.textScale`),
		textSpacing: expectOneOf(record['textSpacing'], TEXT_SPACINGS, `${path}.textSpacing`),
		showKeyboard: expectBoolean(record['showKeyboard'], `${path}.showKeyboard`),
		handGuide: expectOneOf(record['handGuide'], HAND_GUIDES, `${path}.handGuide`),
		handDrawing: expectOneOf(record['handDrawing'], HAND_DRAWINGS, `${path}.handDrawing`),
		keyboardColors: expectOneOf(
			record['keyboardColors'],
			KEYBOARD_COLORS,
			`${path}.keyboardColors`
		),
		errorPolicy: expectOneOf(record['errorPolicy'], ERROR_POLICIES, `${path}.errorPolicy`),
		sessionLength: expectOneOf(record['sessionLength'], SESSION_LENGTHS, `${path}.sessionLength`),
		keyboardFade: expectBoolean(record['keyboardFade'], `${path}.keyboardFade`),
		hiddenWords: expectBoolean(record['hiddenWords'], `${path}.hiddenWords`),
		effects: expectBoolean(record['effects'], `${path}.effects`),
		ambience: expectOneOf(record['ambience'], AMBIENCES, `${path}.ambience`),
		ageBand: expectOneOf(record['ageBand'], AGE_BANDS, `${path}.ageBand`)
	};
}

function parseLessonProgress(data: unknown, path: string): LessonProgress {
	const record = expectRecord(data, path);
	expectExactKeys(record, LESSON_PROGRESS_KEYS, path);
	const bestAccuracy = record['bestAccuracy'];
	if (
		typeof bestAccuracy !== 'number' ||
		!Number.isFinite(bestAccuracy) ||
		bestAccuracy < 0 ||
		bestAccuracy > MAX_ACCURACY
	) {
		fail(`${path}.bestAccuracy`, `expected a number from 0 to ${MAX_ACCURACY}`);
	}
	const lastPlayedAt = record['lastPlayedAt'];
	if (!isTimestamp(lastPlayedAt)) fail(`${path}.lastPlayedAt`, 'expected a timestamp');
	const stars = STAR_COUNTS.find((count) => count === record['stars']);
	if (stars === undefined) fail(`${path}.stars`, `expected one of ${STAR_COUNTS.join(', ')}`);
	return {
		bestAccuracy,
		stars,
		attempts: expectCount(record['attempts'], `${path}.attempts`),
		lastPlayedAt
	};
}

function parseCharSample(data: unknown, path: string): CharSample {
	const record = expectRecord(data, path);
	expectExactKeys(record, CHAR_SAMPLE_KEYS, path);
	const attempts = expectCount(record['attempts'], `${path}.attempts`);
	if (attempts < 1) fail(`${path}.attempts`, 'expected at least 1');
	const errors = expectCount(record['errors'], `${path}.errors`);
	if (errors > attempts) fail(`${path}.errors`, `expected at most ${attempts}`);
	const latencyMs = record['latencyMs'];
	if (
		latencyMs !== null &&
		(typeof latencyMs !== 'number' || !Number.isFinite(latencyMs) || latencyMs < 0)
	) {
		fail(`${path}.latencyMs`, 'expected a finite number of at least 0, or null');
	}
	return { attempts, errors, latencyMs };
}

function parseCharProgress(data: unknown, path: string): CharProgress {
	const record = expectRecord(data, path);
	expectExactKeys(record, CHAR_PROGRESS_KEYS, path);
	const recent = record['recent'];
	if (!Array.isArray(recent)) fail(`${path}.recent`, 'expected an array');
	return {
		attempts: expectCount(record['attempts'], `${path}.attempts`),
		errors: expectCount(record['errors'], `${path}.errors`),
		recent: recent.map((sample: unknown, index) =>
			parseCharSample(sample, `${path}.recent[${index}]`)
		)
	};
}

function parseRecordOf<T>(
	data: unknown,
	path: string,
	parseEntry: (value: unknown, entryPath: string) => T
): Record<string, T> {
	const record = expectRecord(data, path);
	return Object.fromEntries(
		Object.entries(record).map(([key, value]) => [key, parseEntry(value, `${path}.${key}`)])
	);
}

function parseProgress(data: unknown, path: string): ProgressState {
	const record = expectRecord(data, path);
	expectExactKeys(record, PROGRESS_KEYS, path);
	return {
		lessons: parseRecordOf(record['lessons'], `${path}.lessons`, parseLessonProgress),
		chars: parseRecordOf(record['chars'], `${path}.chars`, parseCharProgress)
	};
}

function parseCompanion(data: unknown, path: string): CompanionChoice {
	const record = expectRecord(data, path);
	expectExactKeys(record, COMPANION_KEYS, path);
	const name = record['name'];
	if (typeof name !== 'string' || (name !== UNNAMED && normalizeName(name) !== name)) {
		fail(
			`${path}.name`,
			`expected nothing or a trimmed NFC name of ${MIN_NAME_LENGTH} to ${MAX_NAME_LENGTH} characters`
		);
	}
	const colorId = record['colorId'];
	const rawItems = record['wornItemIds'];
	if (!Array.isArray(rawItems)) fail(`${path}.wornItemIds`, 'expected an array');
	const wornItemIds: string[] = [];
	rawItems.forEach((raw: unknown, index) => {
		const itemPath = `${path}.wornItemIds[${index}]`;
		const itemId = expectIdentifier(raw, itemPath);
		if (wornItemIds.includes(itemId)) fail(itemPath, `duplicate item "${itemId}"`);
		wornItemIds.push(itemId);
	});
	return {
		name,
		colorId: colorId === null ? null : expectIdentifier(colorId, `${path}.colorId`),
		wornItemIds
	};
}

function parseEarnedRewards(data: unknown, path: string): string[] {
	if (!Array.isArray(data)) fail(path, 'expected an array');
	const ids: string[] = [];
	data.forEach((raw: unknown, index) => {
		const id = expectIdentifier(raw, `${path}[${index}]`);
		if (ids.includes(id)) fail(`${path}[${index}]`, `duplicate reward "${id}"`);
		ids.push(id);
	});
	return ids;
}

function parseHelpQuest(data: unknown, path: string): HelpQuestRecord | null {
	if (data === null) return null;
	const record = expectRecord(data, path);
	expectExactKeys(record, HELP_QUEST_KEYS, path);
	return {
		char: expectIdentifier(record['char'], `${path}.char`),
		lessonPlays: expectCount(record['lessonPlays'], `${path}.lessonPlays`)
	};
}

function expectFiniteNumber(value: unknown, path: string, min: number, max: number): number {
	if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
		fail(path, `expected a number from ${min} to ${max}`);
	}
	return value;
}

function expectArray(value: unknown, path: string): readonly unknown[] {
	if (!Array.isArray(value)) fail(path, 'expected an array');
	return value as readonly unknown[];
}

/** Strict, like `parseProfile`: one finished play as the profile keeps it. */
export function parseSessionRecord(data: unknown, path: string): SessionRecord {
	const record = expectRecord(data, path);
	const marked = Object.hasOwn(record, SESSION_SPEED_RULE_KEY);
	expectExactKeys(record, marked ? [...SESSION_KEYS, SESSION_SPEED_RULE_KEY] : SESSION_KEYS, path);
	if (marked && record[SESSION_SPEED_RULE_KEY] !== SESSION_SPEED_RULE) {
		fail(`${path}.${SESSION_SPEED_RULE_KEY}`, `expected ${SESSION_SPEED_RULE} or nothing`);
	}
	const finishedAt = record['finishedAt'];
	if (!isTimestamp(finishedAt)) fail(`${path}.finishedAt`, 'expected a timestamp');
	const utcOffsetMinutes = record['utcOffsetMinutes'];
	if (!isUtcOffset(utcOffsetMinutes)) {
		fail(
			`${path}.utcOffsetMinutes`,
			`expected whole minutes within ${MAX_UTC_OFFSET_MINUTES} of UTC`
		);
	}
	const totalKeystrokes = expectCount(record['totalKeystrokes'], `${path}.totalKeystrokes`);
	const correctKeystrokes = expectCount(record['correctKeystrokes'], `${path}.correctKeystrokes`);
	if (correctKeystrokes > totalKeystrokes) {
		fail(`${path}.correctKeystrokes`, `expected at most ${totalKeystrokes}`);
	}
	const stars = STAR_COUNTS.find((count) => count === record['stars']);
	if (stars === undefined) fail(`${path}.stars`, `expected one of ${STAR_COUNTS.join(', ')}`);
	return {
		lessonId: expectIdentifier(record['lessonId'], `${path}.lessonId`),
		gameId: expectIdentifier(record['gameId'], `${path}.gameId`),
		finishedAt,
		utcOffsetMinutes,
		durationMs: expectCount(record['durationMs'], `${path}.durationMs`),
		totalKeystrokes,
		correctKeystrokes,
		errorCount: expectCount(record['errorCount'], `${path}.errorCount`),
		accuracy: expectFiniteNumber(record['accuracy'], `${path}.accuracy`, 0, MAX_ACCURACY),
		correctCharsPerMinute: expectFiniteNumber(
			record['correctCharsPerMinute'],
			`${path}.correctCharsPerMinute`,
			0,
			Number.MAX_VALUE
		),
		stars,
		passed: expectBoolean(record['passed'], `${path}.passed`),
		...(marked ? { speedRule: SESSION_SPEED_RULE } : {})
	};
}

/* Sorted and each once is checked, never repaired: what is read comes back as it was stored. */
function parsePracticeDays(data: unknown, path: string): string[] {
	const days: string[] = [];
	expectArray(data, path).forEach((raw, index) => {
		if (!isLocalDay(raw)) fail(`${path}[${index}]`, 'expected a day written YYYY-MM-DD');
		const previous = days.at(-1);
		if (previous !== undefined && raw <= previous) {
			fail(`${path}[${index}]`, 'expected days sorted, each once');
		}
		days.push(raw);
	});
	return days;
}

function parseHandwritingSample(data: unknown, path: string): HandwritingSample {
	const record = expectRecord(data, path);
	expectExactKeys(record, HANDWRITING_KEYS, path);
	const measuredAt = record['measuredAt'];
	if (!isTimestamp(measuredAt)) fail(`${path}.measuredAt`, 'expected a timestamp');
	return { measuredAt, wordsPerMinute: parseSpeed(record['wordsPerMinute'], path) };
}

function parseSpeed(value: unknown, path: string): number {
	if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
		fail(`${path}.wordsPerMinute`, 'expected a positive number');
	}
	return value;
}

function parseKeyboardSample(data: unknown, path: string): KeyboardSample {
	const record = expectRecord(data, path);
	expectExactKeys(record, KEYBOARD_SAMPLE_KEYS, path);
	const measuredAt = record['measuredAt'];
	if (!isTimestamp(measuredAt)) fail(`${path}.measuredAt`, 'expected a timestamp');
	const accuracy = record['accuracy'];
	if (typeof accuracy !== 'number' || !(accuracy >= 0 && accuracy <= MAX_ACCURACY)) {
		fail(`${path}.accuracy`, 'expected a number from 0 to 100');
	}
	return {
		measuredAt,
		textId: expectIdentifier(record['textId'], `${path}.textId`),
		wordsPerMinute: parseSpeed(record['wordsPerMinute'], path),
		accuracy
	};
}

function parseCharDay(data: unknown, path: string): CharDay {
	const record = expectRecord(data, path);
	expectExactKeys(record, CHAR_DAY_KEYS, path);
	const day = record['day'];
	if (day !== null && !isLocalDay(day))
		fail(`${path}.day`, 'expected a day written YYYY-MM-DD, or null');
	const attempts = expectCount(record['attempts'], `${path}.attempts`);
	if (attempts < 1) fail(`${path}.attempts`, 'expected at least 1');
	const errors = expectCount(record['errors'], `${path}.errors`);
	if (errors > attempts) fail(`${path}.errors`, `expected at most ${attempts}`);
	return { day, attempts, errors };
}

/* The unknown day first, then the days sorted, each once: checked, never repaired. */
function parseCharDays(data: unknown, path: string): CharDay[] {
	const days: CharDay[] = [];
	expectArray(data, path).forEach((raw, index) => {
		const entry = parseCharDay(raw, `${path}[${index}]`);
		const previous = days.at(-1);
		if (
			previous !== undefined &&
			(entry.day === null || (previous.day !== null && entry.day <= previous.day))
		) {
			fail(`${path}[${index}].day`, 'expected the unknown day first, then days sorted, each once');
		}
		days.push(entry);
	});
	return days;
}

function parseUniqueIdentifiers(data: unknown, path: string): string[] {
	const ids: string[] = [];
	expectArray(data, path).forEach((raw, index) => {
		const id = expectIdentifier(raw, `${path}[${index}]`);
		if (ids.includes(id)) fail(`${path}[${index}]`, `duplicate "${id}"`);
		ids.push(id);
	});
	return ids;
}

function parsePlacedAt(data: unknown, path: string): PlacedAt {
	const record = expectRecord(data, path);
	if (Object.hasOwn(record, 'spotId')) {
		expectExactKeys(record, ['spotId'], path);
		return { spotId: expectIdentifier(record['spotId'], `${path}.spotId`) };
	}
	expectExactKeys(record, ['x', 'y'], path);
	const coordinate = (name: 'x' | 'y') =>
		expectFiniteNumber(record[name], `${path}.${name}`, 0, MAX_HIDEOUT_COORDINATE);
	return { x: coordinate('x'), y: coordinate('y') };
}

function parsePlacedObject(data: unknown, path: string): PlacedObject {
	const record = expectRecord(data, path);
	expectExactKeys(record, PLACED_OBJECT_KEYS, path);
	return {
		objectId: expectIdentifier(record['objectId'], `${path}.objectId`),
		roomId: expectIdentifier(record['roomId'], `${path}.roomId`),
		at: parsePlacedAt(record['at'], `${path}.at`),
		flipped: expectBoolean(record['flipped'], `${path}.flipped`),
		size: expectOneOf(record['size'], PLACED_SIZES, `${path}.size`)
	};
}

function parseHideout(data: unknown, path: string): HideoutState {
	const record = expectRecord(data, path);
	expectExactKeys(record, HIDEOUT_KEYS, path);
	const ambience = record['ambience'];
	return {
		ambience:
			ambience === null ? null : expectOneOf(ambience, HIDEOUT_AMBIENCES, `${path}.ambience`),
		objects: expectArray(record['objects'], `${path}.objects`).map((raw, index) =>
			parsePlacedObject(raw, `${path}.objects[${index}]`)
		)
	};
}

function parseVisit(data: unknown, path: string): StopVisit {
	const record = expectRecord(data, path);
	expectExactKeys(record, VISIT_KEYS, path);
	const done = expectArray(record['done'], `${path}.done`).map((kind, index) =>
		expectOneOf(kind, PART_KINDS, `${path}.done[${index}]`)
	);
	if (new Set(done).size !== done.length) fail(`${path}.done`, 'expected each part once');
	return {
		stopId: expectIdentifier(record['stopId'], `${path}.stopId`),
		done,
		gameIds: parseUniqueIdentifiers(record['gameIds'], `${path}.gameIds`),
		timesFinished: expectCount(record['timesFinished'], `${path}.timesFinished`)
	};
}

function parseJourneyCopy(data: unknown, path: string): JourneyCopy {
	const record = expectRecord(data, path);
	expectExactKeys(record, JOURNEY_COPY_KEYS, path);
	const finishedAt = record['finishedAt'];
	if (!isTimestamp(finishedAt)) fail(`${path}.finishedAt`, 'expected a timestamp');
	const lineCount =
		record['lineCount'] === null ? null : expectCount(record['lineCount'], `${path}.lineCount`);
	if (lineCount === 0) fail(`${path}.lineCount`, 'expected at least 1, or null');
	return {
		textId: expectIdentifier(record['textId'], `${path}.textId`),
		finishedAt,
		correctCharsPerMinute: expectFiniteNumber(
			record['correctCharsPerMinute'],
			`${path}.correctCharsPerMinute`,
			0,
			Number.MAX_VALUE
		),
		accuracy: expectFiniteNumber(record['accuracy'], `${path}.accuracy`, 0, MAX_ACCURACY),
		lineCount
	};
}

function parseJourneyState(data: unknown, path: string): JourneyState {
	const record = expectRecord(data, path);
	expectExactKeys(record, JOURNEY_KEYS, path);
	const visits = expectArray(record['visits'], `${path}.visits`).map((raw, index) =>
		parseVisit(raw, `${path}.visits[${index}]`)
	);
	if (new Set(visits.map(({ stopId }) => stopId)).size !== visits.length) {
		fail(`${path}.visits`, 'expected each stop once');
	}
	return {
		visits,
		seenIds: parseUniqueIdentifiers(record['seenIds'], `${path}.seenIds`),
		copies: expectArray(record['copies'], `${path}.copies`).map((raw, index) =>
			parseJourneyCopy(raw, `${path}.copies[${index}]`)
		)
	};
}

/** Strict, and only for the current version: stored data goes through `readProfile` instead. */
export function parseProfile(data: unknown): Profile {
	const root = expectRecord(data, 'profile');
	expectExactKeys(root, PROFILE_KEYS, 'profile');
	if (root['schemaVersion'] !== PROFILE_SCHEMA_VERSION) {
		fail('profile.schemaVersion', `expected ${PROFILE_SCHEMA_VERSION}`);
	}
	const id = root['id'];
	if (typeof id !== 'string' || id === '') fail('profile.id', 'expected a non-empty string');
	const name = root['name'];
	if (typeof name !== 'string') fail('profile.name', 'expected a string');
	if (normalizeName(name) !== name) {
		fail(
			'profile.name',
			`expected a trimmed NFC name of ${MIN_NAME_LENGTH} to ${MAX_NAME_LENGTH} characters`
		);
	}
	const createdAt = root['createdAt'];
	if (!isTimestamp(createdAt)) fail('profile.createdAt', 'expected a timestamp');
	return {
		schemaVersion: PROFILE_SCHEMA_VERSION,
		id,
		name,
		createdAt,
		calibrated: expectBoolean(root['calibrated'], 'profile.calibrated'),
		settings: parseSettings(root['settings'], 'profile.settings'),
		progress: parseProgress(root['progress'], 'profile.progress'),
		companion: parseCompanion(root['companion'], 'profile.companion'),
		lastGameByWorld: parseRecordOf(
			root['lastGameByWorld'],
			'profile.lastGameByWorld',
			expectIdentifier
		),
		ghosts: parseRecordOf(root['ghosts'], 'profile.ghosts', parseGhostRun),
		earnedRewardIds: parseEarnedRewards(root['earnedRewardIds'], 'profile.earnedRewardIds'),
		helpQuest: parseHelpQuest(root['helpQuest'], 'profile.helpQuest'),
		gamePlays: parseRecordOf(root['gamePlays'], 'profile.gamePlays', expectCount),
		sessions: expectArray(root['sessions'], 'profile.sessions').map((raw, index) =>
			parseSessionRecord(raw, `profile.sessions[${index}]`)
		),
		practiceDays: parsePracticeDays(root['practiceDays'], 'profile.practiceDays'),
		handwritingSamples: expectArray(root['handwritingSamples'], 'profile.handwritingSamples').map(
			(raw, index) => parseHandwritingSample(raw, `profile.handwritingSamples[${index}]`)
		),
		keyboardSamples: expectArray(root['keyboardSamples'], 'profile.keyboardSamples').map(
			(raw, index) => parseKeyboardSample(raw, `profile.keyboardSamples[${index}]`)
		),
		adultWords: expectArray(root['adultWords'], 'profile.adultWords').map((raw, index) =>
			expectIdentifier(raw, `profile.adultWords[${index}]`)
		),
		openedWorldIds: parseUniqueIdentifiers(root['openedWorldIds'], 'profile.openedWorldIds'),
		keptOpenLessonIds: parseUniqueIdentifiers(
			root['keptOpenLessonIds'],
			'profile.keptOpenLessonIds'
		),
		setAsideLessonIds: parseUniqueIdentifiers(
			root['setAsideLessonIds'],
			'profile.setAsideLessonIds'
		),
		hideout: parseHideout(root['hideout'], 'profile.hideout'),
		charDays: parseRecordOf(root['charDays'], 'profile.charDays', parseCharDays),
		journey: parseJourneyState(root['journey'], 'profile.journey')
	};
}
