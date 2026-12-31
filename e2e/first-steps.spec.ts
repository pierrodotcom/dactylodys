import { expect as baseExpect, test, type Locator, type Page } from '@playwright/test';
import type { StarCount } from '../src/lib/engine/progression/types';
import type { Profile } from '../src/lib/state/types';
import { CHROMIUM_ONLY } from './engines';
import {
	advancedProfile,
	answerCheckKey,
	expectNoAxeViolation,
	installProfile,
	keyboardCheckKeys,
	loadMessages,
	openPage,
	readJson,
	reloadPage,
	throughStory,
	worldFold
} from './support';

/*
 * The first steps of a child (audit V-04, V-05, V-09, V-13, V-18, V-19): what each screen gained,
 * measured, on the windows of a laptop.
 */

const expect = baseExpect.configure({ timeout: 15_000 });

/** A laptop, and a 1366 × 768 one once the bars of the system and of the browser are taken. */
const SCREENS = {
	laptop: { width: 1280, height: 720 },
	'short laptop': { width: 1366, height: 625 }
} as const;
const TABLET = { width: 820, height: 1180 } as const;
const LARGE_SCREEN = { width: 1920, height: 1080 } as const;
/** A rounding of the browser, in CSS pixels. */
const SUBPIXEL = 1;
const STARS: StarCount = 3;
/** The map of a new child, 6,735 pixels tall before the postcards. */
const NEW_MAP_HEIGHT_MAX = 2800;
/** Lessons, by the number the child reads: with keys, on the row of the digits, with punctuation. */
const LESSON_NUMBERS = [1, 7, 12, 15];

interface Lesson {
	id: string;
	title: string;
	optional?: boolean;
}

interface World {
	id: string;
	title: string;
	lessons: Lesson[];
}

const { message } = loadMessages();
const worlds = readJson<{ worlds: World[] }>(
	'content/fr/progression/azerty-decouverte.json'
).worlds;
const lessons = worlds.flatMap((world) => world.lessons);
const way = lessons.filter((lesson) => lesson.optional !== true);
const [FIRST_WORLD, SECOND_WORLD, THIRD_WORLD, FOURTH_WORLD] = worlds as [
	World,
	World,
	World,
	World
];
const FIRST = lessons[0] as Lesson;

function childWith(name: string, passed: readonly Lesson[]): Profile {
	return advancedProfile({
		name,
		passed: Object.fromEntries(passed.map((lesson) => [lesson.id, STARS]))
	});
}

function heading(page: Page, name: string): Locator {
	return page.getByRole('heading', { level: 1, name });
}

function button(page: Page, name: string): Locator {
	return page.getByRole('button', { name, exact: true });
}

function region(page: Page, world: World): Locator {
	return page.getByRole('region', { name: world.title, exact: true });
}

async function reachMapAs(page: Page, profile: Profile) {
	await openPage(page, '/jouer');
	await installProfile(page, profile);
	await reloadPage(page);
	await button(page, profile.name).click();
	await expect(heading(page, message('play_map_title'))).toBeVisible();
}

async function settle(page: Page) {
	await page.evaluate(async () => {
		await document.fonts.ready;
		await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
	});
}

/** The element is whole on the screen, as the page is scrolled now. */
async function expectWhole(element: Locator, what: string) {
	await expect(element, what).toBeVisible();
	const box = await element.evaluate((node) => {
		const rect = node.getBoundingClientRect();
		return { top: rect.top, bottom: rect.bottom, height: innerHeight };
	});
	expect(box.top, `${what}: top`).toBeGreaterThanOrEqual(-SUBPIXEL);
	expect(box.bottom, `${what}: bottom`).toBeLessThanOrEqual(box.height + SUBPIXEL);
}

/** The whole page holds in the window: it opened at its top, and there is nothing to scroll. */
async function expectNothingToScroll(page: Page) {
	const sizes = await page.evaluate(() => ({
		scrolled: Math.round(scrollY),
		page: document.documentElement.scrollHeight,
		screen: innerHeight
	}));
	expect(sizes.scrolled).toBe(0);
	expect(sizes.page, 'height of the page').toBeLessThanOrEqual(sizes.screen + SUBPIXEL);
}

for (const [screenName, screen] of Object.entries(SCREENS)) {
	test.describe(`first steps on a ${screenName}`, CHROMIUM_ONLY, () => {
		test.use({ viewport: screen });

		for (const number of LESSON_NUMBERS) {
			test(`holds the screen before lesson ${number} without scrolling: title, way out, prize, instruction, keys and games`, async ({
				page
			}) => {
				const lesson = way[number - 1] as Lesson;
				await reachMapAs(page, childWith('Lou', lessons.slice(0, lessons.indexOf(lesson))));
				await page.getByRole('button', { name: lesson.title }).click();
				await throughStory(page, heading(page, lesson.title));
				await settle(page);

				await expectNothingToScroll(page);
				await expectWhole(heading(page, lesson.title), 'title');
				await expectWhole(
					page.getByText(message('play_lesson_number', { number }), { exact: true }),
					'number'
				);
				await expectWhole(page.locator('[data-screen-back] button'), 'way out');
				await expectWhole(page.locator('[data-prize]'), 'prize');
				await expectWhole(page.locator('.intro'), 'instruction');
				await expectWhole(page.locator('[data-intro-keys] .keyboard'), 'keyboard');
				await expectWhole(page.locator('[data-intro-keys] .hints'), 'fingers');
				for (const game of await page.locator('button[data-game]').all()) {
					await expectWhole(game, 'game');
				}
				// Nothing lost: who plays, the companion, the settings, the other players.
				await expectWhole(page.getByText('Lou', { exact: true }), 'nickname');
				for (const key of ['play_companion_open', 'play_settings_open', 'play_change_player']) {
					await expectWhole(button(page, message(key)), key);
				}
			});
		}

		test('shows « C’est moi ! » and the companion as the screen of a new player opens', async ({
			page
		}) => {
			await openPage(page, '/jouer');
			await button(page, message('play_new_player')).click();
			await expect(heading(page, message('play_new_title'))).toBeVisible();
			await settle(page);

			await expectNothingToScroll(page);
			await expectWhole(button(page, message('play_new_submit')), 'C’est moi !');
			await expectWhole(page.locator('[data-new-player-companion] svg'), 'companion');
			const tops = await page
				.getByRole('group', { name: message('play_new_age_legend') })
				.locator('label')
				.evaluateAll((choices) => choices.map((choice) => choice.getBoundingClientRect().top));
			expect(new Set(tops).size, 'the ages on one row').toBe(1);

			// What went wrong is said, and the button stays in view.
			await button(page, message('play_new_submit')).click();
			await expect(page.getByRole('alert')).toHaveText(message('play_new_error_empty'));
			await expectWhole(button(page, message('play_new_submit')), 'C’est moi !');
		});

		test('scrolls « Mes objets » by itself beside the cabin, the page still', async ({ page }) => {
			await reachMapAs(page, childWith('Lou', lessons));
			await button(page, message('play_hideout_open')).click();
			await expect(heading(page, message('play_hideout_title'))).toBeVisible();
			await settle(page);

			await expectNothingToScroll(page);
			expect(await tilesOnFirstRow(page)).toBeGreaterThanOrEqual(4);
			const tiles = page.locator('button[data-hideout-tile]');
			await tiles.first().focus();
			await page.keyboard.press('End');
			await expect(tiles.last()).toBeFocused();
			await expectWhole(tiles.last(), 'last object');
			await expectWhole(page.locator('[data-hideout-scene]'), 'cabin');
			await expectNothingToScroll(page);
		});

		test('opens « Mon compagnon » on its objects, its name under it', async ({ page }) => {
			const child = childWith('Lou', lessons);
			await reachMapAs(page, {
				...child,
				companion: { ...child.companion, name: 'Floup' }
			});
			await button(page, message('play_companion_open')).click();
			await expect(heading(page, message('play_companion_title'))).toBeVisible();
			await settle(page);

			await expectWhole(page.locator('[data-companion-name]'), 'name');
			await expect(page.locator('[data-companion-name]')).toHaveText('Floup');
			await expectWhole(page.getByRole('heading', { level: 2 }).first(), 'title of the objects');
			await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(
				message('play_companion_items')
			);
			await expect(page.locator('button[aria-pressed]').first()).toBeInViewport();
			await page
				.getByRole('link', { name: message('play_companion_name_change_label'), exact: true })
				.click();
			await expect(
				page.getByRole('textbox', { name: message('play_companion_name_label') })
			).toBeFocused();
		});
	});
}

/** How many objects of « Mes objets » share the first row. */
function tilesOnFirstRow(page: Page): Promise<number> {
	return page.locator('button[data-hideout-tile]').evaluateAll((tiles) => {
		const tops = tiles.map((tile) => Math.round(tile.getBoundingClientRect().top));
		return tops.filter((top) => top === tops[0]).length;
	});
}

test.describe('the hideout on other screens', CHROMIUM_ONLY, () => {
	test('takes the whole width of a tablet held upright, the objects under it', async ({ page }) => {
		await page.setViewportSize(TABLET);
		await reachMapAs(page, childWith('Lou', lessons));
		await button(page, message('play_hideout_open')).click();
		await expect(heading(page, message('play_hideout_title'))).toBeVisible();
		await settle(page);

		const scene = await page.locator('[data-hideout-scene]').boundingBox();
		expect(scene?.width ?? 0).toBeGreaterThan(TABLET.width * 0.9);
		expect(await tilesOnFirstRow(page)).toBeGreaterThanOrEqual(6);
	});

	test('draws the cabin larger on a large screen, four objects on a row', async ({ page }) => {
		await page.setViewportSize(LARGE_SCREEN);
		await reachMapAs(page, childWith('Lou', lessons));
		await button(page, message('play_hideout_open')).click();
		await expect(heading(page, message('play_hideout_title'))).toBeVisible();
		await settle(page);

		await expectNothingToScroll(page);
		const scene = await page.locator('[data-hideout-scene]').boundingBox();
		// 692 pixels before.
		expect(scene?.width ?? 0).toBeGreaterThan(800);
		expect(await tilesOnFirstRow(page)).toBeGreaterThanOrEqual(4);
	});
});

test.describe('the worlds still to come', () => {
	test.use({ viewport: SCREENS['short laptop'] });

	test(
		'are postcards that say what comes before them, on a map much shorter',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, childWith('Lou', []));
			await settle(page);

			await expect(worldFold(page, FIRST_WORLD.id)).toHaveCount(0);
			await expect(region(page, FIRST_WORLD)).toContainText(message('play_world_current'));
			for (const [index, world] of worlds.entries()) {
				if (index === 0) continue;
				const card = worldFold(page, world.id);
				await expect(card).toHaveAttribute('aria-expanded', 'false');
				await expect(card).toContainText(world.title);
				await expect(card).toContainText(
					message('play_world_after', { title: worlds[index - 1]?.title ?? '' })
				);
				await expect(card).not.toContainText(/\d+ étoile/);
				await expect(region(page, world).getByRole('listitem')).toHaveCount(0);
			}
			const height = await page.evaluate(() => document.documentElement.scrollHeight);
			expect(height).toBeLessThan(NEW_MAP_HEIGHT_MAX);
			// The way from each lesson to the next is drawn, for the eyes only.
			const steps = region(page, FIRST_WORLD).locator('[data-map-steps]');
			await expect(steps).toHaveCount(FIRST_WORLD.lessons.length - 1);
			await expect(steps.first()).toHaveAttribute('aria-hidden', 'true');
		}
	);

	test('open and fold at the keyboard alone, said by a screen reader', async ({ page }) => {
		await reachMapAs(page, childWith('Lou', []));
		await expect(page.locator('li[data-companion] button')).toBeFocused();

		await page.keyboard.press('Tab');
		const card = worldFold(page, SECOND_WORLD.id);
		await expect(card).toBeFocused();
		await expect(card).toHaveAccessibleName(new RegExp(message('play_world_look')));
		await page.keyboard.press('Enter');
		await expect(card).toHaveAttribute('aria-expanded', 'true');
		await expect(card).toBeFocused();
		await expect(region(page, SECOND_WORLD).getByRole('listitem')).toHaveCount(
			SECOND_WORLD.lessons.length
		);
		await expect(region(page, SECOND_WORLD).getByRole('listitem').first()).toContainText(
			message('play_lesson_locked')
		);
		await page.keyboard.press(' ');
		await expect(card).toHaveAttribute('aria-expanded', 'false');
		await expect(card).toBeFocused();
		await expect(region(page, SECOND_WORLD).getByRole('listitem')).toHaveCount(0);
	});

	test(
		'never hide a world the adult opened, nor the lesson set aside or the one proposed',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, { ...childWith('Ana', []), openedWorldIds: [FOURTH_WORLD.id] });
			await expect(worldFold(page, FOURTH_WORLD.id)).toHaveCount(0);
			await expect(region(page, FOURTH_WORLD).getByRole('listitem')).toHaveCount(
				FOURTH_WORLD.lessons.length
			);
			await expect(worldFold(page, THIRD_WORLD.id)).toHaveAttribute('aria-expanded', 'false');

			const firstWay = FIRST_WORLD.lessons.filter((lesson) => lesson.optional !== true);
			const aside = firstWay.at(-1) as Lesson;
			const next = SECOND_WORLD.lessons[0] as Lesson;
			await page.evaluate(() => localStorage.clear());
			await reachMapAs(page, {
				...childWith('Zoé', firstWay.slice(0, -1)),
				keptOpenLessonIds: [next.id],
				setAsideLessonIds: [aside.id]
			});
			await expect(page.locator('li[data-companion]')).toContainText(next.title);
			await expect(region(page, SECOND_WORLD)).toContainText(message('play_world_current'));
			await expect(
				region(page, FIRST_WORLD).getByRole('button', { name: aside.title })
			).toBeVisible();
		}
	);

	test('have no axe violation, folded and open, light and dark', async ({ page }) => {
		test.slow();
		await reachMapAs(page, childWith('Lou', []));
		await expectNoAxeViolation(page);
		await worldFold(page, SECOND_WORLD.id).click();
		await expect(region(page, SECOND_WORLD).getByRole('listitem').first()).toBeVisible();
		await expectNoAxeViolation(page);
	});
});

test('leads a new child from the keyboard straight to the story and the first lesson, then back to the map', async ({
	page
}) => {
	await openPage(page, '/jouer');
	await button(page, message('play_new_player')).click();
	await page.getByLabel(message('play_new_label')).fill('Lou');
	await button(page, message('play_new_submit')).click();
	await button(page, message('play_check_continue')).click();
	for (const key of keyboardCheckKeys()) {
		await expect(heading(page, message('play_check_prompt', { key: key.label }))).toBeVisible();
		await answerCheckKey(page, key, 'same');
	}
	await expect(heading(page, message('play_check_ok_title'))).toBeVisible();
	await page.keyboard.press('Enter');

	await expect(page.locator('[data-story-continue]')).toBeVisible();
	expect(await throughStory(page, heading(page, FIRST.title), { keyboard: true })).toBe(1);
	await expect(page.locator('button[data-proposed]')).toBeFocused();

	// Back leads to the map, as from any lesson.
	await page.goBack();
	await expect(heading(page, message('play_map_title'))).toBeVisible();
	await expect(page.locator('li[data-companion]')).toContainText(FIRST.title);
});
