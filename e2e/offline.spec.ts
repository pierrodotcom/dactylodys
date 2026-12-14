import {
	expect as baseExpect,
	test,
	type BrowserContext,
	type Locator,
	type Page
} from '@playwright/test';
import { cacheName } from '../src/lib/offline/cache-plan';
import { fingerprint } from '../tools/lib/static-fingerprints.js';
import { CHROMIUM_ONLY } from './engines';
import { serveOwnSite, type HostCaching, type OwnSite } from './own-site';
import {
	answerCheckKey,
	expectNoAxeViolation,
	keyboardCheckKeys,
	loadMessages,
	openPage,
	readJson,
	setRewards,
	throughResult,
	throughStory
} from './support';

/** WebKit is slow when two workers run at once: give the page time to react. */
const expect = baseExpect.configure({ timeout: 15_000 });

const PLAYER_NAME = 'Mini';
const STEP_TIMEOUT = 15_000;
const IPHONE_USER_AGENT =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
/** Every page of the game, which must open without a connection. */
const PAGES = [
	'/',
	'/jouer',
	'/adulte',
	'/pour-les-adultes',
	'/pour-les-professionnels',
	'/confidentialite',
	'/accessibilite',
	'/credits'
];
/** The trial pages are tools: none is downloaded for playing offline (ADR-075). */
const TRIAL_PAGES = ['/dev/traces', '/dev/voix', '/dev/ui', '/dev/compagnon'];
/** Written into what a simulated new version changes, to tell it from the previous one. */
const NEXT_MARK = 'dactylodys-e2e-next-version';
/** A page the new version changes. */
const CHANGED_PAGE = '/credits';
/** Files a version keeps that are neither pages nor voices. */
const OTHER_STATIC = /^\/(icons\/|manifest\.webmanifest|ATTRIBUTIONS\.md)/;

const { message, templateRegex } = loadMessages();
const GROUP_LABEL = templateRegex('ui_target_text_label');
const progression = readJson<{ worlds: { lessons: { id: string; title: string }[] }[] }>(
	'content/fr/progression/azerty-decouverte.json'
);
const FIRST = progression.worlds[0]?.lessons[0] as { id: string; title: string };
const CHECK_KEYS = keyboardCheckKeys();
const gateNumbers = readJson<{ numbers: { value: number; words: string }[] }>(
	'content/fr/adult/gate-numbers.json'
).numbers;

function heading(page: Page, name: string) {
	return page.getByRole('heading', { level: 1, name });
}

function button(page: Page, name: string) {
	return page.getByRole('button', { name, exact: true });
}

function groupLabel(page: Page): Locator {
	return page.locator('.target-text > .dd-visually-hidden').first();
}

/** The first visit: the service worker has taken the page and the whole site is in its cache. */
async function visitOnce(page: Page, url = '/') {
	await openPage(page, url);
	await page.evaluate(() => navigator.serviceWorker.ready);
	await expect
		.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
		.toBe(true);
}

async function goOffline(context: BrowserContext) {
	await context.setOffline(true);
}

/** The names of the caches of the origin, as the page sees them. */
function cacheNames(page: Page): Promise<string[]> {
	return page.evaluate(() => caches.keys());
}

/**
 * Has the browser look for a worker, as it does at each visit, then waits for the worker of this
 * installation to settle: `redundant` when the installation failed; otherwise `installed` for a new
 * version (it waits for the tabs of the old one to close), `activated` for the first worker.
 */
function settleWorker(page: Page, how: 'new version' | 'first worker'): Promise<string> {
	return page.evaluate(async (way) => {
		const registration =
			way === 'first worker'
				? await navigator.serviceWorker.register('./service-worker.js')
				: await navigator.serviceWorker.getRegistration();
		if (way === 'new version') await registration?.update();
		const worker = registration?.installing ?? registration?.waiting ?? registration?.active;
		if (!worker) return 'none';
		const settled = ['redundant', way === 'new version' ? 'installed' : 'activated'];
		return new Promise<string>((resolve) => {
			const done = () => {
				if (settled.includes(worker.state)) resolve(worker.state);
			};
			worker.addEventListener('statechange', done);
			done();
		});
	}, how);
}

/**
 * Publishes a new version on the server: a new worker, a page changed, and one voice recorded again
 * under the same name, with its new fingerprint in the worker. Everything else is the same.
 */
function publishNextVersion(site: OwnSite) {
	const { version } = JSON.parse(site.read('/_app/version.json').toString()) as { version: string };
	const voices = JSON.parse(site.read('/voice/fr/manifest.json').toString()) as {
		clips: Record<string, { file: string }>;
	};
	const voice = `/voice/fr/${Object.values(voices.clips)[0]?.file ?? ''}`;
	const before = site.read(voice);
	const after = Buffer.concat([before, Buffer.from(NEXT_MARK)]);
	const worker = site.read('/service-worker.js').toString();
	// Each must be found once, or the simulated version would not be the one described.
	expect(worker.split(version)).toHaveLength(2);
	expect(worker.split(fingerprint(before))).toHaveLength(2);
	const nextVersion = `${version}-next`;
	site.replace(
		'/service-worker.js',
		Buffer.from(
			worker.replace(version, nextVersion).replace(fingerprint(before), fingerprint(after))
		)
	);
	site.replace(voice, after);
	const page = site.read(CHANGED_PAGE).toString();
	site.replace(CHANGED_PAGE, Buffer.from(page.replace('</body>', `<!-- ${NEXT_MARK} --></body>`)));
	return { cache: cacheName(nextVersion), voice, voiceBytes: after.length };
}

async function passGate(page: Page) {
	const words = (await page.locator('[data-gate-words]').textContent())?.trim();
	const asked = gateNumbers.find((entry) => entry.words === words);
	if (!asked) throw new Error(`unknown gate number: ${words}`);
	await page.getByLabel(message('adult_gate_answer_label')).fill(String(asked.value));
	await button(page, message('adult_gate_enter')).click();
	await expect(page.locator('[data-adult-home]')).toBeVisible();
}

async function adultHome(page: Page) {
	await openPage(page, '/adulte');
	await passGate(page);
}

async function typeLessonToResult(page: Page) {
	for (;;) {
		const label = groupLabel(page);
		await expect(label).toHaveText(GROUP_LABEL);
		const group = GROUP_LABEL.exec((await label.textContent()) ?? '')?.groups?.['text'] ?? '';
		await page.keyboard.type(group);
		const over = button(page, message('play_result_map'));
		const finale = button(page, message('game_shared_finale_continue'));
		await expect(async () => {
			const ended = (await over.isVisible()) || (await finale.isVisible());
			const next = (await groupLabel(page).allTextContents()).some((text) =>
				GROUP_LABEL.test(text)
			);
			expect(ended || next).toBe(true);
		}).toPass({ timeout: STEP_TIMEOUT });
		if (await finale.isVisible()) await finale.click();
		if (await over.isVisible()) return;
	}
}

test.describe('offline', () => {
	test.use({ serviceWorkers: 'allow' });

	test.beforeEach(async ({ page }) => {
		await setRewards(page, 'instant');
	});

	test('plays a whole lesson without a connection after one visit', async ({ page, context }) => {
		test.slow();
		await visitOnce(page);
		await goOffline(context);

		await page.reload();
		await expect(page.getByRole('link', { name: message('home_play'), exact: true })).toBeVisible();
		await page.getByRole('link', { name: message('home_play'), exact: true }).click();
		await expect(page).toHaveURL(/\/jouer$/);
		await expect(heading(page, message('play_players_title'))).toBeVisible();

		await button(page, message('play_new_player')).click();
		await page.getByLabel(message('play_new_label')).fill(PLAYER_NAME);
		await button(page, message('play_new_submit')).click();
		await button(page, message('play_check_continue')).click();
		for (const key of CHECK_KEYS) {
			await expect(heading(page, message('play_check_prompt', { key: key.label }))).toBeVisible();
			await answerCheckKey(page, key, 'same');
		}
		await button(page, message('play_check_continue')).click();
		await expect(heading(page, message('play_map_title'))).toBeVisible();

		await page.getByRole('button', { name: FIRST.title }).click();
		await throughStory(page, heading(page, FIRST.title));
		await page.locator('button[data-proposed]').click();
		await typeLessonToResult(page);
		await throughResult(page);
		await expect(heading(page, message('play_result_headline_3'))).toBeVisible();
	});

	test('opens every page of the site without a connection', async ({ page, context }) => {
		await visitOnce(page);
		await goOffline(context);
		for (const path of PAGES) {
			const response = await page.goto(path);
			expect(response?.status(), path).toBe(200);
			await expect(page.locator('h1').first(), path).toBeVisible();
		}
	});

	test('keeps the voices and answers the pieces of a sound that browsers ask for', async ({
		page,
		context
	}) => {
		await visitOnce(page);
		await goOffline(context);
		const result = await page.evaluate(async () => {
			const manifestResponse = await fetch('voice/fr/manifest.json');
			const manifest = (await manifestResponse.json()) as {
				clips: Record<string, { file: string }>;
			};
			const file = Object.values(manifest.clips)[0]?.file ?? '';
			const whole = await fetch(`voice/fr/${file}`);
			const piece = await fetch(`voice/fr/${file}`, { headers: { Range: 'bytes=0-9' } });
			return {
				manifest: manifestResponse.status,
				whole: whole.status,
				piece: piece.status,
				pieceLength: (await piece.arrayBuffer()).byteLength
			};
		});
		expect(result).toEqual({ manifest: 200, whole: 200, piece: 206, pieceLength: 10 });
	});

	test('keeps nothing that comes from another site', async ({ page, baseURL }) => {
		await visitOnce(page);
		const foreign = await page.evaluate(
			async (origin) => {
				const urls: string[] = [];
				for (const name of await caches.keys()) {
					for (const request of await (await caches.open(name)).keys()) {
						if (new URL(request.url).origin !== origin) urls.push(request.url);
					}
				}
				return urls;
			},
			new URL(baseURL ?? '').origin
		);
		expect(foreign).toEqual([]);
	});

	test('keeps no trial page of /dev, which still opens with a connection', async ({ page }) => {
		// The worker downloads the whole game before it is ready: long on a busy machine.
		test.slow();
		await visitOnce(page);
		const kept = await page.evaluate(async () => {
			const paths: string[] = [];
			for (const name of await caches.keys()) {
				for (const request of await (await caches.open(name)).keys()) {
					paths.push(new URL(request.url).pathname);
				}
			}
			return paths;
		});
		expect(kept).toContain('/credits');
		expect(kept.filter((path) => path.startsWith('/dev'))).toEqual([]);

		for (const path of TRIAL_PAGES) {
			const response = await page.goto(path);
			expect(response?.status(), path).toBe(200);
			await expect(page.locator('h1').first(), path).toBeVisible();
		}
	});
});

// The site is served by the test itself, which publishes a new version or breaks the network under
// the browser (`own-site.ts`); the HTTP cache is set as a host leaves it: ten minutes of freshness
// right after a visit, nothing fresh once they are over.
test.describe('a new version and an unstable network', () => {
	test.use({ serviceWorkers: 'allow' });

	let opened: OwnSite | undefined;
	test.afterEach(async () => {
		await opened?.close();
		opened = undefined;
	});
	async function openSite(caching: HostCaching): Promise<OwnSite> {
		opened = await serveOwnSite(caching);
		return opened;
	}

	for (const caching of ['no-cache', 'max-age=600'] as const) {
		test(`downloads only what changed and serves nothing out of date offline, HTTP cache ${caching}`, async ({
			page,
			context
		}) => {
			test.slow();
			const site = await openSite(caching);
			await visitOnce(page, `${site.origin}/`);
			const next = publishNextVersion(site);
			site.forget();
			expect(await settleWorker(page, 'new version')).toBe('installed');

			const asked = site.served().map((file) => file.path);
			const bytes = site.served().reduce((total, file) => total + file.bytes, 0);
			test.info().annotations.push({ type: 'bytes of the update', description: String(bytes) });
			expect(asked.filter((path) => path.startsWith('/_app/immutable/'))).toEqual([]);
			expect(asked.filter((path) => path.startsWith('/voice/'))).toEqual([next.voice]);
			expect(asked.filter((path) => OTHER_STATIC.test(path))).toEqual([]);
			expect(asked).toEqual(expect.arrayContaining(PAGES));

			// The open tab keeps the old version; the next opening gets the new one, whole.
			await page.close();
			const reopened = await context.newPage();
			await expect(async () => {
				await openPage(reopened, `${site.origin}/`);
				expect(await cacheNames(reopened)).toEqual([next.cache]);
			}).toPass({ timeout: STEP_TIMEOUT });
			await goOffline(context);
			const kept = await reopened.evaluate(
				async ({ page, voice }) => ({
					page: await (await fetch(page)).text(),
					voiceBytes: (await (await fetch(voice)).arrayBuffer()).byteLength
				}),
				{ page: CHANGED_PAGE, voice: next.voice }
			);
			expect(kept.page).toContain(NEXT_MARK);
			expect(kept.voiceBytes).toBe(next.voiceBytes);
			for (const path of PAGES) {
				const response = await reopened.goto(`${site.origin}${path}`);
				expect(response?.status(), path).toBe(200);
				await expect(reopened.locator('h1').first(), path).toBeVisible();
			}
		});
	}

	test('is not ready after a failed installation, and the next visit downloads only what was missing', async ({
		page,
		context
	}) => {
		test.slow();
		const site = await openSite('no-cache');
		site.fail(CHANGED_PAGE);
		// The WebKit of Playwright keeps the caches of a test in memory only: when the failed worker
		// stops, a cache that no page holds loses its entries. The page holds the cache of the version
		// from its start, before the worker is registered, so that the test sees what the worker kept.
		const { version } = JSON.parse(site.read('/_app/version.json').toString()) as {
			version: string;
		};
		await page.addInitScript((name) => {
			void caches.open(name).then((cache) => {
				Object.assign(window, { heldCache: cache });
			});
		}, cacheName(version));
		await openPage(page, `${site.origin}/`);
		expect(await settleWorker(page, 'first worker')).toBe('redundant');
		expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
		const got = site.served().filter((file) => file.status === 200);
		expect(got.some((file) => file.path.startsWith('/_app/immutable/'))).toBe(true);

		site.heal(CHANGED_PAGE);
		site.forget();
		expect(await settleWorker(page, 'first worker')).toBe('activated');
		// Only the worker itself and the page that failed are asked for again.
		const asked = site.served().map((file) => file.path);
		expect(asked).toContain(CHANGED_PAGE);
		const askedAgain = asked.filter((path) => got.some((file) => file.path === path));
		expect(askedAgain.filter((path) => path !== '/service-worker.js')).toEqual([]);

		await expect
			.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
			.toBe(true);
		await goOffline(context);
		const response = await page.goto(`${site.origin}${CHANGED_PAGE}`);
		expect(response?.status()).toBe(200);
		await expect(page.locator('h1').first()).toBeVisible();
	});
});

// The offer of the browser is simulated: what is tested is what the pages do with it.
test.describe('installation', CHROMIUM_ONLY, () => {
	test('serves a manifest named after app_name with icons that exist', async ({
		page,
		request
	}) => {
		await openPage(page, '/');
		const link = page.locator('link[rel="manifest"]');
		await expect(link).toHaveCount(1);
		const href = await link.getAttribute('href');
		const response = await page.request.get(new URL(href ?? '', page.url()).href);
		expect(response.status()).toBe(200);
		expect(response.headers()['content-type']).toMatch(/json/);

		const manifest = (await response.json()) as {
			name: string;
			short_name: string;
			display: string;
			start_url: string;
			icons: { src: string; sizes: string; purpose: string }[];
		};
		expect(manifest.name).toBe(message('app_name'));
		expect(manifest.short_name).toBe(message('app_name'));
		expect(manifest.display).toBe('standalone');
		expect(new URL(manifest.start_url, response.url()).href).toBe(new URL('./', page.url()).href);
		expect(manifest.icons.map((icon) => `${icon.sizes} ${icon.purpose}`)).toEqual([
			'192x192 any',
			'512x512 any',
			'512x512 maskable'
		]);
		const icons = [
			...manifest.icons.map((icon) => new URL(icon.src, response.url()).href),
			new URL(
				(await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')) ?? '',
				page.url()
			).href
		];
		for (const icon of icons) {
			const answer = await request.get(icon);
			expect(answer.status(), icon).toBe(200);
			expect(answer.headers()['content-type'], icon).toBe('image/png');
		}
		await expect(page.locator('meta[name="theme-color"]')).toHaveCount(2);
	});

	test('shows nothing about installing on the child side', async ({ page }) => {
		await openPage(page, '/jouer');
		await expect(page.getByText(message('adult_install_title'))).toHaveCount(0);
		await expect(button(page, message('adult_install_button'))).toHaveCount(0);
	});

	test('says it cannot install from a browser that offers no installation', async ({ page }) => {
		await adultHome(page);
		await expect(
			page.getByRole('heading', { level: 2, name: message('adult_install_title') })
		).toBeVisible();
		await expect(page.locator('[data-install-answer]')).toHaveText(message('adult_install_other'));
		await expect(button(page, message('adult_install_button'))).toHaveCount(0);
	});

	test('offers the button when the browser sends its installation offer, and starts it by keyboard', async ({
		page
	}) => {
		await adultHome(page);
		await page.evaluate(() => {
			const offer = new Event('beforeinstallprompt', { cancelable: true });
			Object.assign(offer, {
				prompt: () => Promise.resolve(),
				userChoice: Promise.resolve({ outcome: 'accepted' })
			});
			window.dispatchEvent(offer);
			(window as unknown as { offerSeen: boolean }).offerSeen = offer.defaultPrevented;
		});
		expect(await page.evaluate(() => (window as unknown as { offerSeen: boolean }).offerSeen)).toBe(
			true
		);
		const install = button(page, message('adult_install_button'));
		await expect(install).toBeVisible();
		const box = await install.boundingBox();
		expect(box?.height ?? 0).toBeGreaterThanOrEqual(48);

		await install.focus();
		await page.keyboard.press('Enter');
		await expect(page.locator('[data-install-answer]')).toHaveText(
			message('adult_install_started')
		);
		await expect(install).toHaveCount(0);
	});

	test('keeps an offer sent before the adult space was opened', async ({ page }) => {
		await openPage(page, '/jouer');
		await page.evaluate(() => {
			const offer = new Event('beforeinstallprompt', { cancelable: true });
			Object.assign(offer, {
				prompt: () => Promise.resolve(),
				userChoice: Promise.resolve({ outcome: 'dismissed' })
			});
			window.dispatchEvent(offer);
		});
		await page.locator('[data-adult-entry]').click();
		await passGate(page);
		await button(page, message('adult_install_button')).click();
		await expect(page.locator('[data-install-answer]')).toHaveText(
			message('adult_install_declined')
		);
	});

	test('says it is installed once the browser reports the installation', async ({ page }) => {
		await adultHome(page);
		await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
		await expect(page.locator('[data-install-answer]')).toHaveText(
			message('adult_install_done', { appName: message('app_name') })
		);
	});

	test.describe('on an iPhone', () => {
		test.use({ userAgent: IPHONE_USER_AGENT });

		test('explains the Share menu, which is the only way there', async ({ page }) => {
			await adultHome(page);
			await expect(page.locator('[data-install-answer]')).toHaveText(message('adult_install_ios'));
			await expect(button(page, message('adult_install_button'))).toHaveCount(0);
		});
	});

	test('has no axe violation on the adult home with the installation offered, light and dark', async ({
		page
	}) => {
		await adultHome(page);
		await page.evaluate(() => {
			const offer = new Event('beforeinstallprompt', { cancelable: true });
			Object.assign(offer, {
				prompt: () => Promise.resolve(),
				userChoice: Promise.resolve({ outcome: 'accepted' })
			});
			window.dispatchEvent(offer);
		});
		await expect(button(page, message('adult_install_button'))).toBeVisible();
		await expectNoAxeViolation(page);
	});
});
