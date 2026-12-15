import { expect as baseExpect, test, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { CHROMIUM_ONLY } from './engines';
import { expectNoAxeViolation, linkedPaths, openPage } from './support';

/** WebKit is slow when two workers run at once: give the page time to react. */
const expect = baseExpect.configure({ timeout: 15_000 });

const COLOR_SCHEMES = ['light', 'dark'] as const;
const MOTION_PREFERENCES = ['no-preference', 'reduce'] as const;

const messages: Record<string, string> = JSON.parse(
	readFileSync(new URL('../messages/fr.json', import.meta.url), 'utf8')
);

/** The worlds of the story, each drawn on the home page by the picture that opens it. */
const WORLD_COUNT = (
	JSON.parse(
		readFileSync(new URL('../content/fr/story/azerty-decouverte.json', import.meta.url), 'utf8')
	) as { worlds: unknown[] }
).worlds.length;

/** The screens of the home page: two laptops (ADR-085), a phone, and 1280 pixels at 400 % (1.4.10). */
const LAPTOP = { width: 1280, height: 720 };
const SHORT_LAPTOP = { width: 1366, height: 625 };
const PHONE = { width: 390, height: 844 };
const NARROW = { width: 320, height: 640 };

/** The companion that welcomes; the postcards draw it too, in its worlds. */
const GREETER = '[data-home-companion] svg.companion';

function worlds(page: Page): Locator {
	return page.locator('[data-home-worlds] svg.story-picture');
}

/** The drawings of the worlds come once the page is there: what is measured waits for them. */
async function openHome(page: Page) {
	await openPage(page, '/');
	await expect(worlds(page)).toHaveCount(WORLD_COUNT);
	await page.evaluate(() => document.fonts.ready);
}

test.describe('home page', () => {
	test('shows the title and the tagline in French', CHROMIUM_ONLY, async ({ page }) => {
		await openPage(page, '/');

		await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
		await expect(page).toHaveTitle(messages.app_name ?? '');
		await expect(page.getByRole('heading', { level: 1, name: messages.app_name })).toBeVisible();
		await expect(page.getByText(messages.home_tagline ?? '')).toBeVisible();
	});

	test(
		'tells the adults in one sentence what the game is, under the game',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await openPage(page, '/');

			const about = (messages.home_about ?? '').replace('{appName}', messages.app_name ?? '');
			await expect(page.locator('footer').getByText(about)).toBeVisible();
		}
	);

	test(
		'welcomes with the companion and draws every world, as decoration only',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await openHome(page);

			await expect(page.locator(GREETER)).toHaveCount(1);
			await expect(page.locator(GREETER)).toBeVisible();
			for (const picture of await worlds(page).all()) await expect(picture).toBeVisible();
			// Nothing of it is read out: the tagline and « Jouer » say what there is to say.
			const hidden = await page
				.locator(`${GREETER}, [data-home-worlds]`)
				.evaluateAll((all) =>
					all.map((element) => element.closest('[aria-hidden="true"]') !== null)
				);
			expect(hidden).toEqual([true, true]);
		}
	);

	test('offers « Jouer » at the first press of Tab, and the companion is glad', async ({
		page
	}) => {
		await openPage(page, '/');
		const play = page.getByRole('link', { name: messages.home_play, exact: true });
		const companion = page.locator(GREETER);
		await expect(companion).toHaveAttribute('data-mood', 'idle');

		// Like Safari by default, Playwright's WebKit leaves links out of Tab (L-105): there, « Jouer »
		// is checked to be the first thing Tab would reach, then focused directly.
		const isWebKit = page.context().browser()?.browserType().name() === 'webkit';
		if (isWebKit) {
			const first = await page.evaluate(
				() =>
					document.querySelector('a[href], button, input, select, textarea, [tabindex]')
						?.textContent
			);
			expect(first?.trim()).toBe(messages.home_play);
			await play.focus();
		} else {
			await page.keyboard.press('Tab');
		}

		await expect(play).toBeFocused();
		await expect(companion).toHaveAttribute('data-mood', 'happy');
		await play.blur();
		await expect(companion).toHaveAttribute('data-mood', 'idle');
	});

	test(
		'holds on a laptop screen without scrolling, and on a phone with « Jouer » in view',
		CHROMIUM_ONLY,
		async ({ page }) => {
			for (const screen of [LAPTOP, SHORT_LAPTOP]) {
				await page.setViewportSize(screen);
				await openHome(page);
				const sizes = await page.evaluate(() => ({
					height: document.documentElement.scrollHeight,
					screen: innerHeight
				}));
				expect(sizes.height, `${screen.width} × ${screen.height}`).toBeLessThanOrEqual(
					sizes.screen
				);
			}

			await page.setViewportSize(PHONE);
			await openHome(page);
			await expect(
				page.getByRole('link', { name: messages.home_play, exact: true })
			).toBeInViewport({
				ratio: 1
			});

			await page.setViewportSize(NARROW);
			await openHome(page);
			const extra = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			);
			expect(extra, 'nothing wider than 320 pixels').toBe(0);
		}
	);

	test('opens the game from the big Play link', CHROMIUM_ONLY, async ({ page }) => {
		await openPage(page, '/');
		const play = page.getByRole('link', { name: messages.home_play, exact: true });

		await expect(play).toHaveAttribute('href', /\/jouer$/);
		await play.click();

		await expect(page).toHaveURL(/\/jouer$/);
		await expect(
			page.getByRole('heading', { level: 1, name: messages.play_players_title })
		).toBeVisible();
	});

	test('can be played from the keyboard alone', async ({ page }) => {
		await openPage(page, '/');
		const play = page.getByRole('link', { name: messages.home_play, exact: true });

		await play.focus();
		await page.keyboard.press('Enter');

		await expect(page).toHaveURL(/\/jouer$/);
	});

	test(
		'links to the game and the pages for adults only, and to no developer page',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await openPage(page, '/');

			const paths = await linkedPaths(page);

			expect(paths).toEqual([
				'/jouer',
				'/pour-les-adultes',
				'/pour-les-professionnels',
				'/confidentialite',
				'/accessibilite',
				'/credits'
			]);
			expect(paths.filter((path) => path.startsWith('/dev'))).toEqual([]);
		}
	);

	test('requests nothing from another origin', CHROMIUM_ONLY, async ({ page, baseURL }) => {
		const expectedOrigin = new URL(baseURL ?? '').origin;
		const foreignRequests: string[] = [];
		page.on('request', (request) => {
			const url = new URL(request.url());
			if (/^https?:$/.test(url.protocol) && url.origin !== expectedOrigin) {
				foreignRequests.push(request.url());
			}
		});

		await openPage(page, '/');
		await page.evaluate(() => document.fonts.ready);

		expect(foreignRequests).toEqual([]);
	});
});

for (const reducedMotion of MOTION_PREFERENCES) {
	test.describe(`home page, motion ${reducedMotion}`, () => {
		test.use({ reducedMotion });

		for (const colorScheme of COLOR_SCHEMES) {
			test(
				`applies the requested preferences, ${colorScheme} theme`,
				CHROMIUM_ONLY,
				async ({ page }) => {
					await page.emulateMedia({ colorScheme });
					await openPage(page, '/');

					const applied = await page.evaluate(() => ({
						colorScheme: getComputedStyle(document.documentElement).colorScheme,
						reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches
					}));
					expect(applied).toEqual({ colorScheme, reducedMotion: reducedMotion === 'reduce' });
				}
			);
		}

		test(
			reducedMotion === 'reduce'
				? 'moves nothing: the companion and the postcards stay still'
				: 'gives the companion a little life: it waves, then blinks now and then',
			CHROMIUM_ONLY,
			async ({ page }) => {
				await openHome(page);

				// Calm motion: every animation ends at once (app.css). Otherwise the blink goes on.
				const running = expect.poll(() =>
					page.evaluate(
						() =>
							document.getAnimations().filter((animation) => animation.playState === 'running')
								.length
					)
				);
				if (reducedMotion === 'reduce') await running.toBe(0);
				else await running.toBeGreaterThan(0);
				const endless = await page.evaluate(
					() =>
						document
							.getAnimations()
							.filter(
								(animation) =>
									animation.playState === 'running' &&
									animation.effect?.getComputedTiming().iterations === Infinity
							).length
				);
				expect(endless).toBe(reducedMotion === 'reduce' ? 0 : 1);
			}
		);

		test('has no axe violation for WCAG A and AA, light and dark', async ({ page }) => {
			await openHome(page);

			await expectNoAxeViolation(page);
		});
	});
}
