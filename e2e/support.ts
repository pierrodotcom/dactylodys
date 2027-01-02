import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page } from '@playwright/test';
import { IDBFactory } from 'fake-indexeddb';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ProgressState, StarCount } from '../src/lib/engine/progression/types';
import { seededRng } from '../src/lib/engine/progression/test-support';
import { createProfile, markCalibrated, withProgress } from '../src/lib/state/profile';
import { createIndexedDbProfileStore } from '../src/lib/state/stores';
import {
	asVersion1,
	asVersion2,
	asVersion4,
	asVersion14,
	asVersion24
} from '../src/lib/state/test-support';
import type { Profile } from '../src/lib/state/types';
import { markFileName, siteMark } from '../tools/lib/e2e-site.js';

/** SvelteKit adds its announcer once the client app has taken over the page. */
const HYDRATION_SIGNAL = '#svelte-announcer';

/** Acting before hydration loses clicks and keystrokes: wait until the page reacts. */
export async function waitForHydration(page: Page): Promise<void> {
	await page.locator(HYDRATION_SIGNAL).waitFor({ state: 'attached' });
}

/**
 * How long the reward of a finished group lasts in a test (audit Q-06):
 * - `instant`: the next group, or the end of the game, comes at once, without a key. For a test that
 *   types through a lesson: it never waits for a reward, and no key is lost to one.
 * - `hold`: the reward stays until a key passes it (`passReward`). For a test that looks at a group
 *   done, its bubble, its note or its scene: it is still there however slow the machine is.
 */
export type RewardPace = 'instant' | 'hold';

/** Longer than any test: a held reward gives way to a key only. */
const HELD_REWARD_MS = 600_000;

const REWARD_TOKENS: Record<RewardPace, string> = {
	instant: '1ms',
	hold: `${HELD_REWARD_MS}ms`
};

/**
 * Sets the pace of the rewards in every page the test opens from now on; the last call wins. The
 * tokens are read when the game sets its timers: the delay before a key may pass a reward is
 * always short, the reminder to look at the screen as long as the reward.
 */
export async function setRewards(page: Page, pace: RewardPace): Promise<void> {
	const css =
		`:root{--dd-duration-celebration:${REWARD_TOKENS[pace]};--dd-duration-reward-delay:1ms;` +
		`--dd-duration-reward:1ms;--dd-duration-reminder:1ms;--dd-duration-reward-short-delay:1ms;--dd-duration-reward-short:1ms;--dd-duration-celebration-short:${REWARD_TOKENS[pace]}}`;
	await page.addInitScript((tokens) => {
		document.addEventListener('DOMContentLoaded', () => {
			const id = 'e2e-rewards';
			const style = document.getElementById(id) ?? document.createElement('style');
			style.id = id;
			style.textContent = tokens;
			document.head.append(style);
		});
	}, css);
}

/** What the text to type says: the group and the next character, or that the group is done. */
const TARGET_LABEL = '.target-text > .dd-visually-hidden';
const REWARD_TIMEOUT = 15_000;

/**
 * With `hold` rewards: passes the reward of the group just typed with Enter, as a child would, and
 * waits until it gives way to the next group or to the end of the game. A key passes a reward only
 * once the reward has been seen: Enter is pressed again until it does.
 */
export async function passReward(page: Page): Promise<void> {
	const done = loadMessages().templateRegex('ui_target_text_done');
	const label = page.locator(TARGET_LABEL);
	const rewarded = async () => (await label.allTextContents()).some((text) => done.test(text));
	await expect(async () => {
		if (await rewarded()) await page.keyboard.press('Enter');
		expect(await rewarded()).toBe(false);
	}).toPass({ timeout: REWARD_TIMEOUT });
}

const STORY_CONTINUE = '[data-story-continue]';
const STORY_TIMEOUT = 15_000;

/**
 * Passes the story told between two exercises (ADR-042) until `next` shows, and says how many
 * moments were told: a test that is not about the story goes on where it was going. `keyboard`:
 * Enter on the button once it has the focus, as a child would.
 */
export async function throughStory(
	page: Page,
	next: Locator,
	options: { keyboard?: boolean } = {}
): Promise<number> {
	const proceed = page.locator(STORY_CONTINUE);
	let told = 0;
	await expect(async () => {
		if (await next.isVisible()) return;
		if (await proceed.isVisible()) {
			if (options.keyboard) {
				await expect(proceed).toBeFocused({ timeout: 1000 });
				await page.keyboard.press('Enter');
			} else {
				await proceed.click();
			}
			told += 1;
		}
		await expect(next).toBeVisible({ timeout: 500 });
	}).toPass({ timeout: STORY_TIMEOUT });
	return told;
}

/**
 * A new child goes from the keyboard check straight on to the first lesson, its story first (audit
 * V-13): passes both and takes the way out, to the map.
 */
export async function throughFirstLessonToMap(page: Page): Promise<void> {
	const { message } = loadMessages();
	const back = page.getByRole('button', { name: message('play_intro_back'), exact: true });
	await throughStory(page, back);
	await back.click();
	await expect(page.getByRole('heading', { name: message('play_map_title') })).toBeVisible();
}

const RESULT_STEP = '[data-result-step="result"]';
const STEP_CONTINUE = '[data-result-step] [data-result-continue]';
const NAME_STEP = '[data-result-step="name"]';
const RESULT_TIMEOUT = 15_000;

/** Presses Tab until the element has the focus, then Enter, as a child at the keyboard would. */
async function pressByTab(page: Page, target: Locator): Promise<void> {
	for (let press = 0; press < 30; press++) {
		if (await target.evaluate((element) => element === document.activeElement)) break;
		await page.keyboard.press('Tab');
	}
	await expect(target).toBeFocused({ timeout: 1000 });
	await page.keyboard.press('Enter');
}

/**
 * Passes the steps of the result before its stars (audit E-04): « Continuer » on each reward won,
 * « Plus tard » to the name of the companion. Says how many steps were passed: a test that is not
 * about them goes on to the stars and the buttons of the result. `keyboard`: Tab, then Enter.
 */
export async function throughResult(
	page: Page,
	options: { keyboard?: boolean } = {}
): Promise<number> {
	const result = page.locator(RESULT_STEP);
	const goOn = page.locator(STEP_CONTINUE);
	const later = page
		.locator(NAME_STEP)
		.getByRole('button', { name: loadMessages().message('play_reward_name_later'), exact: true });
	let passed = 0;
	await expect(async () => {
		if (await result.isVisible()) return;
		const next = (await goOn.isVisible()) ? goOn : (await later.isVisible()) ? later : null;
		if (next !== null) {
			if (options.keyboard) await pressByTab(page, next);
			else await next.click();
			passed += 1;
		}
		await expect(result).toBeVisible({ timeout: 500 });
	}).toPass({ timeout: RESULT_TIMEOUT });
	return passed;
}

/** The line of a finished world, folded on the map and in the story so far (audit E-19). */
export function worldFold(page: Page, worldId: string): Locator {
	return page.locator(`button[data-world-fold="${worldId}"]`);
}

/**
 * Opens a finished world, folded on arrival, so that its lessons or its moments are shown: a test
 * that looks for one of them opens it first, as a child would.
 */
export async function openWorld(page: Page, worldId: string): Promise<void> {
	const fold = worldFold(page, worldId);
	await expect(fold).toHaveAttribute('aria-expanded', 'false');
	await fold.click();
	await expect(fold).toHaveAttribute('aria-expanded', 'true');
}

/** Opens the world when it is folded: for a test that walks through lessons of several worlds. */
export async function showWorld(page: Page, worldId: string): Promise<void> {
	const fold = worldFold(page, worldId);
	if ((await fold.count()) === 0) return;
	if ((await fold.getAttribute('aria-expanded')) === 'false') await openWorld(page, worldId);
}

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const COLOR_SCHEMES = ['light', 'dark'] as const;

/**
 * axe on the screen as it is, in the light theme then in the dark one: the theme follows the system,
 * so one walk through the screens checks both (audit Q-13). A failure names the theme. The colours
 * of a button glide from one theme to the other: axe reads them once they have arrived.
 * `as shown`: once, in the theme on screen (a theme the page forces, for one).
 */
export async function expectNoAxeViolation(
	page: Page,
	themes: 'light and dark' | 'as shown' = 'light and dark'
): Promise<void> {
	await page.evaluate(() => document.fonts.ready);
	for (const colorScheme of themes === 'as shown' ? [null] : COLOR_SCHEMES) {
		if (colorScheme !== null) await page.emulateMedia({ colorScheme });
		await page.evaluate(() =>
			Promise.all(
				document
					.getAnimations()
					.filter(
						(animation) =>
							animation instanceof CSSTransition ||
							// A screen that fades in (`dd-screen-in`) is judged once it is there.
							(animation instanceof CSSAnimation && animation.animationName === 'dd-screen-in')
					)
					.map((animation) => animation.finished.catch(() => undefined))
			)
		);
		const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
		expect(violations, `${colorScheme ?? 'shown'} theme`).toEqual([]);
	}
}

export async function openPage(page: Page, url: string): Promise<void> {
	await page.goto(url);
	await waitForHydration(page);
}

export async function reloadPage(page: Page): Promise<void> {
	await page.reload();
	await waitForHydration(page);
}

export function readJson<T>(path: string): T {
	return JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')) as T;
}

type MessageParams = Record<string, string | number>;

/** The French messages of the interface, read from the source file the app is built from. */
export function loadMessages() {
	const messages = readJson<Record<string, string>>('messages/fr.json');

	/** Like the app, picks the `_elided` variant before a name such as « Ali » (« Bilan d'Ali »). */
	function message(key: string, params: MessageParams = {}): string {
		const elided = messages[`${key}_elided`];
		const initial = String(params.name ?? '')
			.charAt(0)
			.toLocaleLowerCase('fr');
		const template =
			elided !== undefined && initial !== '' && messages.ui_elision_initials?.includes(initial)
				? elided
				: (messages[key] ?? key);
		return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));
	}

	function plural(key: string, count: number, params: MessageParams = {}): string {
		const form = new Intl.PluralRules('fr').select(count) === 'one' ? 'one' : 'other';
		return message(`${key}_${form}`, { count, ...params });
	}

	/** A regular expression for a message with `{text}` and `{char}`; `text` is captured. */
	function templateRegex(key: string): RegExp {
		const escaped = (messages[key] ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const pattern = escaped.replace('\\{text\\}', '(?<text>.*)').replace('\\{char\\}', '.*');
		return new RegExp(`^${pattern}$`, 's');
	}

	/** Keys `<prefix>1`, `<prefix>2`… in order. */
	function numbered(prefix: string): string[] {
		return Object.keys(messages).filter((key) => new RegExp(`^${prefix}\\d+$`).test(key));
	}

	return { message, plural, templateRegex, numbered };
}

/** A key the keyboard check asks for, as the AZERTY layout of the tests writes it. */
export interface CheckKey {
	/** Physical key of the layout. */
	readonly code: string;
	/** Character an AZERTY keyboard writes on it. */
	readonly letter: string;
	/** What the child reads: the capital of a letter key, the character itself for another key. */
	readonly label: string;
	/** Whether the simulated American keyboard has a key that writes the character. */
	readonly pressable: boolean;
}

const AMERICAN_LETTER = /^[a-z]$/;

/** The keys of the keyboard check (`keyboardCheckCodes`), in the order they are asked for. */
export function keyboardCheckKeys(): CheckKey[] {
	const { keyboardCheckCodes } = readJson<{ keyboardCheckCodes: string[] }>(
		'content/common/play-rules.json'
	);
	const { keys } = readJson<{ keys: Record<string, { base?: string; shift?: string }> }>(
		'layouts/fr-fr-azerty-pc.json'
	);
	return keyboardCheckCodes.map((code) => {
		const letter = keys[code]?.base ?? '';
		const capital = letter.toLocaleUpperCase('fr');
		return {
			code,
			letter,
			label: keys[code]?.shift === capital ? capital : letter,
			pressable: AMERICAN_LETTER.test(letter)
		};
	});
}

/**
 * Answers one step of the keyboard check. The check judges the character written, and Playwright
 * simulates an American keyboard: `same` writes the character the layout expects, whatever key
 * writes it (as text when no American key does); `different` presses the physical key of the
 * layout, which writes another character there.
 */
export async function answerCheckKey(
	page: Page,
	key: CheckKey,
	kind: 'same' | 'different'
): Promise<void> {
	if (kind === 'different') await page.keyboard.press(key.code);
	else if (key.pressable) await page.keyboard.press(key.letter);
	else await page.keyboard.insertText(key.letter);
}

/** Pathnames of every link of the page. */
export function linkedPaths(page: Page): Promise<string[]> {
	return page
		.getByRole('link')
		.evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).pathname));
}

/** Best accuracy of a lesson that is installed as passed: enough to open the next one. */
const PASSED_ACCURACY = 100;

export interface AdvancedProfileInput {
	readonly name: string;
	/** Stars of every lesson the child has already passed, by lesson identifier. */
	readonly passed: Readonly<Record<string, StarCount>>;
}

/** A calibrated profile, built with the real profile functions, that has passed the given lessons. */
export function advancedProfile(input: AdvancedProfileInput): Profile {
	const now = Date.now();
	const progress: ProgressState = {
		lessons: Object.fromEntries(
			Object.entries(input.passed).map(([lessonId, stars]) => [
				lessonId,
				{ bestAccuracy: PASSED_ACCURACY, stars, attempts: 1, lastPlayedAt: now }
			])
		),
		chars: {}
	};
	const created = createProfile({
		id: `e2e-${input.name}`,
		name: input.name,
		now,
		platform: 'pc'
	});
	return withProgress(markCalibrated(created), progress);
}

interface StoreSnapshot {
	readonly name: string;
	readonly keyPath: string | string[] | null;
	readonly records: readonly unknown[];
}

interface DatabaseSnapshot {
	readonly name: string;
	readonly version: number;
	readonly stores: readonly StoreSnapshot[];
}

function settled<T>(request: IDBRequest<T>): Promise<T> {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

/**
 * Lets the real profile store write the profile into a throwaway database, then reads back the
 * name, the version, the stores and the records it produced: the app's database is never described
 * by constants of the tests.
 */
async function snapshotOfRealStore(profile: Profile): Promise<DatabaseSnapshot> {
	const factory = new IDBFactory();
	const scope = globalThis as { indexedDB?: unknown };
	const previous = scope.indexedDB;
	scope.indexedDB = factory;
	try {
		const store = createIndexedDbProfileStore();
		await store.save(profile);
		store.close();
		const [info] = await factory.databases();
		if (info?.name === undefined || info.version === undefined) {
			throw new Error('The profile store did not create a database');
		}
		const database = await settled(factory.open(info.name, info.version));
		const stores: StoreSnapshot[] = [];
		for (const name of Array.from(database.objectStoreNames)) {
			const objectStore = database.transaction(name, 'readonly').objectStore(name);
			stores.push({
				name,
				keyPath: objectStore.keyPath,
				records: await settled(objectStore.getAll())
			});
		}
		database.close();
		return { name: info.name, version: info.version, stores };
	} finally {
		scope.indexedDB = previous;
	}
}

/**
 * `version-1`, `version-2`, `version-4`, `version-14`: the record as that version of the app stored
 * it, before any migration (version 14: the last one of the former order of the lessons);
 * `later-version`: as a more recent app would store it, which this one cannot open; `damaged`: of
 * this version, but its settings lost, which no version can open.
 */
export type StoredFormat =
	| 'current'
	| 'version-1'
	| 'version-2'
	| 'version-4'
	| 'version-14'
	| 'version-24'
	| 'later-version'
	| 'damaged';

const STORED_FORMATS = {
	'version-1': asVersion1,
	'version-2': asVersion2,
	'version-4': asVersion4,
	'version-14': asVersion14,
	'version-24': asVersion24,
	'later-version': (profile: Profile) => ({
		...profile,
		schemaVersion: profile.schemaVersion + 1,
		addedLater: true
	}),
	damaged: (profile: Profile) => ({ ...profile, settings: null })
} as const;

function inFormat(snapshot: DatabaseSnapshot, profile: Profile, format: StoredFormat) {
	if (format === 'current') return snapshot;
	const stored = STORED_FORMATS[format](profile);
	const isThisProfile = (record: unknown) => (record as { id?: unknown }).id === profile.id;
	return {
		...snapshot,
		stores: snapshot.stores.map((store) => ({
			...store,
			records: store.records.map((record) => (isThisProfile(record) ? stored : record))
		}))
	};
}

/**
 * Writes a profile straight into the IndexedDB database of the app, in its real format. The page
 * must already be on the app: reload it afterwards so that the app reads the profile.
 */
export async function installProfile(
	page: Page,
	profile: Profile,
	format: StoredFormat = 'current'
): Promise<void> {
	const snapshot = inFormat(await snapshotOfRealStore(profile), profile, format);
	await page.evaluate(async (database) => {
		const opened = await new Promise<IDBDatabase>((resolve, reject) => {
			const request = indexedDB.open(database.name, database.version);
			request.onupgradeneeded = () => {
				for (const store of database.stores) {
					if (!request.result.objectStoreNames.contains(store.name)) {
						request.result.createObjectStore(store.name, { keyPath: store.keyPath });
					}
				}
			};
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});
		await new Promise<void>((resolve, reject) => {
			const names = database.stores.map((store) => store.name);
			const transaction = opened.transaction(names, 'readwrite');
			for (const store of database.stores) {
				for (const record of store.records) transaction.objectStore(store.name).put(record);
			}
			transaction.oncomplete = () => resolve();
			transaction.onerror = () => reject(transaction.error);
		});
		opened.close();
	}, snapshot);
}

/** A file of the site without any script: the storage of the app is at hand, the app is not loaded. */
const QUIET_PAGE = `/${markFileName(siteMark(fileURLToPath(new URL('..', import.meta.url))))}`;

/**
 * Opens `url` on a device that holds these profiles. They are written before the app is loaded, which
 * is so loaded once: most tests start here, and opening the game is what takes them longest.
 */
export async function openWithProfiles(
	page: Page,
	url: string,
	profiles: readonly Profile[],
	format: StoredFormat = 'current'
): Promise<void> {
	await page.goto(QUIET_PAGE);
	for (const profile of profiles) await installProfile(page, profile, format);
	await openPage(page, url);
}

/** The record the app holds for this profile, as it is stored; `undefined` when there is none. */
export async function storedRecord(
	page: Page,
	profile: Profile
): Promise<Record<string, unknown> | undefined> {
	const snapshot = await snapshotOfRealStore(profile);
	const holder = snapshot.stores.find((store) => store.records.length > 0);
	if (!holder) throw new Error('The profile store did not write the profile anywhere');
	return page.evaluate(
		async ({ databaseName, storeName, id }) => {
			const opened = await new Promise<IDBDatabase>((resolve, reject) => {
				const request = indexedDB.open(databaseName);
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => reject(request.error);
			});
			try {
				return await new Promise<Record<string, unknown> | undefined>((resolve, reject) => {
					const request = opened.transaction(storeName, 'readonly').objectStore(storeName).get(id);
					request.onsuccess = () => resolve(request.result as Record<string, unknown> | undefined);
					request.onerror = () => reject(request.error);
				});
			} finally {
				opened.close();
			}
		},
		{ databaseName: snapshot.name, storeName: holder.name, id: profile.id }
	);
}

/** With a clock installed: time goes by with a child who is there, or the game pauses by itself. */
export async function stayAtTheKeyboard(page: Page, minutes: number) {
	const SIGN_EVERY_S = 50;
	for (let passed = 0; passed < minutes * 60; passed += SIGN_EVERY_S) {
		await page.clock.fastForward(SIGN_EVERY_S * 1000);
		await page.keyboard.press('Shift');
	}
}

/** Makes the exercises drawn from now on the same at every run (L-204). */
export async function seedExercises(page: Page, seed: number) {
	await page.evaluate(
		([source, value]) => {
			Math.random = new Function(`return (${source})`)()(value);
		},
		[seededRng.toString(), seed] as const
	);
}
