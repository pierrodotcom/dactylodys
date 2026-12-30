import { expect as baseExpect, test, type Locator, type Page } from '@playwright/test';
import type { Profile } from '../src/lib/state/types';
import { CHROMIUM_ONLY } from './engines';
import {
	advancedProfile,
	installProfile,
	loadMessages,
	openPage,
	readJson,
	reloadPage,
	setRewards,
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

interface Lesson {
	id: string;
	title: string;
}
const LESSONS = readJson<{ worlds: { lessons: Lesson[] }[] }>(
	'content/fr/progression/azerty-decouverte.json'
).worlds.flatMap((world) => world.lessons);
const [FIRST, , , , FIFTH] = LESSONS as [Lesson, Lesson, Lesson, Lesson, Lesson];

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
