import { expect as baseExpect, test, type Page } from '@playwright/test';
import type { StarCount } from '../src/lib/engine/progression/types';
import { updateSettings } from '../src/lib/state/profile';
import type { Profile } from '../src/lib/state/types';
import { CHROMIUM_ONLY } from './engines';
import {
	advancedProfile,
	expectNoAxeViolation,
	installProfile,
	loadMessages,
	openPage,
	readJson,
	reloadPage
} from './support';

/*
 * The world of a lesson gives its ground to the screens around it (V-03), and its frieze to the foot
 * of a tall one, where it covers nothing and makes nothing scroll.
 */

const expect = baseExpect.configure({ timeout: 15_000 });
const { message } = loadMessages();

interface World {
	themeId: string;
	lessons: { id: string; title: string }[];
}
const WORLDS = readJson<{ worlds: World[] }>(
	'content/fr/progression/azerty-decouverte.json'
).worlds;
const LESSONS = WORLDS.flatMap((world) => world.lessons);
const PASSED: StarCount = 3;
const LAPTOP = { width: 1366, height: 625 } as const;
const TALL = { width: 1920, height: 1080 } as const;
const FRIEZE = '[data-world-frieze]';
const NAME = 'Lou';

function childBefore(world: World): Profile {
	const before = LESSONS.slice(0, LESSONS.indexOf(world.lessons[0] as World['lessons'][number]));
	return advancedProfile({
		name: NAME,
		passed: Object.fromEntries(before.map((lesson) => [lesson.id, PASSED]))
	});
}

async function openMap(page: Page, child: Profile) {
	await openPage(page, '/jouer');
	await installProfile(page, child);
	await reloadPage(page);
	await page.getByRole('button', { name: NAME, exact: true }).click();
	await expect(
		page.getByRole('heading', { level: 1, name: message('play_map_title') })
	).toBeVisible();
}

function pageGround(page: Page): Promise<{ painted: string; world: string; theme: string | null }> {
	return page.evaluate(() => {
		const root = document.querySelector<HTMLElement>('main')?.parentElement as HTMLElement;
		const theme = root.dataset['worldTheme'] ?? null;
		const probe = document.createElement('div');
		probe.style.backgroundColor = `var(--dd-color-world-${theme})`;
		document.body.append(probe);
		const world = getComputedStyle(probe).backgroundColor;
		probe.remove();
		return { painted: getComputedStyle(root).backgroundColor, world, theme };
	});
}

async function expectGround(page: Page, theme: string, frieze: boolean) {
	await expect(async () => {
		const ground = await pageGround(page);
		expect(ground.theme).toBe(theme);
		expect(ground.painted).toBe(ground.world);
	}).toPass();
	if (!frieze) {
		await expect(page.locator(FRIEZE)).toBeHidden();
		return;
	}
	const place = await page.evaluate((selector) => {
		const band = document.querySelector(selector)?.getBoundingClientRect();
		const above = document.querySelector('main')?.getBoundingClientRect();
		return {
			top: band?.top ?? 0,
			bottom: band?.bottom ?? 0,
			above: above?.bottom ?? 0,
			page: document.documentElement.scrollHeight,
			screen: innerHeight
		};
	}, FRIEZE);
	expect(place.above, 'the screen ends above the frieze').toBeLessThanOrEqual(place.top + 1);
	expect(place.bottom, 'the frieze is in view').toBeLessThanOrEqual(place.screen + 1);
	expect(place.page, 'nothing to scroll').toBeLessThanOrEqual(place.screen + 1);
}

test.describe('the ground of a world', CHROMIUM_ONLY, () => {
	for (const world of WORLDS) {
		test(`follows the child from the story to the game in the world « ${world.themeId} », no axe violation`, async ({
			page
		}) => {
			test.slow();
			await page.setViewportSize(TALL);
			await openMap(page, childBefore(world));
			expect((await pageGround(page)).theme).toBeNull();

			await page.getByRole('button', { name: world.lessons[0]?.title ?? '' }).click();
			const goOn = page.locator('[data-story-continue]');
			await expect(goOn).toBeVisible();
			await expectGround(page, world.themeId, true);
			const games = page.locator('button[data-proposed]');
			await expect(async () => {
				if (await goOn.isVisible()) await goOn.click();
				await expect(games).toBeVisible({ timeout: 500 });
			}).toPass();
			await expectGround(page, world.themeId, true);

			await games.click();
			await expect(page.locator('#game-input')).toBeFocused();
			await expectGround(page, world.themeId, true);
			await expectNoAxeViolation(page);

			await page.setViewportSize(LAPTOP);
			await expectGround(page, world.themeId, false);
		});
	}

	test('goes without its frieze when the light effects are off', async ({ page }) => {
		await page.setViewportSize(TALL);
		const world = WORLDS[0] as World;
		await openMap(page, updateSettings(childBefore(world), { effects: false }));
		await page.getByRole('button', { name: world.lessons[0]?.title ?? '' }).click();
		await expect(page.locator('[data-story-continue]')).toBeVisible();
		await expect(page.locator(FRIEZE)).toBeHidden();
		expect((await pageGround(page)).theme).toBe(world.themeId);
	});
});
