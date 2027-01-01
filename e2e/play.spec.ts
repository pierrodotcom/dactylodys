import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { expect as baseExpect, test, type Locator, type Page } from '@playwright/test';
import { voiceKey } from '../src/lib/audio/voice-key';
import { toGraphemes } from '../src/lib/engine/graphemes';
import {
	parsePhraseBank,
	parseWordBank,
	storyPhrases,
	usablePhrases,
	usableWords
} from '../src/lib/engine/progression/banks';
import { learnedChars, parseProgression } from '../src/lib/engine/progression/definition';
import { generateExercise } from '../src/lib/engine/progression/exercise';
import { recentCharStats } from '../src/lib/engine/progression/progress';
import { seededRng } from '../src/lib/engine/progression/test-support';
import type { ExerciseContext, StarCount } from '../src/lib/engine/progression/types';
import { parseWordLimitRules, wordLimits } from '../src/lib/engine/progression/word-limits';
import { completePhrase } from '../src/lib/engine/progression/word-practice';
import { readProfile } from '../src/lib/state/migrations';
import {
	localDay,
	MAX_NAME_LENGTH,
	PROFILE_SCHEMA_VERSION,
	withGamePlayed,
	withProgress
} from '../src/lib/state/profile';
import type { Profile } from '../src/lib/state/types';
import { LAST_PLAYER_KEY } from '../src/routes/jouer/last-player';
import { E2E_SITE_DIRECTORY } from '../tools/lib/dev-pages.js';
import { CHROMIUM_ONLY } from './engines';
import { noteVoice, playedOf, recordOnly } from './voice-support';
import {
	advancedProfile,
	answerCheckKey,
	expectNoAxeViolation,
	installProfile,
	keyboardCheckKeys,
	loadMessages,
	openPage,
	openWorld,
	showWorld,
	passReward,
	readJson,
	reloadPage,
	setRewards,
	stayAtTheKeyboard,
	storedRecord,
	throughResult,
	throughFirstLessonToMap,
	throughStory,
	type StoredFormat
} from './support';

/** WebKit is slow when two workers run at once: give the page time to react. */
const expect = baseExpect.configure({ timeout: 15_000 });

const PLAY_URL = '/jouer';
const PLAYER_NAME = 'Mini';
const PRESS_BUDGET = 60;
/** A letter that no lesson of the first world asks for. */
const WRONG_KEY = 'x';
/** A letter the first lesson does not ask for, that is not at the same place on every keyboard. */
const MOVED_KEY = 'q';
/** Groups where one letter is missed each time: enough to lose at least one star. */
const GROUPS_WITH_MISTAKES = 3;
/** Letters missed in every group: enough to stay under the accuracy that opens the next lesson. */
const MANY_MISTAKES = 3;
/** Time given to a reward to give way to the next group or to the result. */
const STEP_TIMEOUT = 15_000;
const LAST_SEED = 500;
const PASSED_STARS: StarCount = 3;
const TOTAL_TOKEN = 'TOTALTOKEN';
/** Keystrokes, all wrong, that a profile of the second version holds for a key: well above the window. */
const OLD_KEYSTROKES = 400;
/** The lessons of the first version of the progression, whose profiles must still open. */
const LEGACY_LESSON_STARS: Readonly<Record<string, StarCount>> = {
	'fr.lesson.oeufs-f-j': 3,
	'fr.lesson.saut-espace': 2,
	'fr.lesson.nid-d-k': 3,
	'fr.lesson.mare-s-l': 1,
	'fr.lesson.bras-q-m': 2,
	'fr.lesson.mots-e-i': 3
};

interface Lesson {
	id: string;
	title: string;
	intro: string;
	newChars: string[];
	words: string[];
	unlocks: string[];
	optional?: boolean;
	/** The grand tour of a world: open, it says what it is rather than « À jouer » (ADR-075). */
	tour?: { worldId: string };
}

interface World {
	id: string;
	title: string;
	themeId: string;
	gameIds: string[];
	lessons: Lesson[];
}

const { message, plural, templateRegex } = loadMessages();
const progressionData = readJson<{ worlds: World[] }>(
	'content/fr/progression/azerty-decouverte.json'
);
const progression = parseProgression(progressionData);
const wordBank = parseWordBank(readJson('content/fr/words/base.json'));
const phraseBank = parsePhraseBank(readJson('content/fr/phrases/base.json'));
const playRules = readJson<{
	sessionLengths: { normal: { clockMinutes: number } };
	maxWordLevel: 1 | 2 | 3;
}>('content/common/play-rules.json');

const worlds = progressionData.worlds;
const allLessons = worlds.flatMap((item) => item.lessons);
const world = worlds[0] ?? { id: '', title: '', themeId: '', gameIds: [], lessons: [] };
const [FIRST, SECOND] = world.lessons as [Lesson, Lesson];
const FIRST_GAME = world.gameIds[0] ?? '';
const NEXT_WORLD = worlds[1] ?? world;
const [NEXT_FIRST, NEXT_SECOND, NEXT_THIRD] = NEXT_WORLD.lessons as [Lesson, Lesson, Lesson];
const [DEFAULT_GAME = '', OTHER_GAME = ''] = NEXT_WORLD.gameIds;
/** The game after the other one in the world, proposed when its lesson is played again (ADR-038). */
const GAME_AFTER_OTHER =
	NEXT_WORLD.gameIds[(NEXT_WORLD.gameIds.indexOf(OTHER_GAME) + 1) % NEXT_WORLD.gameIds.length] ??
	'';
const RECIPE = 'recipe';
const DRAWING = 'drawing';
const WHOLE_IN_VIEW = 0.999;
const ROCKET = 'rocket';
/** A laptop screen: nothing a screen needs may be out of view without scrolling. */
const LAPTOP_VIEWPORT = { width: 1280, height: 720 } as const;
/** What `getComputedStyle` gives for a transparent border. */
const NO_COLOR = 'rgba(0, 0, 0, 0)';
const CHECK_KEYS = keyboardCheckKeys();
const FIRST_CHECK_KEY = CHECK_KEYS[0]?.label ?? '';

const GROUP_LABEL = templateRegex('ui_target_text_label');
const GROUP_DONE = templateRegex('ui_target_text_done');
const CAPITAL_SENTENCE = /^\p{Lu}.*[.?!]$/u;

function stars(count: number): string {
	return plural('ui_stars', count, { total: 3 });
}

function heading(page: Page, name: string) {
	return page.getByRole('heading', { level: 1, name });
}

function button(page: Page, name: string) {
	return page.getByRole('button', { name, exact: true });
}

function lessonRow(page: Page, lesson: Lesson) {
	return page.getByRole('listitem').filter({ hasText: lesson.title });
}

function groupLabel(page: Page): Locator {
	return page.locator('.target-text > .dd-visually-hidden').first();
}

/** The name of the picture of the progress of a game, with the total of groups captured. */
function progressPattern(gameId: string, done: number): RegExp {
	const text = plural(`game_${gameId}_progress`, done, {
		hatched: done,
		reached: done,
		done,
		total: TOTAL_TOKEN
	});
	const escaped = text
		.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
		.replace(TOTAL_TOKEN, '(?<total>\\d+)');
	return new RegExp(`^${escaped}$`);
}

function progressPicture(page: Page, gameId: string, done: number): Locator {
	return page.getByRole('img', { name: progressPattern(gameId, done) });
}

/** How many groups the exercise of the game on screen holds. */
async function groupTotal(page: Page, gameId: string): Promise<number> {
	const picture = progressPicture(page, gameId, 0);
	await expect(picture).toBeVisible();
	const label = (await picture.getAttribute('aria-label')) ?? '';
	return Number(progressPattern(gameId, 0).exec(label)?.groups?.['total']);
}

/** The lessons up to and including `lessonId`, as already passed. */
function passedThrough(lessonId: string): Record<string, StarCount> {
	const position = allLessons.findIndex((lesson) => lesson.id === lessonId);
	if (position < 0) throw new Error(`Unknown lesson: ${lessonId}`);
	return Object.fromEntries(
		allLessons.slice(0, position + 1).map((lesson) => [lesson.id, PASSED_STARS])
	);
}

function lastLessonOf(item: World): Lesson {
	const last = item.lessons[item.lessons.length - 1];
	if (!last) throw new Error(`The world ${item.id} has no lesson`);
	return last;
}

function lessonAfter(lessonId: string): Lesson {
	const next = allLessons[allLessons.findIndex((lesson) => lesson.id === lessonId) + 1];
	if (!next) throw new Error(`No lesson after ${lessonId}`);
	return next;
}

function worldOf(lessonId: string): World {
	const found = worlds.find((item) => item.lessons.some((lesson) => lesson.id === lessonId));
	if (!found) throw new Error(`No world for ${lessonId}`);
	return found;
}

function profileAfter(lessonId: string, name = PLAYER_NAME): Profile {
	return advancedProfile({ name, passed: passedThrough(lessonId) });
}

/**
 * What the child can meet in an exercise of the lesson: its own words, the banks' entries and the
 * story phrases of the lesson.
 */
function typableEntries(lesson: Lesson) {
	const learned = learnedChars(progression, lesson.id);
	const options = { maxLevel: playRules.maxWordLevel };
	const bankWords = usableWords(wordBank, learned, options).map((entry) => entry.text);
	const phrases = [
		...usablePhrases(phraseBank, learned, options),
		...storyPhrases(phraseBank, lesson.id)
	];
	// An early phrase is typed with its capital and its full stop once both are learned.
	const end = progression.rules.phraseEnd;
	const typed = (text: string) =>
		end === undefined ? text : completePhrase(text, new Set(learned), end);
	return {
		learned: new Set(learned),
		bankWords: new Set(bankWords),
		words: new Set([...lesson.words, ...bankWords]),
		phrases: new Set(phrases.flatMap((entry) => [entry.text, typed(entry.text)]))
	};
}

/** The banks as the page limits them for this lesson and this child (level, length, age group). */
function bankLimits(lessonId: string, profile: Profile) {
	const { ageBand } = profile.settings;
	const rules = parseWordLimitRules(readJson('content/common/play-rules.json'), 'playRules');
	return { ...wordLimits(rules, progression, lessonId, ageBand), ageBand };
}

/**
 * The first seed whose exercise holds a group that is accepted. An exercise is drawn at random:
 * a test that needs a kind of group picks its seed here, then plays that very exercise.
 */
function exerciseWith(
	lessonId: string,
	context: ExerciseContext,
	accepts: (group: string) => boolean
) {
	for (let seed = 1; seed <= LAST_SEED; seed++) {
		const exercise = generateExercise(progression, lessonId, seededRng(seed), context);
		if (exercise.groups.some(accepts)) return { seed, exercise };
	}
	throw new Error(`No exercise of ${lessonId} holds the wanted group within ${LAST_SEED} seeds`);
}

/** Makes the next exercise of the page the one `generateExercise` builds from this seed. */
async function seedExercise(page: Page, seed: number) {
	await page.evaluate(
		([source, value]) => {
			Math.random = new Function(`return (${source})`)()(value);
		},
		[seededRng.toString(), seed] as const
	);
}

async function openPlay(page: Page) {
	await openPage(page, PLAY_URL);
	await expect(heading(page, message('play_players_title'))).toBeVisible();
}

async function createPlayer(page: Page, name = PLAYER_NAME) {
	await button(page, message('play_new_player')).click();
	await page.getByLabel(message('play_new_label')).fill(name);
	await button(page, message('play_new_submit')).click();
	await expect(heading(page, message('play_check_title'))).toBeVisible();
}

/**
 * Answers every key the check asks for, up to its result. Playwright simulates an American
 * keyboard: `same` writes the characters the layout expects, whatever key writes them;
 * `different` presses the physical keys, which write other characters there.
 */
async function answerCheckKeys(page: Page, kind: 'different' | 'same') {
	for (const key of CHECK_KEYS) {
		await expect(heading(page, message('play_check_prompt', { key: key.label }))).toBeVisible();
		await answerCheckKey(page, key, kind);
	}
	const outcome = kind === 'same' ? 'play_check_ok_title' : 'play_check_diff_title';
	await expect(heading(page, message(outcome))).toBeVisible();
}

/** Goes through the check to the map: a keyboard that differs is played with all the same. */
async function checkKeyboard(page: Page, kind: 'different' | 'same') {
	await button(page, message('play_check_continue')).click();
	await answerCheckKeys(page, kind);
	const goOn = kind === 'same' ? 'play_check_continue' : 'play_check_play_anyway';
	await button(page, message(goOn)).click();
	await throughFirstLessonToMap(page);
}

async function reachMap(page: Page) {
	await openPlay(page);
	await createPlayer(page);
	await checkKeyboard(page, 'different');
}

/** Arrives on the map as a child whose profile was installed beforehand. */
async function reachMapAs(page: Page, profile: Profile, format: StoredFormat = 'current') {
	await openPlay(page);
	await installProfile(page, profile, format);
	await reloadPage(page);
	await page.getByRole('button', { name: profile.name }).click();
	await expect(heading(page, message('play_map_title'))).toBeVisible();
}

async function openIntro(page: Page, lesson: Lesson) {
	await page.getByRole('button', { name: lesson.title }).click();
	await throughStory(page, heading(page, lesson.title));
}

/** Leaves the result for the map: a lesson passed for the first time tells its line first. */
async function resultToMap(page: Page, next: Locator = heading(page, message('play_map_title'))) {
	await button(page, message('play_result_map')).click();
	await throughStory(page, next);
}

/** The picture of a game on the lesson screen: it starts the lesson with that game. */
function playButton(page: Page, gameId: string): Locator {
	return button(page, message(`game_${gameId}_play`));
}

/** The game the lesson screen proposes: the first and biggest picture, focused. */
function proposedGame(page: Page): Locator {
	return page.locator('button[data-proposed]');
}

async function startLesson(page: Page, lesson: Lesson) {
	await openIntro(page, lesson);
	await proposedGame(page).click();
	await expect(groupLabel(page)).toHaveText(GROUP_LABEL);
}

async function currentGroup(page: Page): Promise<string> {
	const label = groupLabel(page);
	await expect(label).toHaveText(GROUP_LABEL);
	const text = (await label.textContent()) ?? '';
	return GROUP_LABEL.exec(text)?.groups?.['text'] ?? '';
}

interface PlayOptions {
	/** The rewards are held (`setRewards(page, 'hold')`): each one is passed with Enter, as a child would. */
	held?: boolean;
	/** Index of the group on screen. */
	start?: number;
	/** How many letters at the start of every group are missed once. */
	mistakes?: number;
	onGroupDone?: (index: number, group: string) => Promise<void>;
	/** Passes the steps of the result before its stars with the keyboard rather than the mouse. */
	keyboard?: boolean;
}

interface Played {
	groups: string[];
	typed: number;
}

function finaleButton(page: Page) {
	return button(page, message('game_shared_finale_continue'));
}

/** Waits until the next group is on screen or the exercise is over. */
async function nextStep(page: Page): Promise<'group' | 'over'> {
	const found: { step?: 'group' | 'over' } = {};
	await expect(async () => {
		const ended =
			(await button(page, message('play_result_map')).isVisible()) ||
			(await finaleButton(page).isVisible());
		if (ended) {
			found.step = 'over';
		} else if ((await groupLabel(page).allTextContents()).some((text) => GROUP_LABEL.test(text))) {
			found.step = 'group';
		}
		expect(found.step).toBeDefined();
	}).toPass({ timeout: STEP_TIMEOUT });
	return found.step ?? 'over';
}

/** Types a group with one wrong key before each of its first `count` letters: a letter counts once. */
async function typeWithMistakes(page: Page, group: string, count: number) {
	for (const [index, char] of toGraphemes(group).entries()) {
		if (index < count) await page.keyboard.press(WRONG_KEY);
		await page.keyboard.type(char);
	}
}

/** Types every group, from the one on screen, until the stars of the result (past what was won). */
async function typeToResult(page: Page, options: PlayOptions = {}): Promise<Played> {
	const played: Played = { groups: [], typed: 0 };
	for (let index = options.start ?? 0; ; index++) {
		const group = await currentGroup(page);
		await typeWithMistakes(page, group, options.mistakes ?? 0);
		played.groups.push(group);
		played.typed += toGraphemes(group).length;
		await options.onGroupDone?.(index, group);
		if (options.held) await passReward(page);
		if ((await nextStep(page)) === 'over') break;
	}
	if (await finaleButton(page).isVisible()) await finaleButton(page).click();
	await expect(button(page, message('play_result_map'))).toBeVisible();
	await throughResult(page, { keyboard: options.keyboard === true });
	return played;
}

async function reachResult(page: Page) {
	await reachMap(page);
	await startLesson(page, FIRST);
	await typeToResult(page);
}

async function focusByTab(page: Page, target: Locator) {
	await expect(target).toBeVisible();
	for (let press = 0; press < PRESS_BUDGET; press++) {
		if (await target.evaluate((element) => element === document.activeElement)) return;
		await page.keyboard.press('Tab');
	}
	throw new Error('The element cannot be reached with the Tab key');
}

async function activateByTab(page: Page, target: Locator) {
	await focusByTab(page, target);
	await page.keyboard.press('Enter');
}

test.beforeEach(async ({ page }) => {
	await setRewards(page, 'instant');
});

test.describe('play route', () => {
	test('leads a child from the home page to a lesson passed with three stars', async ({
		page,
		baseURL
	}) => {
		// A whole journey: on a busy computer it takes its time.
		test.slow();
		// The reward of each group is looked at, then passed with Enter.
		await setRewards(page, 'hold');
		const foreignRequests: string[] = [];
		const origin = new URL(baseURL ?? '').origin;
		page.on('request', (request) => {
			const url = new URL(request.url());
			if (/^https?:$/.test(url.protocol) && url.origin !== origin) {
				foreignRequests.push(request.url());
			}
		});

		await openPage(page, '/');
		await page.getByRole('link', { name: message('home_play'), exact: true }).click();
		await expect(page).toHaveURL(/\/jouer$/);
		await expect(heading(page, message('play_players_title'))).toBeVisible();
		await expect(page.getByText(message('play_players_empty'))).toBeVisible();

		await createPlayer(page);
		await expect(page.getByText(message('play_check_layout_intro'))).toBeVisible();
		await checkKeyboard(page, 'different');

		await expect(page.getByText(message('play_map_greeting', { name: PLAYER_NAME }))).toBeVisible();
		// The worlds to come are postcards (audit V-04): the child opens each of them to look at it.
		for (const item of worlds) {
			await showWorld(page, item.id);
			await expect(page.getByRole('list', { name: item.title })).toBeVisible();
		}
		await expect(page.getByRole('listitem')).toHaveCount(allLessons.length);
		await expect(page.getByRole('button', { name: FIRST.title })).toBeVisible();
		for (const lesson of allLessons.slice(1)) {
			await expect(page.getByRole('button', { name: lesson.title })).toHaveCount(0);
			await expect(lessonRow(page, lesson)).toContainText(message('play_lesson_locked'));
		}
		await expect(button(page, message('play_settings_open'))).toBeVisible();
		await expect(button(page, message('play_change_player'))).toBeVisible();

		await page.getByRole('button', { name: FIRST.title }).click();
		// Its story was told on the way from the keyboard check (audit V-13): not twice.
		expect(await throughStory(page, heading(page, FIRST.title))).toBe(0);
		await expect(page.getByText(FIRST.intro)).toBeVisible();
		await expect(
			page.getByRole('heading', {
				level: 2,
				name: plural('play_intro_keys', FIRST.newChars.length)
			})
		).toBeVisible();
		await expect(page.locator('[data-target]')).toHaveCount(FIRST.newChars.length);
		await expect(page.locator('button[data-game]')).toHaveCount(world.gameIds.length);
		await expect(playButton(page, FIRST_GAME)).toBeFocused();
		await page.keyboard.press('Enter');

		const total = await groupTotal(page, FIRST_GAME);
		const { typed } = await typeToResult(page, {
			held: true,
			onGroupDone: async (index) => {
				const hatched = index + 1;
				if (hatched <= 3 && hatched < total) {
					await expect(page.locator('.bubble')).toHaveText(
						message(`game_${FIRST_GAME}_cry_${hatched}`)
					);
				}
				await expect(progressPicture(page, FIRST_GAME, hatched)).toBeVisible();
			}
		});
		await expect(heading(page, message('play_result_headline_3'))).toBeVisible();

		await expect(page.getByRole('img', { name: stars(3) }).first()).toBeVisible();
		await expect(page.getByText(message('play_result_note_perfect'))).toBeVisible();
		await expect(
			page.getByText(plural('play_result_accuracy', typed, { correct: typed, total: typed }))
		).toBeVisible();
		await expect(page.getByText(/%|mots? par minute|par minute/i)).toHaveCount(0);
		await expect(button(page, message('play_result_next'))).toBeVisible();
		// One play is too few for the new keys: the replay proposes to tame them (ADR-075, choice 3).
		await expect(page.locator('[data-result-replay]')).toBeVisible();
		await expect(page.getByText(message('play_break_suggest'))).toHaveCount(0);

		await resultToMap(page, page.getByRole('button', { name: SECOND.title }));
		await expect(lessonRow(page, FIRST).getByRole('img', { name: stars(3) })).toBeVisible();
		expect(foreignRequests).toEqual([]);
	});

	test('can be played with the keyboard alone, with reduced motion', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await openPlay(page);

		await activateByTab(page, button(page, message('play_new_player')));
		await expect(heading(page, message('play_new_title'))).toBeVisible();
		await focusByTab(page, page.getByLabel(message('play_new_label')));
		await page.keyboard.type(PLAYER_NAME);
		await page.keyboard.press('Enter');

		await expect(heading(page, message('play_check_title'))).toBeVisible();
		const chosen = page.getByRole('radio', { checked: true });
		const chosenValue = (await chosen.getAttribute('value')) ?? '';
		const values = await page
			.getByRole('radio')
			.evaluateAll((radios) => radios.map((radio) => (radio as HTMLInputElement).value));
		const [forward, backward] =
			values.indexOf(chosenValue) < values.length - 1
				? ['ArrowRight', 'ArrowLeft']
				: ['ArrowLeft', 'ArrowRight'];
		await focusByTab(page, chosen);
		await page.keyboard.press(forward ?? '');
		await expect(chosen).not.toHaveAttribute('value', chosenValue);
		await page.keyboard.press(backward ?? '');
		await expect(chosen).toHaveAttribute('value', chosenValue);
		await activateByTab(page, button(page, message('play_check_continue')));
		await answerCheckKeys(page, 'same');
		await expect(button(page, message('play_check_continue'))).toBeFocused();
		await page.keyboard.press('Enter');

		// Straight on to the first lesson, its story first (audit V-13).
		await throughStory(page, heading(page, FIRST.title), { keyboard: true });
		await expect(playButton(page, FIRST_GAME)).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(groupLabel(page)).toHaveText(GROUP_LABEL);
		await expect(page.locator('#game-input')).toBeFocused();

		await typeToResult(page, { keyboard: true });
		await expect(heading(page, message('play_result_headline_3'))).toBeVisible();
		await activateByTab(page, button(page, message('play_result_map')));
		await throughStory(page, page.getByRole('button', { name: SECOND.title }), { keyboard: true });
	});

	test('does not move on with a wrong key, flags it, and ends with fewer stars', async ({
		page
	}) => {
		await reachMap(page);
		await startLesson(page, FIRST);
		const group = await currentGroup(page);
		const first = [...group][0] ?? '';

		await page.keyboard.press(WRONG_KEY);

		// First: the companion only says it for a moment, that a busy computer may miss.
		await expect(page.getByRole('img', { name: message('ui_companion_oops') })).toBeVisible();
		await expect(page.locator('.target-text [data-error]')).toHaveCount(1);
		await expect(page.locator('.target-text [data-error]')).toHaveText(first);
		await expect(page.locator('.target-text [data-state="done"]')).toHaveCount(0);
		await expect(page.locator('.keyboard [data-wrong]')).toHaveAttribute('data-code', 'KeyX');
		await expect(page.locator('.keyboard [data-target]')).toHaveAttribute(
			'data-code',
			/^Key[A-Z]$/
		);
		// No score is shown; the drawn keyboard prints its signs, « % » on the key « ù » (E-06).
		const shown = await page.locator('main').evaluate((main) => {
			const copy = main.cloneNode(true) as HTMLElement;
			for (const keyboard of copy.querySelectorAll('.keyboard')) keyboard.remove();
			return copy.textContent ?? '';
		});
		expect(shown).not.toMatch(/%|\b(erreurs?|fautes?|score|vies?)\b/i);

		// The mistake is marked on the key that writes the letter on the drawn keyboard, not on the
		// physical key the browser reports: an American keyboard writes q where an AZERTY one has A.
		await page.keyboard.press(MOVED_KEY);
		await expect(page.locator('.keyboard [data-wrong]')).toHaveAttribute('data-code', 'KeyA');

		// The same letter missed again and again: it is the one that gave trouble.
		for (let index = 0; index < GROUPS_WITH_MISTAKES; index++) {
			for (const char of toGraphemes(await currentGroup(page))) {
				if (char === first) await page.keyboard.press(WRONG_KEY);
				await page.keyboard.type(char);
			}
			await nextStep(page);
		}
		await typeToResult(page, { start: GROUPS_WITH_MISTAKES });

		await expect(button(page, message('play_result_map'))).toBeVisible();
		await expect(heading(page, message('play_result_headline_3'))).toHaveCount(0);
		await expect(page.getByRole('img', { name: stars(3) })).toHaveCount(0);
		await expect(
			page.getByText(message('play_result_tame', { key: first.toLocaleUpperCase('fr') }))
		).toBeVisible();
	});

	test(
		'encourages without blaming when the next lesson stays closed',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMap(page);
			await startLesson(page, FIRST);

			await typeToResult(page, { mistakes: MANY_MISTAKES });

			await expect(page.getByText(message('play_result_retry'))).toBeVisible();
			await expect(button(page, message('play_result_next'))).toHaveCount(0);
			await expect(button(page, message('play_result_replay'))).toBeVisible();
			await button(page, message('play_result_map')).click();
			await expect(page.getByRole('button', { name: SECOND.title })).toHaveCount(0);
		}
	);

	test('pauses with Escape, resumes where it was, and quits without saving', async ({ page }) => {
		// The child quits on the reward of a group done: it stays.
		await setRewards(page, 'hold');
		await reachMap(page);
		await startLesson(page, FIRST);
		const group = await currentGroup(page);
		const first = [...group][0] ?? '';
		await page.keyboard.type(first);
		await expect(page.locator('.target-text [data-state="done"]')).toHaveCount(1);

		await page.keyboard.press('Escape');

		const dialog = page.getByRole('dialog', { name: message('game_shared_pause_title') });
		await expect(dialog).toBeVisible();
		await expect(button(page, message('game_shared_resume'))).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
		await expect(page.locator('#game-input')).toBeFocused();
		await expect(page.locator('.target-text [data-state="done"]')).toHaveCount(1);

		await button(page, message('game_shared_pause')).click();
		await expect(dialog).toBeVisible();
		await button(page, message('game_shared_resume')).click();
		await expect(dialog).toHaveCount(0);
		await page.keyboard.type(group.slice(first.length));
		await expect(groupLabel(page)).toHaveText(GROUP_DONE);

		await page.keyboard.press('Escape');
		await button(page, message('game_shared_quit')).click();

		await expect(heading(page, message('play_map_title'))).toBeVisible();
		await expect(page.getByRole('button', { name: SECOND.title })).toHaveCount(0);
		await expect(lessonRow(page, FIRST).getByRole('img', { name: stars(0) })).toBeVisible();

		await reloadPage(page);
		await expect(heading(page, message('play_map_title'))).toBeVisible();
		await expect(lessonRow(page, FIRST).getByRole('img', { name: stars(0) })).toBeVisible();
	});

	test(
		'pauses when the page is hidden in the middle of a word, waits for the child, and counts no time away',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const AWAY_MS = 10 * 60_000;
			const setVisibility = (state: 'hidden' | 'visible') =>
				page.evaluate((value) => {
					Object.defineProperty(document, 'visibilityState', { value, configurable: true });
					document.dispatchEvent(new Event('visibilitychange'));
				}, state);
			await page.clock.install();
			const profile = profileAfter(FIRST.id);
			await reachMapAs(page, profile);
			await openIntro(page, FIRST);
			await playButton(page, DRAWING).click();
			const group = await currentGroup(page);
			const first = [...group][0] ?? '';
			await page.keyboard.type(first);
			await expect(page.locator('.target-text [data-state="done"]')).toHaveCount(1);

			await setVisibility('hidden');
			const dialog = page.getByRole('dialog', { name: message('game_shared_pause_title') });
			await expect(dialog).toBeVisible();
			await page.clock.fastForward(AWAY_MS);

			// Back on the page, nothing starts again by itself: the child resumes, here with the keyboard.
			await setVisibility('visible');
			await expect(dialog).toBeVisible();
			await expect(button(page, message('game_shared_resume'))).toBeFocused();
			await page.keyboard.press('Enter');
			await expect(dialog).toHaveCount(0);
			await expect(page.locator('#game-input')).toBeFocused();
			await expect(page.locator('.target-text [data-state="done"]')).toHaveCount(1);

			await page.keyboard.type(group.slice(first.length));
			const played = await typeToResult(page, { start: 1 });

			const journal = async () => {
				const reading = readProfile(await storedRecord(page, profile));
				return reading.ok ? reading.profile : undefined;
			};
			await expect.poll(async () => (await journal())?.sessions.length).toBe(1);
			const saved = await journal();
			const session = saved?.sessions[0];
			expect(session?.speedRule).toBe(2);
			expect(session?.durationMs).toBeLessThan(AWAY_MS);
			// The key typed after the pause would carry the whole time away as a hesitation.
			const typed = played.typed + toGraphemes(group).length;
			for (const char of new Set(group)) {
				const latency = saved?.progress.chars[char]?.recent.at(-1)?.latencyMs ?? 0;
				expect(latency).toBeLessThan(AWAY_MS / typed);
			}
		}
	);

	test('plays its sounds through one audio context from one game to the next', async ({ page }) => {
		await page.addInitScript(() => {
			const created: unknown[] = [];
			const param = { setValueAtTime() {}, linearRampToValueAtTime() {} };
			class FakeAudioContext {
				currentTime = 0;
				state = 'running';
				destination = {};
				constructor() {
					created.push(this);
				}
				createOscillator() {
					return { type: '', frequency: param, connect() {}, start() {}, stop() {} };
				}
				createGain() {
					return { gain: param, connect() {} };
				}
				resume() {
					return Promise.resolve();
				}
				close() {
					return Promise.resolve();
				}
			}
			Object.assign(window, { AudioContext: FakeAudioContext, createdAudioContexts: created });
		});
		await reachMap(page);
		await startLesson(page, FIRST);
		await page.keyboard.type((await currentGroup(page)).slice(0, 1));
		await page.keyboard.press('Escape');
		await button(page, message('game_shared_quit')).click();
		await expect(heading(page, message('play_map_title'))).toBeVisible();
		await startLesson(page, FIRST);
		await page.keyboard.type((await currentGroup(page)).slice(0, 1));
		await expect(page.locator('.target-text [data-state="done"]')).toHaveCount(1);

		const count = await page.evaluate(
			() => (window as unknown as { createdAudioContexts: unknown[] }).createdAudioContexts.length
		);
		expect(count).toBe(1);
	});

	test('moves on to the next egg at the next key', async ({ page }) => {
		// The reward stays until a key passes it: only the key moves on.
		await setRewards(page, 'hold');
		await reachMap(page);
		await startLesson(page, FIRST);
		const first = await currentGroup(page);

		await page.keyboard.type(first);
		await expect(groupLabel(page)).toHaveText(GROUP_DONE);
		await passReward(page);

		await expect(groupLabel(page)).toHaveText(GROUP_LABEL);
		await expect(page.locator('.target-text [data-state="done"]')).toHaveCount(0);
		await expect(page.locator('.target-text [data-error]')).toHaveCount(0);
	});

	test('explains Caps Lock when a lowercase letter is expected', async ({ page }) => {
		await reachMap(page);
		await startLesson(page, FIRST);
		await currentGroup(page);
		const field = page.locator('#game-input');

		await field.evaluate((element) => {
			element.dispatchEvent(
				new KeyboardEvent('keydown', {
					key: 'A',
					code: 'KeyA',
					modifierCapsLock: true,
					bubbles: true
				})
			);
		});
		// The paragraph on screen; the announcement of the game says the same help once.
		const help = page.getByRole('paragraph').filter({ hasText: message('game_shared_caps_lock') });
		await expect(help).toBeVisible();
		await expect(page.locator('[data-game-announcement]')).toContainText(
			message('game_shared_caps_lock')
		);

		await field.evaluate((element) => {
			element.dispatchEvent(
				new KeyboardEvent('keyup', { key: 'CapsLock', code: 'CapsLock', bubbles: true })
			);
		});
		await expect(help).toHaveCount(0);
	});

	test('says the help about Caps Lock once it appears, once it is recorded, and not again', async ({
		page
	}) => {
		const help = message('game_shared_caps_lock');
		await noteVoice(page);
		await recordOnly(page, [help]);
		await reachMap(page);
		await startLesson(page, FIRST);
		await currentGroup(page);
		const field = page.locator('#game-input');
		const capsDown = () =>
			field.evaluate((element) => {
				element.dispatchEvent(
					new KeyboardEvent('keydown', {
						key: 'A',
						code: 'KeyA',
						modifierCapsLock: true,
						bubbles: true
					})
				);
			});

		await capsDown();
		// The recorded voice says it once, as the help appears; « Écouter » stays beside it.
		await expect(page.getByRole('paragraph').filter({ hasText: help })).toBeVisible();
		await expect.poll(() => playedOf(page, [help])).toEqual([voiceKey(help)]);
		await capsDown();
		await expect.poll(() => playedOf(page, [help])).toEqual([voiceKey(help)]);
		await expect(page.locator('[data-game-announcement]')).not.toContainText(help);
	});

	test('keeps the profile and its stars after a reload, without checking the keyboard again', async ({
		page
	}) => {
		await reachResult(page);
		await resultToMap(page);

		await reloadPage(page);

		await expect(heading(page, message('play_map_title'))).toBeVisible();
		await expect(lessonRow(page, FIRST).getByRole('img', { name: stars(3) })).toBeVisible();
		await expect(page.getByRole('button', { name: SECOND.title })).toBeVisible();
	});

	test(
		'asks who plays after a reload once the device has two players, the last one first',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMap(page);
			await button(page, message('play_change_player')).click();
			await button(page, message('play_new_player')).click();
			await page.getByLabel(message('play_new_label')).fill('Zoé');
			await button(page, message('play_new_submit')).click();
			await checkKeyboard(page, 'same');
			const players = page
				.getByRole('list', { name: message('play_players_list_label') })
				.getByRole('button');

			await reloadPage(page);

			// Two children share the device: nobody lands on the map of the other (ADR-075).
			await expect(heading(page, message('play_players_title'))).toBeVisible();
			await expect(players).toHaveText(['Zoé', PLAYER_NAME]);
			await page.getByRole('button', { name: PLAYER_NAME }).click();
			await expect(
				page.getByText(message('play_map_greeting', { name: PLAYER_NAME }))
			).toBeVisible();

			await reloadPage(page);

			await expect(heading(page, message('play_players_title'))).toBeVisible();
			await expect(players).toHaveText([PLAYER_NAME, 'Zoé']);
		}
	);

	test(
		'resumes on the keyboard check when the last player has not done it',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await openPlay(page);
			await createPlayer(page);

			await reloadPage(page);

			await expect(heading(page, message('play_check_title'))).toBeVisible();
			await button(page, message('play_change_player')).click();
			await expect(heading(page, message('play_players_title'))).toBeVisible();
			await expect(page.getByRole('button', { name: PLAYER_NAME })).toBeVisible();
		}
	);

	test(
		'goes back to the choice of the player when the remembered one is gone',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMap(page);
			await page.evaluate(
				([key, id]) => localStorage.setItem(key as string, id as string),
				[LAST_PLAYER_KEY, 'a-profile-that-does-not-exist']
			);

			await reloadPage(page);

			await expect(heading(page, message('play_players_title'))).toBeVisible();
			await page.getByRole('button', { name: PLAYER_NAME }).click();
			await expect(heading(page, message('play_map_title'))).toBeVisible();
		}
	);

	test(
		'works when the browser refuses to store anything locally',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await page.addInitScript((key) => {
				const real = window.localStorage;
				const refuse = () => {
					throw new DOMException('Access denied', 'SecurityError');
				};
				Object.defineProperty(window, 'localStorage', {
					value: {
						getItem: (name: string) => (name === key ? refuse() : real.getItem(name)),
						setItem: (name: string, value: string) =>
							name === key ? refuse() : real.setItem(name, value),
						removeItem: (name: string) => (name === key ? refuse() : real.removeItem(name))
					}
				});
			}, LAST_PLAYER_KEY);
			await reachMap(page);

			await reloadPage(page);

			await expect(heading(page, message('play_players_title'))).toBeVisible();
			await page.getByRole('button', { name: PLAYER_NAME }).click();
			await expect(heading(page, message('play_map_title'))).toBeVisible();
		}
	);

	test(
		'starts a game when the browser forbids any access to local storage',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const pageErrors: Error[] = [];
			page.on('pageerror', (error) => pageErrors.push(error));
			await page.addInitScript(() => {
				Object.defineProperty(window, 'localStorage', {
					get() {
						throw new DOMException('Access denied', 'SecurityError');
					}
				});
			});

			await openPage(page, '/');
			await expect(heading(page, message('app_name'))).toBeVisible();

			await reachMap(page);
			await startLesson(page, FIRST);
			const firstGroup = await currentGroup(page);
			await page.keyboard.type(firstGroup);
			await expect.poll(() => currentGroup(page)).not.toBe(firstGroup);
			expect(pageErrors).toEqual([]);
		}
	);

	test('offers a second player on the same device', CHROMIUM_ONLY, async ({ page }) => {
		await reachMap(page);
		await button(page, message('play_change_player')).click();

		await expect(page.getByRole('button', { name: PLAYER_NAME })).toBeVisible();
		await button(page, message('play_new_player')).click();
		await page.getByLabel(message('play_new_label')).fill('Zoé');
		await button(page, message('play_new_submit')).click();
		await checkKeyboard(page, 'same');
		await expect(page.getByRole('button', { name: SECOND.title })).toHaveCount(0);
		await button(page, message('play_change_player')).click();
		await expect(page.getByRole('button', { name: PLAYER_NAME })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Zoé' })).toBeVisible();
	});

	test(
		'answers a bad nickname with a kind message that helps to fix it',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await openPlay(page);
			await button(page, message('play_new_player')).click();
			const input = page.getByLabel(message('play_new_label'));

			await button(page, message('play_new_submit')).click();
			await expect(page.getByRole('alert')).toHaveText(message('play_new_error_empty'));
			await expect(input).toHaveAttribute('aria-invalid', 'true');

			// The field stops at the longest nickname: one letter too many is not written.
			await input.fill('a'.repeat(MAX_NAME_LENGTH + 1));
			await expect(input).toHaveValue('a'.repeat(MAX_NAME_LENGTH));
			await button(page, message('play_new_submit')).click();
			await expect(heading(page, message('play_check_title'))).toBeVisible();
		}
	);

	test('says the keyboard is ready when the keys write the expected letters', async ({ page }) => {
		await openPlay(page);
		await createPlayer(page);

		await checkKeyboard(page, 'same');
	});

	test(
		'draws the key with two characters as it is printed, and asks for the one below',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const accent = CHECK_KEYS.find((key) => !key.pressable);
			await openPlay(page);
			await createPlayer(page);
			await button(page, message('play_check_continue')).click();

			for (const key of CHECK_KEYS) {
				await expect(heading(page, message('play_check_prompt', { key: key.label }))).toBeVisible();
				if (key === accent) break;
				await expect(page.locator('.tile')).toHaveText(key.label);
				await answerCheckKey(page, key, 'same');
			}

			// The é key of an AZERTY keyboard: the 2 above, the é below.
			await expect(page.locator('.tile > span')).toHaveText(['2', accent?.label ?? '']);
		}
	);

	test('says each key of the check to a screen reader, and explains Caps Lock when it is on', async ({
		page
	}) => {
		const [first, second] = CHECK_KEYS;
		const status = page.getByRole('status');
		const field = page.locator('#keyboard-check-input');
		await openPlay(page);
		await createPlayer(page);
		await button(page, message('play_check_continue')).click();

		await expect(status).toHaveCount(1);
		await expect(status).toContainText(
			message('play_check_step', { position: 1, total: CHECK_KEYS.length })
		);
		await expect(status).toContainText(message('play_check_prompt', { key: first?.label ?? '' }));
		await expect(page.locator('[data-caps-lock]')).toHaveCount(0);

		await field.evaluate((element) => {
			element.dispatchEvent(
				new KeyboardEvent('keydown', {
					key: 'Shift',
					code: 'ShiftLeft',
					modifierCapsLock: true,
					bubbles: true
				})
			);
		});
		// The paragraph on screen is hidden from a screen reader: the one live region says it.
		await expect(page.locator('[data-caps-lock]')).toHaveText(message('game_shared_caps_lock'));
		await expect(status).toContainText(message('game_shared_caps_lock'));

		await field.evaluate((element) => {
			element.dispatchEvent(
				new KeyboardEvent('keyup', { key: 'CapsLock', code: 'CapsLock', bubbles: true })
			);
		});
		await expect(page.locator('[data-caps-lock]')).toHaveCount(0);

		if (first) await answerCheckKey(page, first, 'same');
		await expect(status).toContainText(message('play_check_prompt', { key: second?.label ?? '' }));
	});

	test('lets the child try again when the keys wrote other letters, with the keyboard alone', async ({
		page
	}) => {
		await openPlay(page);
		await createPlayer(page);
		await button(page, message('play_check_continue')).click();

		await answerCheckKeys(page, 'different');
		// No blame, no jargon, nothing about the settings of the child; the adult is not called yet.
		await expect(page.getByText(message('play_check_diff_text'))).toBeVisible();
		await expect(page.getByText(message('play_check_diff_adult'))).toHaveCount(0);
		await expect(page.locator('main')).not.toContainText(/réglages/i);
		const retry = button(page, message('play_check_retry'));
		await expect(retry).toBeFocused();
		await expect(retry).toHaveAccessibleDescription(
			`${message('play_check_diff_title')} ${message('play_check_diff_text')}`
		);

		await page.keyboard.press('Enter');
		await expect(
			heading(page, message('play_check_prompt', { key: FIRST_CHECK_KEY }))
		).toBeVisible();
		await expect(page.locator('#keyboard-check-input')).toBeFocused();
		await answerCheckKeys(page, 'same');
		await expect(button(page, message('play_check_continue'))).toBeFocused();
		await page.keyboard.press('Enter');
		await throughFirstLessonToMap(page);
	});

	test(
		'tells the child to ask an adult from the second difference in a row, and still lets the child play',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await page.setViewportSize(LAPTOP_VIEWPORT);
			await openPlay(page);
			await createPlayer(page);
			await button(page, message('play_check_continue')).click();

			await answerCheckKeys(page, 'different');
			await expect(page.getByText(message('play_check_diff_adult'))).toHaveCount(0);
			await button(page, message('play_check_retry')).click();
			await answerCheckKeys(page, 'different');

			await expect(page.getByText(message('play_check_diff_adult'))).toBeVisible();
			await expect(button(page, message('play_check_retry'))).toBeFocused();
			// Nothing locks the game: playing is still one press away, and says what the help will do.
			const anyway = button(page, message('play_check_play_anyway'));
			await expect(anyway).toBeInViewport({ ratio: WHOLE_IN_VIEW });
			await expect(page.getByText(message('play_check_play_anyway_note'))).toBeInViewport({
				ratio: WHOLE_IN_VIEW
			});
			await expect(anyway).toHaveAccessibleDescription(message('play_check_play_anyway_note'));
			await activateByTab(page, anyway);
			await throughFirstLessonToMap(page);

			// The check is done: the child is not asked again.
			await reloadPage(page);
			await expect(heading(page, message('play_map_title'))).toBeVisible();
		}
	);

	test('counts a key the child does not find as a difference, with the keyboard alone', async ({
		page
	}) => {
		const wayOut = page.locator('[data-screen-back] button');
		const notFound = button(page, message('play_check_not_found'));
		const field = page.locator('#keyboard-check-input');
		await openPlay(page);
		await createPlayer(page);
		await button(page, message('play_check_continue')).click();
		await expect(
			heading(page, message('play_check_prompt', { key: FIRST_CHECK_KEY }))
		).toBeVisible();

		// Tab goes round the screen: the way out, the button, the field again; no trap, no way out of the page.
		// The field is hidden: the key drawn wears the focus ring while the keyboard writes in it.
		const ring = () =>
			page.locator('.tile-zone').evaluate((zone) => getComputedStyle(zone).borderTopColor);
		await expect(field).toBeFocused();
		expect(await ring()).not.toBe(NO_COLOR);
		await page.keyboard.press('Tab');
		await expect(wayOut).toBeFocused();
		expect(await ring()).toBe(NO_COLOR);
		await page.keyboard.press('Tab');
		await expect(notFound).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(field).toBeFocused();
		expect(await ring()).not.toBe(NO_COLOR);
		await page.keyboard.press('Shift+Tab');
		await expect(notFound).toBeFocused();

		// Enter keeps its role on the button: the key is skipped, and the next one is asked in the field.
		await page.keyboard.press('Enter');
		const [, ...others] = CHECK_KEYS;
		await expect(
			heading(page, message('play_check_prompt', { key: others[0]?.label ?? '' }))
		).toBeVisible();
		await expect(field).toBeFocused();
		for (const key of others) {
			await expect(heading(page, message('play_check_prompt', { key: key.label }))).toBeVisible();
			await answerCheckKey(page, key, 'same');
		}

		await expect(heading(page, message('play_check_diff_title'))).toBeVisible();
		await expect(button(page, message('play_check_retry'))).toBeFocused();
	});

	test('applies a setting at once and keeps it after a reload', async ({ page }) => {
		await reachMap(page);
		await button(page, message('play_settings_open')).click();
		await expect(heading(page, message('settings_title'))).toBeVisible();
		const radio = (legend: string, label: string) =>
			page.getByRole('group', { name: legend }).getByRole('radio', { name: label });
		const root = page.locator('html');
		const property = (name: string) =>
			page.evaluate(
				(token) => getComputedStyle(document.documentElement).getPropertyValue(token).trim(),
				name
			);

		await radio(message('settings_theme_label'), message('settings_theme_dark')).check();
		await radio(message('settings_scale_label'), message('settings_scale_xl')).check();
		await radio(message('settings_spacing_label'), message('settings_spacing_wider')).check();

		await expect(root).toHaveAttribute('data-theme', 'dark');
		await expect(root).toHaveAttribute('data-text-scale', 'xl');
		await expect(root).toHaveAttribute('data-text-spacing', 'wider');
		await expect(page.getByText(message('settings_saved'))).toBeVisible();
		expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe(
			'dark'
		);
		expect(await property('--dd-typing-size-current')).toBe(await property('--dd-typing-size-xl'));

		await reloadPage(page);
		await expect(heading(page, message('play_map_title'))).toBeVisible();
		await expect(root).toHaveAttribute('data-theme', 'dark');
		await expect(root).toHaveAttribute('data-text-scale', 'xl');
		await button(page, message('play_settings_open')).click();
		await expect(
			radio(message('settings_theme_label'), message('settings_theme_dark'))
		).toBeChecked();
		await expect(
			radio(message('settings_scale_label'), message('settings_scale_xl'))
		).toBeChecked();
		await button(page, message('settings_back')).click();

		await button(page, message('play_change_player')).click();
		await expect(heading(page, message('play_players_title'))).toBeVisible();
		await expect(root).not.toHaveAttribute('data-theme', /.+/);
		await page.getByRole('button', { name: PLAYER_NAME }).click();
		await expect(root).toHaveAttribute('data-theme', 'dark');
	});

	test(
		'keeps the pictures of the games in view on a laptop screen',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await page.setViewportSize({ width: 1280, height: 720 });
			await reachMap(page);
			await openIntro(page, FIRST);

			// Whole, give or take a sub-pixel: the browser measures 0.9999998 for a picture fully in view.
			for (const game of world.gameIds)
				await expect(playButton(page, game)).toBeInViewport({ ratio: WHOLE_IN_VIEW });
		}
	);

	test(
		'shows the settings at the top of the map and of a lesson, and from the pause of a game',
		CHROMIUM_ONLY,
		async ({ page }) => {
			// The game ends on the reward of a group done: it stays.
			await setRewards(page, 'hold');
			await reachMap(page);
			const settingsButton = button(page, message('play_settings_open'));
			const top = page.locator('header.top-bar');
			await expect(top.getByRole('button', { name: message('play_settings_open') })).toBeVisible();
			const barBox = await top.boundingBox();
			const mapTitle = await heading(page, message('play_map_title')).boundingBox();
			expect(barBox?.y ?? Infinity).toBeLessThan(mapTitle?.y ?? -Infinity);

			await openIntro(page, FIRST);
			await expect(settingsButton).toBeVisible();
			await proposedGame(page).click();
			await expect(groupLabel(page)).toHaveText(GROUP_LABEL);
			await expect(top).toHaveCount(0);
			const group = await currentGroup(page);
			await page.keyboard.type(group.slice(0, 1));
			const typedOne = await groupLabel(page).textContent();

			// The settings opened from the pause give the paused game back, where it was.
			await page.keyboard.press('Escape');
			await page
				.getByRole('dialog')
				.getByRole('button', { name: message('play_settings_open') })
				.click();
			await expect(heading(page, message('settings_title'))).toBeVisible();
			await button(page, message('settings_back')).click();
			const resume = page
				.getByRole('dialog')
				.getByRole('button', { name: message('game_shared_resume') });
			await expect(resume).toBeFocused();
			await page.keyboard.press('Enter');
			await expect(groupLabel(page)).toHaveText(typedOne ?? '');
			await page.keyboard.type(group.slice(1));
			await expect(groupLabel(page)).toHaveText(GROUP_DONE);
		}
	);

	test('opens the settings at their top with Close above them, and gives the map its scroll back', async ({
		page
	}) => {
		await reachMapAs(page, profileAfter(SECOND.id));
		const scrollY = () => page.evaluate(() => Math.round(window.scrollY));
		await page.evaluate(() => window.scrollTo(0, 400));
		const before = await scrollY();
		expect(before).toBeGreaterThan(0);

		// A click that does not scroll the page first, so that the position kept is the one above.
		await button(page, message('play_settings_open')).dispatchEvent('click');
		await expect(heading(page, message('settings_title'))).toBeVisible();
		await expect.poll(scrollY).toBe(0);
		const close = button(page, message('settings_back'));
		const closeBox = await close.boundingBox();
		const firstGroup = await page.getByRole('group').first().boundingBox();
		expect(closeBox?.y ?? Infinity).toBeLessThan(firstGroup?.y ?? -Infinity);

		await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
		await close.dispatchEvent('click');
		await expect(heading(page, message('play_map_title'))).toBeVisible();
		await expect.poll(scrollY).toBe(before);
	});

	test(
		'helps a child who hesitates in a later lesson, and only then',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const third = world.lessons[2] as Lesson;
			await reachMapAs(page, profileAfter(SECOND.id));
			await startLesson(page, third);

			const hand = page.locator('[data-hand-guide] [data-active]');
			// Up to the first key the child already knows: the new keys are shown, a known one is not.
			for (;;) {
				const group = await currentGroup(page);
				const known = [...group].findIndex((char) => !third.newChars.includes(char));
				if (known >= 0) {
					await page.keyboard.type(group.slice(0, known));
					break;
				}
				await page.keyboard.type(group);
			}

			await expect(hand).toHaveCount(0);
			await expect(hand).toHaveCount(1);
		}
	);

	test(
		'draws the next star half full when it was nearly won, and says so kindly',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const { seed } = exerciseWith(
				FIRST.id,
				{ themeId: world.themeId },
				(group) => group.length > 0
			);
			await reachMap(page);
			await openIntro(page, FIRST);
			await seedExercise(page, seed);
			await proposedGame(page).click();
			await expect(groupLabel(page)).toHaveText(GROUP_LABEL);

			await typeWithMistakes(page, await currentGroup(page), 2);
			await nextStep(page);
			await typeToResult(page, { start: 1 });

			await expect(page.getByText(message('play_result_almost'))).toBeVisible();
			await expect(page.locator('[data-almost]')).toHaveCount(1);
		}
	);

	test('hides the on-screen keyboard when asked to', CHROMIUM_ONLY, async ({ page }) => {
		// The test ends on the reward of the group done: it stays.
		await setRewards(page, 'hold');
		await reachMap(page);
		await button(page, message('play_settings_open')).click();
		await page
			.getByRole('group', { name: message('settings_keyboard_label') })
			.getByRole('radio', { name: message('settings_off') })
			.check();
		await button(page, message('settings_back')).click();

		await startLesson(page, FIRST);

		await expect(page.locator('.keyboard')).toHaveCount(0);
		await page.keyboard.type(await currentGroup(page));
		await expect(groupLabel(page)).toHaveText(GROUP_DONE);
	});

	test(
		'rests two hands on the keyboard in the first lessons and lights up the finger to use',
		CHROMIUM_ONLY,
		async ({ page }) => {
			// The test ends on the reward of the group done: it stays.
			await setRewards(page, 'hold');
			await reachMap(page);
			await startLesson(page, FIRST);

			const hands = page.locator('.keyboard [data-hand-guide]');
			await expect(hands).toBeVisible();
			// One drawn finger per home key: in ten fingers, the left thumb has none and is not drawn.
			const homeKeys = readJson<{ homeKeys: Record<string, string> }>(
				'layouts/fingering/ten-fingers-iso.json'
			).homeKeys;
			await expect(hands.locator('[data-finger]')).toHaveCount(Object.keys(homeKeys).length);
			await expect(hands.locator('[data-active]')).toHaveCount(1);
			// At rest, by default, filled under their contour: both palms and every finger (version 20);
			// the finger that shows the key is filled in its own colour.
			await expect(hands).toHaveAttribute('data-hand-drawing', 'filled');
			await expect(hands.locator('[data-hand-fill="resting"] polygon')).toHaveCount(2);
			await expect(hands.locator('[data-hand-fill="resting"] line')).toHaveCount(
				Object.keys(homeKeys).length
			);
			await expect(hands.locator('g[mask] [data-finger]')).toHaveCount(
				Object.keys(homeKeys).length
			);
			await expect(hands.locator('[data-active] .active-fill')).toHaveCount(1);
			await page.keyboard.type(await currentGroup(page));
			await expect(groupLabel(page)).toHaveText(GROUP_DONE);
		}
	);

	test('takes the hands away when the setting says never', CHROMIUM_ONLY, async ({ page }) => {
		await reachMap(page);
		await button(page, message('play_settings_open')).click();
		await page
			.getByRole('group', { name: message('settings_hand_label') })
			.getByRole('radio', { name: message('settings_hand_off') })
			.check();
		await expect(page.getByText(message('settings_saved'))).toBeVisible();
		await button(page, message('settings_back')).click();

		await openIntro(page, FIRST);
		await expect(page.locator('.keyboard')).toBeVisible();
		await expect(page.locator('[data-hand-guide]')).toHaveCount(0);
		await proposedGame(page).click();
		await expect(groupLabel(page)).toHaveText(GROUP_LABEL);
		await expect(page.locator('.keyboard')).toBeVisible();
		await expect(page.locator('[data-hand-guide]')).toHaveCount(0);
	});

	test(
		'suggests a break after the play time of the rules, and never before',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await page.clock.install();
			await reachMap(page);
			await startLesson(page, FIRST);
			await page.keyboard.type((await currentGroup(page)).slice(0, 1));

			await stayAtTheKeyboard(page, playRules.sessionLengths.normal.clockMinutes + 1);
			await page.keyboard.type((await currentGroup(page)).slice(1));
			await typeToResult(page, { start: 1 });

			await expect(page.getByText(message('play_break_suggest'), { exact: true })).toBeVisible();
			await expect(page.getByText(message('play_break_suggest_detail'))).toBeVisible();
			await expect(button(page, message('play_break_button'))).toBeVisible();
			await expect(button(page, message('play_result_replay'))).toBeVisible();
			await expect(button(page, message('play_result_map'))).toBeVisible();

			// The first lesson passed tells a line of the story, but not before the break the child asked for.
			await button(page, message('play_break_button')).click();
			await expect(heading(page, message('play_break_title'))).toBeVisible();
			await expect(page.locator('[data-story-continue]')).toHaveCount(0);
			await button(page, message('play_break_return')).click();
			await expect(heading(page, message('play_map_title'))).toBeVisible();

			await startLesson(page, FIRST);
			await typeToResult(page);
			await expect(button(page, message('play_result_map'))).toBeVisible();
			await expect(page.getByText(message('play_break_suggest'))).toHaveCount(0);
		}
	);

	test(
		'opens the second world once the first is done, and lets the child choose its game',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, profileAfter(lastLessonOf(world).id));

			for (const item of worlds) {
				await expect(
					page
						.getByRole('region', { name: item.title, exact: true })
						.getByRole('heading', { level: 2 })
				).toContainText(item.title);
			}
			await expect(page.getByText(message('play_world_current'))).toHaveCount(1);
			await expect(
				page
					.getByRole('region', { name: NEXT_WORLD.title })
					.getByText(message('play_world_current'))
			).toBeVisible();
			// The first world, finished, is folded on arrival (audit E-19): opened, its stars show.
			await openWorld(page, world.id);
			await expect(lessonRow(page, FIRST).getByRole('img', { name: stars(3) })).toBeVisible();
			await expect(page.getByRole('button', { name: NEXT_FIRST.title })).toBeVisible();
			await expect(page.getByRole('button', { name: NEXT_SECOND.title })).toHaveCount(0);
			await expect(lessonRow(page, NEXT_SECOND)).toContainText(message('play_lesson_locked'));

			await openIntro(page, NEXT_FIRST);
			await expect(
				page.getByRole('list', { name: message('play_game_choice_legend') })
			).toBeVisible();
			await expect(page.locator('button[data-game]')).toHaveCount(NEXT_WORLD.gameIds.length);
			for (const gameId of NEXT_WORLD.gameIds) await expect(playButton(page, gameId)).toBeVisible();
			await expect(proposedGame(page)).toHaveAttribute('data-game', DEFAULT_GAME);
			await expect(playButton(page, DEFAULT_GAME)).toBeFocused();

			await activateByTab(page, playButton(page, OTHER_GAME));

			await expect(groupLabel(page)).toHaveText(GROUP_LABEL);
			await expect(progressPicture(page, OTHER_GAME, 0)).toBeVisible();
			await expect(progressPicture(page, DEFAULT_GAME, 0)).toHaveCount(0);
		}
	);

	test(
		'remembers the game of a lesson, and proposes another one when it is played again',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const profile = profileAfter(lastLessonOf(world).id);
			await reachMapAs(page, profile);
			await openIntro(page, NEXT_FIRST);
			await expect(proposedGame(page)).toHaveAttribute('data-game', DEFAULT_GAME);

			await playButton(page, OTHER_GAME).click();
			await expect(progressPicture(page, OTHER_GAME, 0)).toBeVisible();
			await expect
				.poll(async () => (await storedRecord(page, profile))?.['lastGameByWorld'])
				.toEqual({ [NEXT_WORLD.id]: OTHER_GAME, [NEXT_FIRST.id]: OTHER_GAME });

			await reloadPage(page);

			await expect(heading(page, message('play_map_title'))).toBeVisible();
			await openIntro(page, NEXT_FIRST);
			await expect(proposedGame(page)).toHaveAttribute('data-game', GAME_AFTER_OTHER);
			await proposedGame(page).click();
			await expect(groupLabel(page)).toHaveText(GROUP_LABEL);
			await expect(progressPicture(page, GAME_AFTER_OTHER, 0)).toBeVisible();
		}
	);

	test(
		'draws another subject each time the magic drawing is played (ADR-049)',
		CHROMIUM_ONLY,
		async ({ page }) => {
			// The play already finished is installed: the count it leaves is written by the test below.
			const profile = profileAfter(FIRST.id);
			await reachMapAs(page, profile);
			const subject = page.locator('svg[data-picture]');

			await openIntro(page, FIRST);
			await playButton(page, DRAWING).click();
			await expect(subject).toHaveAttribute('data-picture', /./);
			const first = await subject.getAttribute('data-picture');
			await page.keyboard.press('Escape');
			await button(page, message('game_shared_quit')).click();
			await expect(heading(page, message('play_map_title'))).toBeVisible();

			await installProfile(page, withGamePlayed(profile, DRAWING));
			await reloadPage(page);
			await expect(heading(page, message('play_map_title'))).toBeVisible();
			await openIntro(page, FIRST);
			await playButton(page, DRAWING).click();
			await expect(subject).toHaveAttribute('data-picture', /./);
			expect(await subject.getAttribute('data-picture')).not.toBe(first);
		}
	);

	test('writes each finished play, its game and its day in the journal of the profile (ADR-049, ADR-054)', async ({
		page
	}) => {
		const profile = profileAfter(FIRST.id);
		await reachMapAs(page, profile);
		await openIntro(page, FIRST);
		await playButton(page, DRAWING).click();
		const startedAt = Date.now();
		await typeToResult(page);
		await expect
			.poll(async () => (await storedRecord(page, profile))?.['gamePlays'])
			.toEqual({ [DRAWING]: 1 });

		const journal = async () => {
			const reading = readProfile(await storedRecord(page, profile));
			return reading.ok ? reading.profile : undefined;
		};
		await expect.poll(async () => (await journal())?.sessions.length).toBe(1);
		const saved = await journal();
		const session = saved?.sessions[0];
		expect(session).toMatchObject({ lessonId: FIRST.id, gameId: DRAWING });
		expect(session?.finishedAt).toBeGreaterThanOrEqual(startedAt);
		expect(session?.totalKeystrokes).toBeGreaterThan(0);
		expect(saved?.practiceDays).toEqual([
			localDay(session?.finishedAt ?? 0, session?.utcOffsetMinutes ?? 0)
		]);
	});

	test(
		'puts real words of the banks in the groups of a lesson that asks for words',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const entries = typableEntries(NEXT_FIRST);
			// One play already made: an odd play has no story phrase, so its groups mix words in.
			const profile = profileAfter(NEXT_FIRST.id);
			const { seed, exercise } = exerciseWith(
				NEXT_FIRST.id,
				{
					words: wordBank,
					phrases: phraseBank,
					progress: profile.progress,
					firstOfDay: true,
					themeId: worldOf(NEXT_FIRST.id).themeId,
					...bankLimits(NEXT_FIRST.id, profile)
				},
				(group) => entries.bankWords.has(group)
			);
			await reachMapAs(page, profile);
			await openIntro(page, NEXT_FIRST);
			await seedExercise(page, seed);
			await proposedGame(page).click();
			await expect(groupLabel(page)).toHaveText(GROUP_LABEL);

			const { groups } = await typeToResult(page);

			expect(groups).toEqual(exercise.groups);
			expect(groups.some((group) => entries.bankWords.has(group))).toBe(true);
			for (const group of groups) {
				for (const char of toGraphemes(group)) expect(entries.learned.has(char), group).toBe(true);
			}
		}
	);

	test(
		'plays a whole lesson of the second world with the recipe, up to the result',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, profileAfter(NEXT_FIRST.id));
			await openIntro(page, NEXT_SECOND);
			await playButton(page, RECIPE).click();
			await expect(progressPicture(page, RECIPE, 0)).toBeVisible();

			const { typed } = await typeToResult(page);

			await expect(heading(page, message('play_result_headline_3'))).toBeVisible();
			await expect(
				page.getByText(plural('play_result_accuracy', typed, { correct: typed, total: typed }))
			).toBeVisible();
			await resultToMap(page);
			await expect(lessonRow(page, NEXT_SECOND).getByRole('img', { name: stars(3) })).toBeVisible();
			await expect(page.getByRole('button', { name: NEXT_THIRD.title })).toBeVisible();
		}
	);

	test('plays a lesson of the world of the stars with the rocket and types a capital sentence', async ({
		page
	}) => {
		// Some ninety keys, one by one: on a busy computer it takes its time.
		test.slow();
		const uppercase = allLessons.find((lesson) => lesson.unlocks.includes('uppercase'));
		if (!uppercase) throw new Error('No lesson unlocks the capitals');
		const lesson = lessonAfter(uppercase.id);
		const profile = profileAfter(uppercase.id);
		const entries = typableEntries(lesson);
		const { seed, exercise } = exerciseWith(
			lesson.id,
			{
				words: wordBank,
				phrases: phraseBank,
				progress: profile.progress,
				firstOfDay: true,
				themeId: worldOf(lesson.id).themeId,
				...bankLimits(lesson.id, profile)
			},
			// The warm-up written for the lesson has capitals too: a phrase of the banks is wanted.
			(group) => CAPITAL_SENTENCE.test(group) && entries.phrases.has(group)
		);
		await reachMapAs(page, profile);
		await openIntro(page, lesson);
		await seedExercise(page, seed);
		await playButton(page, ROCKET).click();
		await expect(progressPicture(page, ROCKET, 0)).toBeVisible();

		const { groups } = await typeToResult(page);

		expect(groups).toEqual(exercise.groups);
		expect(groups.some((group) => CAPITAL_SENTENCE.test(group) && entries.phrases.has(group))).toBe(
			true
		);
		await expect(button(page, message('play_result_map'))).toBeVisible();
	});

	test('keeps the whole scene for each third of a play from the third world on, a short reward between', async ({
		page
	}) => {
		await setRewards(page, 'hold');
		const uppercase = allLessons.find((lesson) => lesson.unlocks.includes('uppercase'));
		if (!uppercase) throw new Error('No lesson unlocks the capitals');
		await reachMapAs(page, profileAfter(uppercase.id));
		await openIntro(page, lessonAfter(uppercase.id));
		await playButton(page, ROCKET).click();
		const short = page.locator('.game[data-short-reward]');
		const bubble = page.locator('.bubble');

		await page.keyboard.type(await currentGroup(page));
		await expect(groupLabel(page)).toHaveText(GROUP_DONE);
		await expect(short).toHaveCount(1);
		await expect(bubble).toBeHidden();

		// The first whole one comes at the third: never later than the fourth group.
		for (let group = 1; group < 4 && (await short.count()) > 0; group++) {
			await passReward(page);
			await page.keyboard.type(await currentGroup(page));
			await expect(groupLabel(page)).toHaveText(GROUP_DONE);
		}
		await expect(short).toHaveCount(0);
		await expect(bubble).toBeVisible();
	});

	test(
		'plays without the word bank when it cannot be loaded, and says so in the console',
		CHROMIUM_ONLY,
		async ({ page }) => {
			// The test ends on the reward of the group done: it stays.
			await setRewards(page, 'hold');
			const errors: string[] = [];
			page.on('console', (entry) => {
				if (entry.type() === 'error') errors.push(entry.text());
			});
			// Found in the site served, not in the answers: one read while the page reloads is lost.
			const withBank = readdirSync(E2E_SITE_DIRECTORY, { recursive: true, encoding: 'utf8' })
				.filter((file) => file.endsWith('.js') && file.includes('immutable'))
				.filter((file) =>
					readFileSync(join(E2E_SITE_DIRECTORY, file), 'utf8').includes(wordBank.id)
				);
			expect(withBank.length).toBeGreaterThan(0);
			for (const file of withBank) {
				await page.route(`**/${basename(file)}`, (route) => route.abort());
			}
			await reachMapAs(page, profileAfter(lastLessonOf(world).id));

			await startLesson(page, NEXT_FIRST);
			await page.keyboard.type(await currentGroup(page));

			await expect(groupLabel(page)).toHaveText(GROUP_DONE);
			expect(errors.filter((text) => text.includes('word bank'))).toHaveLength(1);
			expect(errors.filter((text) => text.includes('phrase bank'))).toHaveLength(0);
		}
	);

	test('opens a profile stored by the first version, that only knows the first lessons, and finds its stars', async ({
		page
	}) => {
		const failures: string[] = [];
		page.on('pageerror', (error) => failures.push(error.message));
		const legacy = advancedProfile({ name: PLAYER_NAME, passed: LEGACY_LESSON_STARS });
		await reachMapAs(page, legacy, 'version-1');

		await expect(page.getByRole('alert')).toHaveCount(0);
		expect((await storedRecord(page, legacy))?.['schemaVersion']).toBe(1);
		const furthest = allLessons.findLastIndex((lesson) => lesson.id in LEGACY_LESSON_STARS);
		/** A grand tour opens once the last lesson on the way of its world is passed (ADR-075). */
		const wayPassed = (tour: Lesson) => {
			const last = worldOf(tour.id).lessons.findLast((lesson) => lesson.optional !== true);
			return last !== undefined && last.id in LEGACY_LESSON_STARS;
		};
		for (const item of worlds) await showWorld(page, item.id);
		for (const [index, lesson] of allLessons.entries()) {
			// A lesson passed by the first version stays open, and so does the whole way up to it,
			// lessons inserted before it included (ADR-075): nothing is to play again to go on.
			const open = lesson.tour === undefined ? index <= furthest + 1 : wayPassed(lesson);
			const row = lessonRow(page, lesson);
			const legacyStars = LEGACY_LESSON_STARS[lesson.id];
			if (!open) {
				await expect(page.getByRole('button', { name: lesson.title })).toHaveCount(0);
				await expect(row).toContainText(message('play_lesson_locked'));
			} else if (legacyStars !== undefined) {
				await expect(row.getByRole('img', { name: stars(legacyStars) })).toBeVisible();
				await expect(row).toContainText(message('play_lesson_done'));
			} else {
				await expect(page.getByRole('button', { name: lesson.title })).toBeVisible();
				await expect(row).toContainText(
					message(lesson.tour === undefined ? 'play_lesson_current' : 'play_lesson_tour_open')
				);
			}
		}
		expect(failures).toEqual([]);
	});

	test('opens a profile stored by the second version, finds its stars, and keeps its recent results from the next play on', async ({
		page
	}) => {
		const failures: string[] = [];
		page.on('pageerror', (error) => failures.push(error.message));
		const passed: Record<string, StarCount> = { [FIRST.id]: 2, [SECOND.id]: 1 };
		const stored = advancedProfile({ name: PLAYER_NAME, passed });
		const totals = { attempts: OLD_KEYSTROKES, errors: OLD_KEYSTROKES };
		const legacy = withProgress(stored, {
			...stored.progress,
			chars: Object.fromEntries(FIRST.newChars.map((char) => [char, { ...totals, recent: [] }]))
		});
		await reachMapAs(page, legacy, 'version-2');

		await expect(page.getByRole('alert')).toHaveCount(0);
		const untouched = await storedRecord(page, legacy);
		expect(untouched?.['schemaVersion']).toBe(2);
		expect(untouched?.['progress']).toEqual({
			lessons: legacy.progress.lessons,
			chars: Object.fromEntries(FIRST.newChars.map((char) => [char, totals]))
		});
		for (const [id, count] of Object.entries(passed)) {
			const lesson = allLessons.find((item) => item.id === id);
			if (!lesson) throw new Error(`Unknown lesson: ${id}`);
			const row = lessonRow(page, lesson);
			await expect(row.getByRole('img', { name: stars(count) })).toBeVisible();
			await expect(row).toContainText(message('play_lesson_done'));
		}
		await expect(lessonRow(page, lessonAfter(SECOND.id))).toContainText(
			message('play_lesson_current')
		);

		await startLesson(page, FIRST);
		const { groups } = await typeToResult(page);

		const typed = groups.flatMap((group) => toGraphemes(group));
		const readStored = async () => {
			const record = await storedRecord(page, legacy);
			const reading = readProfile(record);
			return reading.ok ? { record, profile: reading.profile } : undefined;
		};
		await expect
			.poll(async () => (await readStored())?.profile.progress.lessons[FIRST.id]?.attempts)
			.toBe((legacy.progress.lessons[FIRST.id]?.attempts ?? 0) + 1);
		const after = await readStored();
		if (!after) throw new Error('The profile can no longer be opened');
		expect(after.record?.['schemaVersion']).toBe(PROFILE_SCHEMA_VERSION);
		const saved = after.profile;
		for (const char of FIRST.newChars) {
			const asked = typed.filter((grapheme) => grapheme === char).length;
			expect(asked).toBeGreaterThan(0);
			const progress = saved.progress.chars[char];
			expect(progress?.attempts).toBe(OLD_KEYSTROKES + asked);
			expect(progress?.errors).toBe(OLD_KEYSTROKES);
			expect(progress?.recent.at(-1)).toEqual({
				attempts: asked,
				errors: 0,
				latencyMs: expect.any(Number)
			});
			expect(recentCharStats(saved.progress, char).attempts).toBeLessThan(OLD_KEYSTROKES + asked);
		}
		expect(saved.progress.lessons[FIRST.id]?.stars).toBe(PASSED_STARS);
		expect(saved.progress.lessons[SECOND.id]?.stars).toBe(passed[SECOND.id]);
		expect(failures).toEqual([]);
	});

	test(
		'shows the stars of an old lesson again once the new lessons before it are passed',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const old = allLessons.filter((lesson) => lesson.id in LEGACY_LESSON_STARS);
			const last = old[old.length - 1];
			if (!last) throw new Error('No lesson of the first version is left');
			const insertedBefore = allLessons[allLessons.indexOf(last) - 1];
			if (!insertedBefore) throw new Error('The last old lesson has no lesson before it');
			const passed = { ...passedThrough(insertedBefore.id), ...LEGACY_LESSON_STARS };
			await reachMapAs(page, advancedProfile({ name: PLAYER_NAME, passed }));

			for (const [id, count] of Object.entries(LEGACY_LESSON_STARS)) {
				const lesson = allLessons.find((item) => item.id === id);
				if (!lesson) throw new Error(`Unknown lesson: ${id}`);
				const home = worlds.find((item) => item.lessons.includes(lesson));
				await showWorld(page, home?.id ?? '');
				await expect(
					lessonRow(page, lesson).getByRole('img', { name: stars(count) })
				).toBeVisible();
			}
		}
	);
});

test.describe('play route, light and dark themes', () => {
	test('has no axe violation on the screens before the lesson', async ({ page }) => {
		// Nine screens, each audited in both themes.
		test.slow();
		await openPlay(page);
		await expectNoAxeViolation(page);

		await button(page, message('play_new_player')).click();
		await expect(heading(page, message('play_new_title'))).toBeVisible();
		await expectNoAxeViolation(page);
		await button(page, message('play_new_submit')).click();
		await expect(page.getByRole('alert')).toHaveText(message('play_new_error_empty'));
		await expectNoAxeViolation(page);

		await page.getByLabel(message('play_new_label')).fill(PLAYER_NAME);
		await button(page, message('play_new_submit')).click();
		await expect(heading(page, message('play_check_title'))).toBeVisible();
		await expectNoAxeViolation(page);
		await button(page, message('play_check_continue')).click();
		for (const [index, key] of CHECK_KEYS.entries()) {
			await expect(heading(page, message('play_check_prompt', { key: key.label }))).toBeVisible();
			if (index === 0) await expectNoAxeViolation(page);
			await answerCheckKey(page, key, 'different');
		}
		await expect(heading(page, message('play_check_diff_title'))).toBeVisible();
		await expectNoAxeViolation(page);
		await button(page, message('play_check_play_anyway')).click();

		// Straight on to the first lesson, its story first (audit V-13), then the map.
		await expect(page.locator('[data-story-continue]')).toBeVisible();
		await expectNoAxeViolation(page);
		await throughStory(page, heading(page, FIRST.title));
		await expectNoAxeViolation(page);
		await button(page, message('play_intro_back')).click();
		await expect(heading(page, message('play_map_title'))).toBeVisible();
		await expectNoAxeViolation(page);

		await button(page, message('play_settings_open')).click();
		await expect(heading(page, message('settings_title'))).toBeVisible();
		await expectNoAxeViolation(page);
	});

	test('has no axe violation on the map of all the worlds and on the choice of the game', async ({
		page
	}) => {
		await reachMapAs(page, profileAfter(lastLessonOf(world).id));
		await expect(
			page.getByRole('heading', { level: 2, name: worlds[worlds.length - 1]?.title })
		).toBeVisible();
		// The finished world is folded (audit E-19), the worlds to come are postcards (audit V-04):
		// audited so, then all opened with their lessons.
		await expect(page.getByRole('list')).toHaveCount(1);
		await expectNoAxeViolation(page);
		for (const item of worlds) await showWorld(page, item.id);
		await expect(page.getByRole('list')).toHaveCount(worlds.length);
		await expectNoAxeViolation(page);

		await openIntro(page, NEXT_FIRST);
		await expect(page.locator('button[data-game]')).toHaveCount(NEXT_WORLD.gameIds.length);
		await expectNoAxeViolation(page);
	});

	test('has no axe violation in the game and on the result', async ({ page }) => {
		// Five screens, each audited in both themes; the reward is looked at, then passed.
		test.slow();
		await setRewards(page, 'hold');
		await reachMap(page);
		await startLesson(page, FIRST);

		const group = await currentGroup(page);
		await expectNoAxeViolation(page);
		await page.keyboard.press(WRONG_KEY);
		await expect(page.locator('.target-text [data-error]')).toHaveCount(1);
		await expectNoAxeViolation(page);
		await page.keyboard.type(group);
		await expect(groupLabel(page)).toHaveText(GROUP_DONE);
		await expect(page.locator('.bubble')).toBeVisible();
		await expectNoAxeViolation(page);

		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog')).toBeVisible();
		await expectNoAxeViolation(page);
		await button(page, message('game_shared_resume')).click();

		await passReward(page);
		await typeToResult(page, { held: true, start: 1 });
		await expectNoAxeViolation(page);
	});

	test('has no axe violation on the result with a break and on the break screen', async ({
		page
	}) => {
		await page.clock.install();
		await reachMap(page);
		await startLesson(page, FIRST);
		await stayAtTheKeyboard(page, playRules.sessionLengths.normal.clockMinutes + 1);
		await typeToResult(page);

		await expect(button(page, message('play_break_button'))).toBeVisible();
		await expectNoAxeViolation(page);
		await button(page, message('play_break_button')).click();
		await expect(heading(page, message('play_break_title'))).toBeVisible();
		await expectNoAxeViolation(page);
	});
});
