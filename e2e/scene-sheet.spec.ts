import { expect as baseExpect, test, type Page } from '@playwright/test';
import { COMMON_VARIANTS } from '../src/lib/engine/rewards/scenes';
import { GAMES } from '../src/lib/games/registry';
import { GUEST_THEMES } from '../src/lib/games/shared/guests';
import { CHROMIUM_ONLY } from './engines';
import { expectNoAxeViolation, loadMessages, openPage, readJson } from './support';

/**
 * The sheet of the scenes on /dev/jeux (2026-12-14): every surprise scene of a game, every common
 * entrance and every guest of the worlds, drawn by the game itself, for the porteur to look at.
 * A drawing of the game, the same on every engine (`scenes-drawn.test.ts`): Chromium alone here.
 */

const expect = baseExpect.configure({ timeout: 15_000 });

const { message } = loadMessages();
const SCENES = readJson<{ games: Record<string, string[]> }>('content/common/scenes.json').games;

const games = GAMES.map((game) => ({
	id: game.id,
	title: message(`game_${game.id}_title`),
	scenes: SCENES[game.id] ?? []
}));

async function openSheet(page: Page, title: string) {
	await page.getByRole('radio', { name: title }).check();
	await page.getByRole('button', { name: message('dev_games_sheet_open'), exact: true }).click();
	await expect(
		page.getByRole('heading', { name: message('dev_games_sheet_heading') })
	).toBeVisible();
}

test.beforeEach(async ({ page }) => {
	await openPage(page, '/dev/jeux');
});

test.describe('sheet of the scenes', CHROMIUM_ONLY, () => {
	for (const game of games) {
		test(`${game.id}: draws each of its scenes, the common entrances and the guests`, async ({
			page
		}) => {
			await openSheet(page, game.title);

			const sheet = page.locator(`[data-scene-sheet="${game.id}"]`);
			for (const id of game.scenes) {
				const cell = sheet.locator(`[data-sheet-cell="scene-${id}"]`);
				await expect(cell).toHaveCount(1);
				await expect(
					cell.locator(`[data-scene="${id}"], [data-play="${id}"]`).first()
				).toBeAttached();
			}
			await expect(sheet.locator('[data-sheet-cell^="entrance-"]')).toHaveCount(COMMON_VARIANTS);
			await expect(sheet.locator('[data-sheet-cell^="guest-"]')).toHaveCount(GUEST_THEMES.length);
		});

		test(`${game.id}: has no axe violation on its sheet of scenes, light and dark`, async ({
			page
		}) => {
			await openSheet(page, game.title);
			await expectNoAxeViolation(page);
		});
	}
});
