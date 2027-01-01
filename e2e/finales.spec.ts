import { expect as baseExpect, test, type Locator, type Page } from '@playwright/test';
import { GAMES } from '../src/lib/games/registry';
import { CHROMIUM_ONLY } from './engines';
import {
	expectNoAxeViolation,
	loadMessages,
	openPage,
	passReward,
	readJson,
	setRewards
} from './support';

/**
 * The end of each game (audit V-06): one big picture with everything the child has done in it, seen
 * whole without scrolling, and left with one button.
 */

const expect = baseExpect.configure({ timeout: 15_000 });

const PAGE_URL = '/dev/jeux';
const LAPTOP = { width: 1366, height: 625 };
/** Share of the width of the window the final picture takes at least. */
const PICTURE_SHARE = 0.4;

const { message, templateRegex } = loadMessages();
const GROUPS = readJson<{ groups: string[] }>('content/common/dev/games-sample.json').groups;
const GROUP_LABEL = templateRegex('ui_target_text_label');
const GROUP_DONE = templateRegex('ui_target_text_done');

/** What each final picture shows of the play, and how many of them for `GROUPS`. */
const SHOWN: Readonly<Record<string, { selector: string; count: number }>> = {
	drawing: { selector: '[data-gallery]', count: 1 },
	hatching: { selector: '[data-nest-baby]', count: GROUPS.length },
	tower: { selector: '.tower[data-far]', count: 1 },
	river: { selector: '[data-catch]', count: GROUPS.length },
	// The home planet, then the ones visited.
	rocket: { selector: '[data-map-stop]', count: GROUPS.length + 1 },
	dialogue: { selector: '[data-album] li', count: GROUPS.length },
	recipe: { selector: '[data-served]', count: 1 }
};

function continueButton(page: Page): Locator {
	return page.getByRole('button', {
		name: message('game_shared_finale_continue'),
		exact: true
	});
}

async function playToTheFinale(page: Page, id: string) {
	await openPage(page, PAGE_URL);
	await page.getByRole('radio', { name: message(`game_${id}_title`) }).check();
	await page.getByRole('button', { name: message('dev_games_play'), exact: true }).click();
	const label = page.locator('.target-text > .dd-visually-hidden').first();
	for (const group of GROUPS) {
		await expect(label).toHaveText(GROUP_LABEL);
		await page.keyboard.type(group);
		await expect(label).toHaveText(GROUP_DONE);
		await passReward(page);
	}
	await expect(continueButton(page)).toBeFocused();
}

test.beforeEach(async ({ page }) => {
	await setRewards(page, 'hold');
});

test.describe('the end of each game', CHROMIUM_ONLY, () => {
	for (const { id } of GAMES) {
		test(`${id}: shows what the play made, whole on a laptop, without axe violation`, async ({
			page
		}) => {
			test.slow();
			await page.setViewportSize(LAPTOP);
			await playToTheFinale(page, id);

			const shown = SHOWN[id];
			if (shown) await expect(page.locator(shown.selector)).toHaveCount(shown.count);
			await expect(page.locator('.game h2')).toBeInViewport({ ratio: 1 });
			await expect(continueButton(page)).toBeInViewport({ ratio: 1 });

			const picture = page.locator('.scene').first();
			await expect(picture).toBeInViewport({ ratio: 1 });
			const width = (await picture.boundingBox())?.width ?? 0;
			expect(width).toBeGreaterThan(LAPTOP.width * PICTURE_SHARE);
			await expect(page.locator('.bubble')).toHaveCount(0);
			await expectNoAxeViolation(page);
		});
	}
});

test.describe('the hatching, framed (audit V-16)', CHROMIUM_ONLY, () => {
	test('has every egg in a landscape that holds its visitors', async ({ page }) => {
		await openPage(page, PAGE_URL);
		await page.getByRole('radio', { name: message('game_hatching_title') }).check();
		await page.getByRole('button', { name: message('dev_games_play'), exact: true }).click();
		const scene = page.locator('.hatch-scene');
		const egg = page.locator('.hatch-scene .egg');
		const [frame, drawn] = [await scene.boundingBox(), await egg.boundingBox()];
		if (!frame || !drawn) throw new Error('The scene of the hatching is not drawn');
		expect(drawn.x - frame.x).toBeGreaterThan(0);
		expect(frame.width).toBeGreaterThan(drawn.width * 2);
		expect(await scene.evaluate((element) => getComputedStyle(element).overflow)).toBe('hidden');
	});
});
