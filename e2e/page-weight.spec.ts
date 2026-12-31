import { expect, test } from '@playwright/test';
import { CHROMIUM_ONLY } from './engines';
import { loadMessages, openPage } from './support';

/*
 * What a page fetches before it shows anything (audit N-05): the files its HTML names. The screens
 * and the drawings met later are fetched once the child looks at the first one. A page that grows
 * past its limit needs a look at what it imports, before the limit is raised.
 */
const KILOBYTE = 1000;
/** Kilobytes of JavaScript, not compressed. The styles are all named at once by SvelteKit. */
const HEAVIEST = { '/': 300, '/jouer': 750 } as const;
const FILE = /_app\/immutable\/[\w./-]+\.(?:js|css)/g;
const LATER_FILES = '**/_app/immutable/**';
const { message } = loadMessages();

for (const [path, limit] of Object.entries(HEAVIEST)) {
	test(
		`opens ${path} with less than ${limit} kB of JavaScript`,
		CHROMIUM_ONLY,
		async ({ request }) => {
			const html = await (await request.get(path)).text();
			const files = [...new Set(html.match(FILE))].filter((file) => file.endsWith('.js'));
			expect(files.length).toBeGreaterThan(0);
			let bytes = 0;
			for (const file of files) bytes += (await (await request.get(`/${file}`)).body()).length;
			expect(bytes / KILOBYTE).toBeLessThan(limit);
		}
	);
}

test(
	'says that a screen could not be fetched, and gives the way back',
	CHROMIUM_ONLY,
	async ({ page }) => {
		// The clock stands still: the page does not fetch the screens in advance.
		await page.clock.install({ time: 0 });
		await page.clock.pauseAt(1000);
		await openPage(page, '/jouer');
		await expect(page.getByRole('heading', { name: message('play_players_title') })).toBeVisible();
		await page.route(LATER_FILES, (route) => route.abort());
		await page.getByRole('button', { name: message('play_new_player') }).click();
		await expect(page.getByRole('heading', { name: message('play_error_load') })).toBeVisible();

		await page.unroute(LATER_FILES);
		await page.getByRole('button', { name: message('play_help_back') }).click();
		await expect(page.getByRole('heading', { name: message('play_players_title') })).toBeVisible();
		await page.getByRole('button', { name: message('play_new_player') }).click();
		await expect(page.getByRole('heading', { name: message('play_new_title') })).toBeVisible();
	}
);
