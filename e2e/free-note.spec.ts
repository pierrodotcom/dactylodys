import { expect as baseExpect, test, type Page } from '@playwright/test';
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
	throughResult,
	throughStory
} from './support';

/** « Le petit mot libre »: offered, never asked for; nothing of it is judged, measured nor kept. */

const expect = baseExpect.configure({ timeout: 15_000 });

const { worlds } = readJson<{ worlds: { lessons: { id: string; title: string }[] }[] }>(
	'content/fr/progression/azerty-decouverte.json'
);
const { starters } = readJson<{ starters: { start: string; ideas: string[] }[] }>(
	'content/fr/free-notes/base.json'
);
const NAME = 'Sacha';
/** With a mistake, and across two lines: nothing says so. */
const NOTE = 'un draggon qui fé la siestte\nxyzzy';
const WORD = 'xyzzy';

/** The fourth lesson of the third world offers the note, the third one does not. */
const OFFERING = worlds[2]?.lessons[3] as { id: string; title: string };

const { message, templateRegex } = loadMessages();
const GROUP_LABEL = templateRegex('ui_target_text_label');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });
const field = (page: Page) => page.getByRole('textbox');
const startText = (start: string) => message('play_note_start', { start });
const ideas = (page: Page) => page.locator('[data-note-ideas] li');

function playerAfter(worldCount: number): Profile {
	const passed = worlds.slice(0, worldCount).flatMap((world) => world.lessons);
	return advancedProfile({
		name: NAME,
		passed: Object.fromEntries(passed.map(({ id }) => [id, 3 as const]))
	});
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
}

async function openNote(page: Page) {
	await button(page, message('play_note_open')).click();
	await expect(field(page)).toBeFocused();
}

/** Everything the device holds for the site, as text. */
const everythingStored = (page: Page) =>
	page.evaluate(async () => {
		const held: unknown[] = [{ ...localStorage }, { ...sessionStorage }];
		for (const { name } of await indexedDB.databases()) {
			const database = await new Promise<IDBDatabase>((resolve, reject) => {
				const request = indexedDB.open(name ?? '');
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => reject(request.error);
			});
			for (const store of database.objectStoreNames) {
				held.push(
					await new Promise((resolve, reject) => {
						const request = database.transaction(store).objectStore(store).getAll();
						request.onsuccess = () => resolve(request.result);
						request.onerror = () => reject(request.error);
					})
				);
			}
			database.close();
		}
		return JSON.stringify(held);
	});

test.describe('The free note', () => {
	test('the map offers it from the third world on, not before', CHROMIUM_ONLY, async ({ page }) => {
		await openMap(page, playerAfter(1));
		await expect(button(page, message('play_note_open'))).toHaveCount(0);
		await openMap(page, playerAfter(2));
		await expect(button(page, message('play_note_open'))).toBeVisible();
	});

	test('is written with the keyboard alone, thanked, and leaves nothing behind', async ({
		page
	}) => {
		const profile = playerAfter(2);
		await openMap(page, profile);
		const before = await storedRecord(page, profile);
		await openNote(page);
		await expect(page.getByText(message('play_note_notice'))).toBeVisible();
		await expect(field(page)).toHaveAttribute('spellcheck', 'false');
		await page.keyboard.type(NOTE);
		// Escape does not throw away what is being written.
		await page.keyboard.press('Escape');
		await expect(field(page)).toHaveValue(NOTE);

		await page.keyboard.press('Tab');
		await expect(button(page, message('play_note_ideas'))).toBeFocused();
		await page.keyboard.press('Tab');
		await page.keyboard.press('Tab');
		await expect(button(page, message('play_note_finish'))).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(heading(page, message('play_note_thanks'))).toBeVisible();
		await expect(page.locator('[data-note-sheet]')).toContainText(WORD);
		expect(await everythingStored(page)).not.toContain(WORD);

		await page.keyboard.press('Escape');
		await expect(heading(page, message('play_map_title'))).toBeVisible();
		await expect(page.getByText(WORD)).toHaveCount(0);
		expect(await storedRecord(page, profile)).toEqual(before);
		await openNote(page);
		await expect(field(page)).toHaveValue('');
	});

	test(
		'gives three ideas on demand, and another beginning each time',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await openMap(page, playerAfter(2));
			await openNote(page);
			const start = page.locator('label[for="free-note"]');
			const shown = ((await start.textContent()) ?? '').trim();
			const rank = starters.findIndex((entry) => startText(entry.start) === shown);
			await expect(ideas(page).first()).toBeHidden();
			await button(page, message('play_note_ideas')).click();
			await expect(ideas(page)).toHaveText(starters[rank]?.ideas ?? []);
			await expect(ideas(page).first()).toBeVisible();
			await button(page, message('play_note_other')).click();
			await expect(start).toHaveText(
				startText(starters[(rank + 1) % starters.length]?.start ?? '')
			);
			await expect(ideas(page).first()).toBeHidden();
			await expect(field(page)).toBeFocused();
			// Nothing written: « C'est fini » goes back to the map, without a word.
			await button(page, message('play_note_finish')).click();
			await expect(heading(page, message('play_map_title'))).toBeVisible();
		}
	);

	test('the result of a lesson that offers it leads there', CHROMIUM_ONLY, async ({ page }) => {
		const passed = worlds.slice(0, 3).flatMap((world) => world.lessons);
		await openMap(
			page,
			advancedProfile({
				name: NAME,
				passed: Object.fromEntries(passed.map(({ id }) => [id, 3 as const]))
			})
		);
		await seedExercises(page, 3);
		await page.locator('button[data-world-fold="fr.world.espace"]').click();
		await page.getByRole('button', { name: OFFERING.title }).click();
		await throughStory(page, heading(page, OFFERING.title));
		await page.getByRole('button', { name: message('game_rocket_play') }).click();
		await expect(page.locator('#game-input')).toBeFocused();
		const label = page.locator('.target-text > .dd-visually-hidden').first();
		const finale = button(page, message('game_shared_finale_continue'));
		const ended = page.locator('[data-result-step]').first();
		await expect(async () => {
			if (await finale.isVisible()) await finale.click();
			const text = (await label.allTextContents())[0] ?? '';
			const typed = GROUP_LABEL.exec(text)?.groups?.['text'];
			if (typed) await page.keyboard.type(typed);
			await expect(ended).toBeVisible({ timeout: 300 });
		}).toPass({ timeout: 45_000 });
		await throughResult(page);
		await openNote(page);
		await expect(heading(page, message('play_note_title'))).toBeVisible();
	});

	test('fits the screen, without any axe violation', CHROMIUM_ONLY, async ({ page }) => {
		await openMap(page, playerAfter(2));
		for (const size of [
			{ width: 1366, height: 625 },
			{ width: 820, height: 1180 }
		]) {
			await page.setViewportSize(size);
			await openNote(page);
			await button(page, message('play_note_ideas')).click();
			await expect(button(page, message('play_note_finish'))).toBeInViewport({ ratio: 1 });
			await expectNoAxeViolation(page);
			await field(page).fill(NOTE);
			await button(page, message('play_note_finish')).click();
			await expect(heading(page, message('play_note_thanks'))).toBeVisible();
			await expect(page.locator('[data-screen-back] button')).toBeInViewport({ ratio: 1 });
			await expectNoAxeViolation(page);
			await button(page, message('play_note_back')).click();
		}
	});
});
