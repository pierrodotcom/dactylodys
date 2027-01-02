import { expect as baseExpect, test, type Locator, type Page } from '@playwright/test';
import { PROFILE_CHANNEL_NAME } from '../src/lib/state/profile-notices';
import type { Profile } from '../src/lib/state/types';
import { CHROMIUM_ONLY } from './engines';
import {
	advancedProfile,
	installProfile,
	loadMessages,
	openPage,
	passReward,
	readJson,
	reloadPage,
	setRewards,
	storedRecord,
	throughResult,
	throughStory
} from './support';

/*
 * What happens between the screens, where a play could be lost (audit of December 2026): a game slow
 * to load, a page closed on the last reward, a device that refuses a write or cuts its storage.
 */

/** A slow machine takes its time between two screens. */
const expect = baseExpect.configure({ timeout: 15_000 });

const { message, templateRegex } = loadMessages();
const GROUP_LABEL = templateRegex('ui_target_text_label');
const GROUP_DONE = templateRegex('ui_target_text_done');

interface Lesson {
	id: string;
	title: string;
}
const LESSONS = readJson<{ worlds: { lessons: Lesson[] }[] }>(
	'content/fr/progression/azerty-decouverte.json'
).worlds.flatMap((world) => world.lessons);
const [FIRST, , , , FIFTH, SIXTH] = LESSONS as [Lesson, Lesson, Lesson, Lesson, Lesson, Lesson];

function button(page: Page, name: string): Locator {
	return page.getByRole('button', { name, exact: true });
}

function heading(page: Page, name: string): Locator {
	return page.getByRole('heading', { level: 1, name });
}

/** A child who has passed the first four lessons. */
async function reachMap(page: Page): Promise<Profile> {
	const child = advancedProfile({
		name: 'Lou',
		passed: Object.fromEntries(LESSONS.slice(0, 4).map((lesson) => [lesson.id, 3]))
	});
	await openPage(page, '/jouer');
	await installProfile(page, child);
	await reloadPage(page);
	await button(page, child.name).click();
	await expect(heading(page, message('play_map_title'))).toBeVisible();
	return child;
}

function lessonButton(page: Page, lesson: Lesson): Locator {
	return page.getByRole('button', { name: lesson.title });
}

async function openIntro(page: Page, lesson: Lesson) {
	await lessonButton(page, lesson).click();
	await throughStory(page, heading(page, lesson.title));
}

function groupLabel(page: Page): Locator {
	return page.locator('.target-text > .dd-visually-hidden').first();
}

function proposedGame(page: Page): Locator {
	return page.locator('button[data-proposed]');
}

/** The game of the first world whose progress says how many groups are done, of how many. */
const GATE_NUMBERS = readJson<{ numbers: { value: number; words: string }[] }>(
	'content/fr/adult/gate-numbers.json'
).numbers;
const DRAWING = 'drawing';
const DRAWN = /^(\d+) \D+ (\d+)$/;
/** More groups than any exercise has. */
const MOST_GROUPS = 40;

async function startLesson(page: Page, lesson: Lesson) {
	await openIntro(page, lesson);
	await page.locator(`button[data-game="${DRAWING}"]`).click();
	await expect(groupLabel(page)).toHaveText(GROUP_LABEL);
}

async function typeGroup(page: Page) {
	await expect(groupLabel(page)).toHaveText(GROUP_LABEL);
	const text = (await groupLabel(page).textContent()) ?? '';
	await page.keyboard.type(GROUP_LABEL.exec(text)?.groups?.['text'] ?? '');
	await expect(groupLabel(page)).toHaveText(GROUP_DONE);
}

/** Every group is typed. */
async function isLastReward(page: Page): Promise<boolean> {
	const progress = await page.getByRole('img', { name: DRAWN }).getAttribute('aria-label');
	const [, done, total] = DRAWN.exec(progress ?? '') ?? [];
	expect(total).toBeDefined();
	return done === total;
}

/** With held rewards: types every group; the last reward is on screen, the game is not over. */
async function typeToLastReward(page: Page) {
	for (let group = 0; group < MOST_GROUPS; group++) {
		await typeGroup(page);
		if (await isLastReward(page)) return;
		await passReward(page);
	}
	throw new Error('The game never ended');
}

/** The lessons of the plays the device holds. */
async function keptPlays(page: Page, child: Profile): Promise<string[]> {
	const sessions = (await storedRecord(page, child))?.['sessions'] as { lessonId: string }[];
	return sessions.map((session) => session.lessonId);
}

const LOADED_FILES = '**/_app/immutable/**';

/**
 * Every file asked for from now on waits for the result to be called, which also waits until the
 * page has run the scripts among them, and shown what follows.
 */
async function holdFiles(page: Page): Promise<() => Promise<void>> {
	const scripts: string[] = [];
	let release = () => {};
	const released = new Promise<void>((resolve) => (release = resolve));
	await page.route(LOADED_FILES, async (route) => {
		const url = route.request().url();
		if (url.endsWith('.js')) scripts.push(url);
		await released;
		await route.continue();
	});
	return async () => {
		release();
		await page.evaluate(async (urls) => {
			await Promise.all(urls.map((url) => import(url)));
			await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
		}, scripts);
	};
}

test.describe('a game slow to load', CHROMIUM_ONLY, () => {
	test('tells the child to wait, and starts nothing once the child went to another lesson', async ({
		page
	}) => {
		await setRewards(page, 'instant');
		await reachMap(page);
		await openIntro(page, FIRST);
		const release = await holdFiles(page);

		await proposedGame(page).click();
		await expect(page.locator('[data-game-loading]')).toHaveText(message('play_loading'));
		await expect(proposedGame(page)).toHaveAttribute('aria-disabled', 'true');
		await expect(proposedGame(page)).toBeFocused();

		await button(page, message('play_intro_back')).click();
		await openIntro(page, FIFTH);
		await expect(page.locator('[data-game-loading]')).toHaveText('');
		await expect(proposedGame(page)).not.toHaveAttribute('aria-disabled');
		await release();
		// The files are there: the same game, asked for from this lesson, starts at once.
		await expect(heading(page, FIFTH.title)).toBeVisible();
		await expect(groupLabel(page)).toHaveCount(0);
		await proposedGame(page).click();
		await expect(groupLabel(page)).toHaveText(GROUP_LABEL);
	});
});

test.describe('a play typed to its end', () => {
	test.beforeEach(async ({ page }) => {
		await setRewards(page, 'hold');
	});

	test('is kept as soon as its last group is typed, once, and the game shows its reward unchanged', async ({
		page
	}) => {
		const child = await reachMap(page);
		await startLesson(page, FIFTH);
		const scene = page.locator('[data-decor]');
		const decor = (await scene.getAttribute('data-decor')) ?? '';

		await typeToLastReward(page);

		await expect.poll(() => keptPlays(page, child)).toEqual([FIFTH.id]);
		await expect(scene).toHaveAttribute('data-decor', decor);
		await expect(groupLabel(page)).toHaveText(GROUP_DONE);

		await passReward(page);
		// The end of the game, its own picture, saves nothing again (audit V-06).
		await button(page, message('game_shared_finale_continue')).click();
		await throughResult(page);
		await expect(page.getByText(message('play_result_save_error'))).toHaveCount(0);
		expect(await keptPlays(page, child)).toEqual([FIFTH.id]);
	});

	test('is kept when the page closes on its last reward', async ({ page }) => {
		const child = await reachMap(page);
		await startLesson(page, FIFTH);
		await typeToLastReward(page);
		await expect.poll(() => keptPlays(page, child)).toEqual([FIFTH.id]);

		await reloadPage(page);

		await expect(lessonButton(page, FIFTH)).toContainText(message('play_lesson_done'));
	});

	test('is kept when the child quits during its last reward, and the pause says so', async ({
		page
	}) => {
		// A whole lesson, each reward passed by hand: half a minute on WebKit alone on the machine.
		test.slow();
		const child = await reachMap(page);
		await startLesson(page, FIFTH);
		await typeToLastReward(page);

		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog')).toContainText(message('game_shared_quit_note_done'));
		await button(page, message('game_shared_quit')).click();

		await expect(heading(page, message('play_map_title'))).toBeVisible();
		await expect(lessonButton(page, FIFTH)).toContainText(message('play_lesson_done'));
		expect(await keptPlays(page, child)).toEqual([FIFTH.id]);
	});
});

/**
 * With instant rewards: types every group, until the stars of the result; `typed`: how many
 * characters of the group on screen are typed already.
 */
async function typeToResult(page: Page, typed = 0) {
	const finale = button(page, message('game_shared_finale_continue'));
	const over = page.locator('[data-result-step]').or(finale);
	for (let index = 0; index < MOST_GROUPS; index++) {
		await expect(over.or(groupLabel(page).filter({ hasText: GROUP_LABEL })).first()).toBeVisible();
		if (await over.isVisible()) break;
		const text = (await groupLabel(page).textContent()) ?? '';
		const group = GROUP_LABEL.exec(text)?.groups?.['text'] ?? '';
		await page.keyboard.type(group.slice(index === 0 ? typed : 0));
	}
	if (await finale.isVisible()) await finale.click();
	await throughResult(page);
}

async function resultToMap(page: Page) {
	await button(page, message('play_result_map')).click();
	await throughStory(page, heading(page, message('play_map_title')));
}

test.describe('a device that does not keep a play at once', () => {
	test.beforeEach(async ({ page }) => {
		// Two lessons played whole.
		test.slow();
		await setRewards(page, 'instant');
	});

	test('takes it at the next write, once it accepts to write again', async ({ page }) => {
		await page.addInitScript(() => {
			const device = window as unknown as { full: boolean };
			device.full = false;
			const put = IDBObjectStore.prototype.put;
			IDBObjectStore.prototype.put = function (...record: Parameters<typeof put>) {
				if (device.full) throw new DOMException('full', 'QuotaExceededError');
				return put.apply(this, record);
			};
		});
		const child = await reachMap(page);
		await startLesson(page, FIFTH);
		await page.evaluate(() => ((window as unknown as { full: boolean }).full = true));
		await typeToResult(page);
		await expect(page.getByText(message('play_result_save_error'))).toBeVisible();
		expect(await keptPlays(page, child)).toEqual([]);

		await page.evaluate(() => ((window as unknown as { full: boolean }).full = false));
		await resultToMap(page);
		await startLesson(page, SIXTH);

		await expect.poll(() => keptPlays(page, child)).toEqual([FIFTH.id]);
		await page.keyboard.press('Escape');
		await button(page, message('game_shared_quit')).click();
		await expect(lessonButton(page, FIFTH)).toContainText(message('play_lesson_done'));
	});

	test('keeps it all the same when the browser cut the connection to the storage', async ({
		page
	}) => {
		await page.addInitScript(() => {
			const opened: IDBDatabase[] = [];
			(window as unknown as { cut: () => void }).cut = () =>
				opened.splice(0).forEach((database) => {
					database.close();
					database.dispatchEvent(new Event('close'));
				});
			const open = IDBFactory.prototype.open;
			IDBFactory.prototype.open = function (...given: Parameters<typeof open>) {
				const request = open.apply(this, given);
				request.addEventListener('success', () => opened.push(request.result));
				return request;
			};
		});
		const child = await reachMap(page);
		await startLesson(page, FIFTH);
		await page.evaluate(() => (window as unknown as { cut: () => void }).cut());

		await typeToResult(page);

		await expect(page.getByText(message('play_result_save_error'))).toHaveCount(0);
		await expect.poll(() => keptPlays(page, child)).toEqual([FIFTH.id]);
	});
});

test('a child who goes away finds the game paused, and the time away is not counted', async ({
	page
}) => {
	test.slow();
	const AWAY_MS = 180_000;
	await page.clock.install();
	await setRewards(page, 'instant');
	const child = await reachMap(page);
	await startLesson(page, FIFTH);
	const text = (await groupLabel(page).textContent()) ?? '';
	await page.keyboard.type((GROUP_LABEL.exec(text)?.groups?.['text'] ?? '').charAt(0));

	await page.clock.fastForward(AWAY_MS);

	await expect(page.getByRole('dialog')).toContainText(message('game_shared_pause_title'));
	await expect(button(page, message('game_shared_resume'))).toBeFocused();
	await page.keyboard.press('Enter');
	await typeToResult(page, 1);
	await expect.poll(() => keptPlays(page, child)).toEqual([FIFTH.id]);
	const [session] = (await storedRecord(page, child))?.['sessions'] as { durationMs: number }[];
	expect(session?.durationMs).toBeLessThan(AWAY_MS / 2);
});

test('the game turns calm when the system asks for less motion during the visit', async ({
	page
}) => {
	await setRewards(page, 'instant');
	await reachMap(page);
	await startLesson(page, FIFTH);
	const game = page.locator('.game[data-arrangement]');
	await expect(game).not.toHaveAttribute('data-reduced-motion');
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await expect(game).toHaveAttribute('data-reduced-motion', 'true');
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await expect(game).not.toHaveAttribute('data-reduced-motion');
});

test(
	'each screen has its title, said with the button it opens on',
	CHROMIUM_ONLY,
	async ({ page }) => {
		const titleOf = (screen: string) =>
			message('play_screen_page_title', { screen, appName: message('app_name') });
		await setRewards(page, 'instant');
		await reachMap(page);
		await expect(page).toHaveTitle(titleOf(message('play_map_title')));
		await expect(lessonButton(page, FIFTH)).toBeFocused();
		await expect(lessonButton(page, FIFTH)).toHaveAccessibleDescription(message('play_map_title'));

		await openIntro(page, FIFTH);
		await expect(page).toHaveTitle(titleOf(FIFTH.title));
		await expect(proposedGame(page)).toBeFocused();
		await expect(proposedGame(page)).toHaveAccessibleDescription(FIFTH.title);

		await page.locator(`button[data-game="${DRAWING}"]`).click();
		await expect(page).toHaveTitle(titleOf(message('game_drawing_title')));
	}
);

/** The database opens only once the page calls `wakeStorage`: never, unless a test does. */
async function silenceStorage(page: Page) {
	await page.addInitScript(() => {
		const open = IDBFactory.prototype.open;
		const late: (() => void)[] = [];
		IDBFactory.prototype.open = function (...args) {
			const given = new EventTarget() as unknown as Record<string, unknown>;
			late.push(() => {
				const real = open.apply(this, args);
				real.onsuccess = () => {
					given['result'] = real.result;
					(given['onsuccess'] as (() => void) | null)?.();
				};
			});
			return given as unknown as IDBOpenDBRequest;
		};
		Object.assign(window, {
			wakeStorage: () => {
				IDBFactory.prototype.open = open;
				for (const answer of late) answer();
			}
		});
	});
}

/** The adult answers the number asked in words. */
async function passGate(page: Page) {
	const words = (await page.locator('[data-gate-words]').textContent())?.trim();
	const number = GATE_NUMBERS.find((entry) => entry.words === words);
	if (!number) throw new Error(`unknown gate number: ${words}`);
	await page.locator('[data-gate-answer]').fill(String(number.value));
	await page.keyboard.press('Enter');
}

const wakeStorage = (page: Page) =>
	page.evaluate(() => (window as unknown as { wakeStorage: () => void }).wakeStorage());

test('a storage that never answers does not keep the child waiting', async ({ page }) => {
	await page.clock.install();
	await silenceStorage(page);
	await openPage(page, '/jouer');
	await expect(page.getByText(message('play_loading'))).toBeVisible();
	await page.clock.fastForward(10_000);
	await expect(heading(page, message('play_players_title'))).toBeVisible();
	await expect(page.getByText(message('play_storage_memory_note'))).toBeVisible();
});

for (const { place, title, note } of [
	{ place: '/jouer', title: 'play_players_title', note: 'play_storage_memory_note' },
	{ place: '/adulte', title: 'adult_title', note: 'adult_memory_only' }
]) {
	test(`a storage that answers too late keeps what it held, on ${place}`, async ({ page }) => {
		const child = advancedProfile({ name: 'Iris', passed: { [FIRST.id]: 2 } });
		await openPage(page, place);
		await installProfile(page, child);
		const before = await storedRecord(page, child);
		await page.clock.install();
		await silenceStorage(page);
		await openPage(page, place);
		if (place === '/adulte') await passGate(page);
		await page.clock.fastForward(10_000);
		await expect(heading(page, message(title))).toBeVisible();
		await expect(page.getByText(message(note))).toBeVisible();

		await wakeStorage(page);
		// Another tab says the profiles changed: this visit, in memory, does not show them.
		await page.evaluate((name) => {
			new BroadcastChannel(name).postMessage('profiles-changed');
		}, PROFILE_CHANNEL_NAME);
		expect(await storedRecord(page, child)).toEqual(before);
		await expect(page.getByText(message(note))).toBeVisible();
		await expect(page.getByRole('button', { name: child.name })).toHaveCount(0);
	});
}
