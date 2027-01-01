import { expect as baseExpect, test, type Locator, type Page } from '@playwright/test';
import { toGraphemes } from '../src/lib/engine/graphemes';
import type { ProgressState } from '../src/lib/engine/progression/types';
import { GAMES } from '../src/lib/games/registry';
import { updateSettings, withProgress } from '../src/lib/state/profile';
import type { Profile } from '../src/lib/state/types';
import { CHROMIUM_ONLY } from './engines';
import {
	advancedProfile,
	expectNoAxeViolation,
	installProfile,
	loadMessages,
	openPage,
	readJson,
	reloadPage,
	seedExercises,
	setRewards,
	storedRecord,
	throughStory
} from './support';

/**
 * « Le mot qui se cache »: in a lesson played again, a short word the child knows hides once its first
 * letter is typed. A mistake or a hesitation shows the letter expected, « Revoir le mot » the word;
 * none of them lowers the result of the lesson.
 */

const expect = baseExpect.configure({ timeout: 15_000 });

const { message, templateRegex } = loadMessages();
const GROUP_LABEL = templateRegex('ui_target_text_label');

interface Lesson {
	id: string;
	title: string;
}
const { worlds } = readJson<{ worlds: { lessons: Lesson[] }[] }>(
	'content/fr/progression/azerty-decouverte.json'
);
const LESSON = worlds[3]?.lessons[0] as Lesson;
const PASSED = [...worlds.slice(0, 3).flatMap((world) => world.lessons), LESSON];
const LETTERS = [..."abcdefghijklmnopqrstuvwxyzéèàùç ,.;'ACDEFIJKLMNOPQRSTU"];
const NAME = 'Sacha';
/** Time of a slow child on each key: the letter shows after twice as long, more than any test lasts. */
const SLOW_KEY_MS = 30_000;
/** Exercises of the lesson with at least one word that hides. */
const SEED = 3;
/** A character no word of the lessons asks: a mistake. */
const WRONG = '=';

/** `latencyMs` `null`: not measured, the game waits its shortest time before it helps. */
function child(latencyMs: number | null = SLOW_KEY_MS): Profile {
	const profile = advancedProfile({
		name: NAME,
		passed: Object.fromEntries(PASSED.map((lesson) => [lesson.id, 3 as const]))
	});
	const sample = { attempts: 30, errors: 0, latencyMs };
	const progress: ProgressState = {
		lessons: profile.progress.lessons,
		chars: Object.fromEntries(
			LETTERS.map((char) => [char, { attempts: 30, errors: 0, recent: [sample] }])
		)
	};
	return withProgress(profile, progress);
}

function button(page: Page, name: string) {
	return page.getByRole('button', { name, exact: true });
}

function heading(page: Page, name: string) {
	return page.getByRole('heading', { level: 1, name });
}

const groupLabel = (page: Page) => page.locator('.target-text > .dd-visually-hidden').first();
const cells = (page: Page): Locator => page.locator('.target-text .cell');
const hiddenCells = (page: Page): Locator => page.locator('.target-text .cell[data-hidden]');
const seeAgain = (page: Page) => button(page, message('game_shared_hidden_word_again'));
const hideNote = (page: Page) => page.locator('[data-hiding]');
const announcement = (page: Page) => page.locator('[data-game-announcement]');

async function currentGroup(page: Page): Promise<string> {
	const label = groupLabel(page);
	await expect(label).toHaveText(GROUP_LABEL);
	return GROUP_LABEL.exec((await label.textContent()) ?? '')?.groups?.['text'] ?? '';
}

async function openMap(page: Page, profile: Profile) {
	await setRewards(page, 'instant');
	await openPage(page, '/jouer');
	await installProfile(page, profile);
	await reloadPage(page);
	const map = heading(page, message('play_map_title'));
	const player = button(page, NAME);
	await expect(map.or(player)).toBeVisible();
	if (await player.isVisible()) await player.click();
	await expect(map).toBeVisible();
	await seedExercises(page, SEED);
}

async function startLesson(page: Page) {
	await page.getByRole('button', { name: LESSON.title }).click();
	await throughStory(page, heading(page, LESSON.title));
	await page.locator('button[data-proposed]').click();
	await expect(page.locator('#game-input')).toBeFocused();
}

/** Types the groups to copy, up to the first word that will hide, and gives its characters. */
async function reachHiddenWord(page: Page): Promise<string[]> {
	for (let group = 0; group < 12; group++) {
		const text = await currentGroup(page);
		if ((await hideNote(page).count()) > 0) return toGraphemes(text);
		await page.keyboard.type(text);
		await expect(page.locator('.target-text [data-state="done"]')).toHaveCount(0);
	}
	throw new Error('No word hides in this exercise');
}

/** Types every group left, without a mistake, up to the result; `check` looks at each of them. */
async function typeToTheEnd(page: Page, check: () => Promise<void> = async () => {}) {
	const result = page.locator('[data-result-step]').first();
	// The game ends on its own picture first (audit V-06).
	const finale = page.getByRole('button', { name: message('game_shared_finale_continue') });
	await expect(async () => {
		if (await finale.isVisible()) await finale.click();
		const text = GROUP_LABEL.exec((await groupLabel(page).allTextContents())[0] ?? '');
		if (text?.groups?.['text']) {
			await check();
			await page.keyboard.type(text.groups['text']);
		}
		await expect(result).toBeVisible({ timeout: 300 });
	}).toPass({ timeout: 40_000 });
}

/** Where each letter of the word stands. */
const places = (page: Page) =>
	cells(page).evaluateAll((list) =>
		list.map((cell) => {
			const { left, top, width } = cell.getBoundingClientRect();
			return [left, top, width].map(Math.round);
		})
	);

test.describe('The word that hides', () => {
	test('hides once its first letter is typed, and shows again at the keyboard, at no cost', async ({
		page
	}) => {
		const profile = child();
		await openMap(page, profile);
		await startLesson(page);
		const word = await reachHiddenWord(page);
		await expect(hideNote(page)).toHaveText(message('game_shared_hidden_word'));
		await expect(announcement(page)).toContainText(message('game_shared_hidden_word'));
		await expect(hiddenCells(page)).toHaveCount(0);
		await expect(seeAgain(page)).toHaveCount(0);
		const before = await places(page);

		await page.keyboard.type(word[0] ?? '');
		await expect(hiddenCells(page)).toHaveCount(word.length - 1);
		await expect(groupLabel(page)).toHaveText(
			message('ui_target_text_hidden', { text: word[0] ?? '' })
		);
		// Neither the keyboard drawn nor the finger hint tells the letter that is hidden.
		await expect(page.locator('.keyboard .key[data-target="true"]')).toHaveCount(0);
		await expect(page.locator('.text-zone .finger-hint')).toHaveCount(0);
		expect(await places(page)).toEqual(before);

		await page.keyboard.type(WRONG);
		await expect(hiddenCells(page)).toHaveCount(word.length - 2);
		await expect(announcement(page)).toHaveText(
			message('game_shared_announce_error', { char: word[1] ?? '' })
		);
		await page.keyboard.type(word[1] ?? '');
		await expect(hiddenCells(page)).toHaveCount(word.length - 2);

		await page.keyboard.press('Tab');
		await expect(seeAgain(page)).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(hiddenCells(page)).toHaveCount(0);
		await expect(page.locator('#game-input')).toBeFocused();
		await expect(announcement(page)).toHaveText(
			message('game_shared_announce_group', { text: word.join('') })
		);
		expect(await places(page)).toEqual(before);

		// The word, then the rest of the exercise, are typed without another mistake.
		await page.keyboard.type(word.slice(2).join(''));
		await typeToTheEnd(page);
		await expect
			.poll(async () => (await storedRecord(page, profile))?.['sessions'])
			.toMatchObject([{ accuracy: 100, errorCount: 0 }]);
	});

	test('shows the word again with the mouse, and after a pause', async ({ page }) => {
		await openMap(page, child());
		await startLesson(page);
		const word = await reachHiddenWord(page);
		await page.keyboard.type(word[0] ?? '');
		await seeAgain(page).click();
		await expect(hiddenCells(page)).toHaveCount(0);
		await page.keyboard.type(word[1] ?? '');
		await expect(hiddenCells(page)).toHaveCount(word.length - 2);

		await page.keyboard.press('Escape');
		await button(page, message('game_shared_resume')).click();
		await expect(hiddenCells(page)).toHaveCount(0);
		await expect(page.locator('#game-input')).toBeFocused();
	});

	test('shows the letter expected to a child who hesitates', CHROMIUM_ONLY, async ({ page }) => {
		await openMap(page, child(null));
		await startLesson(page);
		const word = await reachHiddenWord(page);
		await page.keyboard.type(word[0] ?? '');
		await expect(groupLabel(page)).toHaveText(
			message('ui_target_text_hidden_letter', { text: word[0] ?? '', char: word[1] ?? '' })
		);
		await expect(hiddenCells(page)).toHaveCount(word.length - 2);
		await expect(page.locator('.keyboard .key[data-target="true"]')).toHaveCount(1);
		await expect(announcement(page)).toHaveText(
			message('game_shared_announce_next', { char: word[1] ?? '' })
		);
	});

	test(
		'is turned off by the child, at once in the game that is paused',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const profile = child();
			await openMap(page, profile);
			await startLesson(page);
			const word = await reachHiddenWord(page);
			await page.keyboard.type(word[0] ?? '');
			await expect(hiddenCells(page)).toHaveCount(word.length - 1);
			await page.keyboard.press('Escape');
			await button(page, message('play_settings_open')).click();
			const choice = page.getByRole('group', { name: message('settings_hidden_words_label') });
			await choice.getByRole('radio', { name: message('settings_off') }).check();
			await expect
				.poll(async () => (await storedRecord(page, profile))?.['settings'])
				.toMatchObject({ hiddenWords: false });
			await page.keyboard.press('Escape');
			await button(page, message('game_shared_resume')).click();
			await page.keyboard.type(word[1] ?? '');
			await expect(page.locator('.target-text [data-state="done"]')).toHaveCount(2);
			await expect(hiddenCells(page)).toHaveCount(0);
		}
	);

	test('hides nothing once turned off', CHROMIUM_ONLY, async ({ page }) => {
		await openMap(page, updateSettings(child(), { hiddenWords: false }));
		await startLesson(page);
		await typeToTheEnd(page, () => expect(page.locator('.hide-note')).toHaveCount(0));
	});

	test('has no axe violation, the word hidden', async ({ page }) => {
		await openMap(page, child());
		await startLesson(page);
		const word = await reachHiddenWord(page);
		await expectNoAxeViolation(page);
		await page.keyboard.type(word[0] ?? '');
		await expect(seeAgain(page)).toBeVisible();
		await expectNoAxeViolation(page);
	});
});

test.describe('The word that hides, in every game', CHROMIUM_ONLY, () => {
	for (const { id } of GAMES) {
		for (const calm of [false, true]) {
			test(`${id}${calm ? ', calm motion' : ''}`, async ({ page }) => {
				await setRewards(page, 'instant');
				await openPage(page, '/dev/jeux');
				await page.getByRole('radio', { name: message(`game_${id}_title`) }).check();
				await page.getByRole('checkbox', { name: message('dev_games_hidden_label') }).check();
				if (calm) {
					await page.getByRole('checkbox', { name: message('dev_games_reduced_label') }).check();
				}
				await button(page, message('dev_games_play')).click();
				const groups = readJson<{ groups: string[] }>(
					'content/common/dev/games-sample.json'
				).groups;
				for (const group of groups) {
					expect(await currentGroup(page)).toBe(group);
					const [first = '', ...rest] = toGraphemes(group);
					const before = await places(page);
					await page.keyboard.type(first);
					await expect(hiddenCells(page)).toHaveCount(rest.length);
					expect(await places(page)).toEqual(before);
					await page.keyboard.type(rest.join(''));
					await expect(hiddenCells(page)).toHaveCount(0);
				}
			});
		}
	}
});
