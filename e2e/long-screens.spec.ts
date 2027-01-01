import { expect as baseExpect, test, type Locator, type Page } from '@playwright/test';
import type { StarCount } from '../src/lib/engine/progression/types';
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
	worldFold
} from './support';

/*
 * Three long screens with landmarks (audit E-19): the map and the story so far fold the finished
 * worlds in one line, the world to play open; the companion has a row of links to its parts.
 */

/** WebKit is slow when two workers run at once: give the page time to react. */
const expect = baseExpect.configure({ timeout: 15_000 });

const LAPTOP = { width: 1280, height: 720 };
const STARS: StarCount = 3;
/** « Much shorter »: folded, a screen is less than half its unfolded height. */
const SHORTER_BY = 2;
/** A rounding of the browser, in CSS pixels. */
const SUBPIXEL = 1;

interface Lesson {
	id: string;
	title: string;
	optional?: boolean;
	tour?: unknown;
}

interface World {
	id: string;
	title: string;
	lessons: Lesson[];
}

const { message, plural } = loadMessages();
const worlds = readJson<{ worlds: World[] }>(
	'content/fr/progression/azerty-decouverte.json'
).worlds;
const LAST_WORLD = worlds.at(-1) as World;
const FINISHED_WORLDS = worlds.slice(0, -1);
const wayOf = (world: World | undefined) =>
	(world?.lessons ?? []).filter((lesson) => lesson.optional !== true);

function passed(name: string, lessons: readonly Lesson[]): Profile {
	return advancedProfile({
		name,
		passed: Object.fromEntries(lessons.map((lesson) => [lesson.id, STARS]))
	});
}

/** Every lesson passed, detours and grand tours included. */
const finishedChild = (name: string) =>
	passed(
		name,
		worlds.flatMap((world) => world.lessons)
	);
/** The first two worlds finished, the first lesson of the third one passed. */
const [DINOS, KITCHEN, THIRD] = worlds as [World, World, World];
const thirdWorldChild = (name: string) =>
	passed(name, [...wayOf(DINOS), ...wayOf(KITCHEN), ...wayOf(THIRD).slice(0, 1)]);

async function reachMapAs(page: Page, profile: Profile) {
	await openPage(page, '/jouer');
	await installProfile(page, profile);
	await reloadPage(page);
	await page.getByRole('button', { name: profile.name, exact: true }).click();
	await expect(page.getByRole('heading', { name: message('play_map_title') })).toBeVisible();
}

async function openStory(page: Page) {
	await page.getByRole('button', { name: message('play_story_so_far_open') }).click();
	await expect(
		page.getByRole('heading', { level: 1, name: message('play_story_so_far_title') })
	).toBeVisible();
}

async function pageHeight(page: Page): Promise<number> {
	return page.evaluate(async () => {
		await document.fonts.ready;
		await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
		return document.documentElement.scrollHeight;
	});
}

/** Opens every folded world with its button, then says how tall the page is. */
async function unfoldedHeight(page: Page): Promise<number> {
	for (const world of FINISHED_WORLDS) await worldFold(page, world.id).click();
	await expect(page.locator('button[data-world-fold][aria-expanded="false"]')).toHaveCount(0);
	return pageHeight(page);
}

function region(page: Page, world: World): Locator {
	return page.getByRole('region', { name: world.title, exact: true });
}

/** The line of a folded world: its title, its stars, the stamp of its grand tour, what it does. */
async function expectFoldedLine(page: Page, world: World) {
	const fold = worldFold(page, world.id);
	await expect(fold).toHaveAttribute('aria-expanded', 'false');
	await expect(fold).toContainText(world.title);
	await expect(fold).toContainText(plural('play_world_stars', STARS * world.lessons.length));
	if (world.lessons.some((lesson) => lesson.tour !== undefined)) {
		await expect(fold).toContainText(message('play_tour_prize'));
	}
	await expect(fold).toContainText(message('play_world_open'));
}

test.describe(
	'the finished worlds folded for a child who finished everything',
	CHROMIUM_ONLY,
	() => {
		test.use({ viewport: LAPTOP });

		test('folds the map to much less than its unfolded height, the last world open, the journey in view', async ({
			page
		}) => {
			await reachMapAs(page, finishedChild('Lou'));

			for (const world of FINISHED_WORLDS) {
				await expectFoldedLine(page, world);
				await expect(region(page, world).getByRole('listitem')).toHaveCount(0);
			}
			// The last world has no fold: it is open, its lessons shown.
			await expect(worldFold(page, LAST_WORLD.id)).toHaveCount(0);
			// Everything is passed: no world is said to be under way any more (audit V-04).
			await expect(page.getByText(message('play_world_current'))).toHaveCount(0);
			await expect(region(page, LAST_WORLD).getByRole('listitem')).toHaveCount(
				LAST_WORLD.lessons.length
			);
			// The lessons are done: the map proposes the journey, at its top (ADR-113).
			const proposed = page.locator('button[data-journey]');
			await expect(proposed).toBeFocused();
			await expect(proposed).toBeInViewport();

			const folded = await pageHeight(page);
			const unfolded = await unfoldedHeight(page);
			expect(folded * SHORTER_BY).toBeLessThan(unfolded);
			await expect(region(page, DINOS).getByRole('listitem')).toHaveCount(DINOS.lessons.length);
			await expect(worldFold(page, DINOS.id)).toContainText(message('play_world_close'));
		});

		test('folds the story so far to much less than its unfolded height, the page to play in view', async ({
			page
		}) => {
			await reachMapAs(page, finishedChild('Lou'));
			await openStory(page);

			for (const world of FINISHED_WORLDS) {
				await expectFoldedLine(page, world);
				await expect(region(page, world).locator('li[data-art]')).toHaveCount(0);
			}
			await expect(worldFold(page, LAST_WORLD.id)).toHaveCount(0);
			const lastPage = region(page, LAST_WORLD);
			await expect(lastPage.getByRole('heading', { level: 2 })).toHaveText(LAST_WORLD.title);
			// On arrival, without a scroll of the child: the first moment of the page to play is in view.
			await expect(lastPage.locator('li[data-art]').first()).toBeInViewport();

			const folded = await pageHeight(page);
			const unfolded = await unfoldedHeight(page);
			expect(folded * SHORTER_BY).toBeLessThan(unfolded);
		});

		test('opens the story so far at its top when nothing is folded', async ({ page }) => {
			await reachMapAs(page, passed('Noa', wayOf(DINOS).slice(0, 2)));
			await openStory(page);

			await expect(worldFold(page, DINOS.id)).toHaveCount(0);
			expect(await page.evaluate(() => Math.round(scrollY))).toBe(0);
		});
	}
);

test.describe('the folds at the keyboard alone', () => {
	test('opens and folds a finished world of the map with Enter and Space', async ({ page }) => {
		await reachMapAs(page, thirdWorldChild('Ilo'));
		const proposed = page.locator('li[data-companion] button');
		await expect(proposed).toBeFocused();
		await expect(region(page, THIRD)).toContainText(message('play_world_current'));

		// Up from the lesson to play: the line of the world before, then that of the first one.
		await page.keyboard.press('Shift+Tab');
		await expect(worldFold(page, KITCHEN.id)).toBeFocused();
		await expect(worldFold(page, KITCHEN.id)).toHaveAttribute('aria-expanded', 'false');
		await page.keyboard.press('Enter');
		await expect(worldFold(page, KITCHEN.id)).toHaveAttribute('aria-expanded', 'true');
		await expect(region(page, KITCHEN).getByRole('listitem')).toHaveCount(KITCHEN.lessons.length);
		await expect(worldFold(page, KITCHEN.id)).toBeFocused();

		await page.keyboard.press('Shift+Tab');
		await expect(worldFold(page, DINOS.id)).toBeFocused();
		await page.keyboard.press(' ');
		await expect(worldFold(page, DINOS.id)).toHaveAttribute('aria-expanded', 'true');
		await expect(region(page, DINOS).getByRole('listitem')).toHaveCount(DINOS.lessons.length);
		await page.keyboard.press(' ');
		await expect(worldFold(page, DINOS.id)).toHaveAttribute('aria-expanded', 'false');
		await expect(region(page, DINOS).getByRole('listitem')).toHaveCount(0);

		// The lessons of an open world stay out of the Tab order: Tab goes on to the next line.
		await page.keyboard.press('Tab');
		await expect(worldFold(page, KITCHEN.id)).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(region(page, KITCHEN).getByRole('listitem')).toHaveCount(0);
		await page.keyboard.press('Tab');
		await expect(proposed).toBeFocused();
	});

	test('walks the arrows into a folded world, which opens on the lesson reached', async ({
		page,
		browserName
	}) => {
		// The Firefox of Playwright (157, headless) ends on a breakpoint exception, half the time, when
		// this map scrolls again after a smooth scroll: a fault of that browser, never seen in the
		// installed Firefox (162) driven the same way. Without the motion, the walk and the folds are
		// the same.
		if (browserName === 'firefox') await page.emulateMedia({ reducedMotion: 'reduce' });
		await reachMapAs(page, thirdWorldChild('Ilo'));
		const proposed = page.locator('li[data-companion] button');
		await expect(proposed).toBeFocused();

		// The first lesson of the third world, passed, then the last open one of the kitchen.
		await page.keyboard.press('ArrowUp');
		await expect(region(page, THIRD).locator('li[data-companion]')).toContainText(
			THIRD.lessons[0]?.title ?? ''
		);
		await expect(worldFold(page, KITCHEN.id)).toHaveAttribute('aria-expanded', 'false');
		await page.keyboard.press('ArrowUp');
		await expect(worldFold(page, KITCHEN.id)).toHaveAttribute('aria-expanded', 'true');
		const reached = region(page, KITCHEN).locator('li[data-companion] button');
		await expect(reached).toBeFocused();
		await expect(reached).toContainText(KITCHEN.lessons.at(-1)?.title ?? '');

		// Folded again, it takes the companion back to the lesson to play.
		await worldFold(page, KITCHEN.id).focus();
		await page.keyboard.press('Enter');
		await expect(region(page, KITCHEN).getByRole('listitem')).toHaveCount(0);
		await expect(region(page, THIRD).locator('li[data-companion]')).toHaveCount(1);
	});

	test('opens and folds a finished page of the story so far with Enter and Space', async ({
		page
	}) => {
		await reachMapAs(page, thirdWorldChild('Ilo'));
		await openStory(page);
		await expect(region(page, THIRD).locator('li[data-art]').first()).toBeVisible();

		const fold = worldFold(page, DINOS.id);
		for (let press = 0; press < 5; press++) {
			if (await fold.evaluate((element) => element === document.activeElement)) break;
			await page.keyboard.press('Tab');
		}
		await expect(fold).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(fold).toHaveAttribute('aria-expanded', 'true');
		await expect(region(page, DINOS).locator('li[data-art]').first()).toBeVisible();
		await page.keyboard.press(' ');
		await expect(fold).toHaveAttribute('aria-expanded', 'false');
		await expect(region(page, DINOS).locator('li[data-art]')).toHaveCount(0);

		await page.keyboard.press('Tab');
		await expect(worldFold(page, KITCHEN.id)).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(region(page, KITCHEN).locator('li[data-art]').first()).toBeVisible();
	});
});

test.describe('the links to the parts of the companion', () => {
	test.use({ viewport: LAPTOP });

	test('bring each part into view below the companion and put the focus there, at the keyboard alone', async ({
		page
	}) => {
		await reachMapAs(page, finishedChild('Sam'));
		await page.getByRole('button', { name: message('play_companion_open') }).click();
		await expect(
			page.getByRole('heading', { name: message('play_companion_title') })
		).toBeVisible();
		const address = page.url();
		const links = page.getByRole('navigation', { name: message('play_companion_parts_label') });
		const stage = page.locator('[data-companion-stage]');

		const parts = [
			['play_companion_items', page.getByRole('region', { name: message('play_companion_items') })],
			[
				'play_companion_colors',
				page.getByRole('group', { name: message('play_companion_colors') })
			],
			[
				'play_companion_tricks',
				page.getByRole('region', { name: message('play_companion_tricks') })
			],
			[
				'play_companion_trophies',
				page.getByRole('region', { name: message('play_companion_trophies') })
			],
			['play_companion_name_label', page.getByLabel(message('play_companion_name_label'))]
		] as const;
		// From the bottom up, then back to the top: every link works wherever the page is.
		for (const [key, part] of [...parts].reverse()) {
			const link = links.getByRole('link', { name: message(key), exact: true });
			await link.focus();
			await page.keyboard.press('Enter');
			await expect(part).toBeFocused();
			await expect(part).toBeInViewport();
			await expect(stage).toBeInViewport();
			const [partBox, stageBox] = await Promise.all([part.boundingBox(), stage.boundingBox()]);
			expect(partBox?.y ?? 0, `${key} below the companion`).toBeGreaterThanOrEqual(
				(stageBox?.y ?? 0) + (stageBox?.height ?? 0) - SUBPIXEL
			);
		}
		// The address does not change: the Back button of the browser keeps its meaning.
		expect(page.url()).toBe(address);
	});
});

test.describe('the folds and the links, light and dark themes', CHROMIUM_ONLY, () => {
	test.use({ viewport: LAPTOP });

	test('has no axe violation on the map and the story so far, folded and unfolded, nor on the links of the companion', async ({
		page
	}) => {
		// Several long screens, each looked at in the light and in the dark theme.
		test.slow();
		await reachMapAs(page, finishedChild('Axel'));
		await expectNoAxeViolation(page);
		await worldFold(page, DINOS.id).click();
		await expect(region(page, DINOS).getByRole('listitem').first()).toBeVisible();
		await expectNoAxeViolation(page);

		await openStory(page);
		await expectNoAxeViolation(page);
		await worldFold(page, DINOS.id).click();
		await expect(region(page, DINOS).locator('li[data-art]').first()).toBeVisible();
		await expectNoAxeViolation(page);
		await page
			.getByRole('button', { name: message('play_story_so_far_back') })
			.first()
			.click();

		await page.getByRole('button', { name: message('play_companion_open') }).click();
		await page.getByRole('link', { name: message('play_companion_trophies'), exact: true }).click();
		await expect(
			page.getByRole('region', { name: message('play_companion_trophies') })
		).toBeFocused();
		await expectNoAxeViolation(page);
	});
});
