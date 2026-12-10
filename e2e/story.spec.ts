import { expect as baseExpect, test, type Locator, type Page } from '@playwright/test';
import { voiceKey } from '../src/lib/audio/voice-key';
import { parseStory } from '../src/lib/engine/story';
import type { StarCount } from '../src/lib/engine/progression/types';
import type { Profile } from '../src/lib/state/types';
import { CHROMIUM_ONLY } from './engines';
import {
	advancedProfile,
	expectNoAxeViolation,
	installProfile,
	loadMessages,
	openPage,
	openWorld,
	readJson,
	reloadPage,
	setRewards,
	throughResult,
	throughStory,
	worldFold
} from './support';

/** WebKit is slow when two workers run at once: give the page time to react. */
const expect = baseExpect.configure({ timeout: 15_000 });

const PLAY_URL = '/jouer';
const PRESS_BUDGET = 80;
const STEP_TIMEOUT = 15_000;
const PASSED_STARS: StarCount = 3;

interface Lesson {
	id: string;
	title: string;
	/** A grand tour tells nothing: the story is that of the other lessons (ADR-075, choice 3). */
	tour?: unknown;
}

interface World {
	id: string;
	title: string;
	lessons: Lesson[];
}

const { message, templateRegex } = loadMessages();
const worlds = readJson<{ worlds: World[] }>(
	'content/fr/progression/azerty-decouverte.json'
).worlds.map((world) => ({
	...world,
	lessons: world.lessons.filter((lesson) => lesson.tour === undefined)
}));
const story = parseStory(readJson('content/fr/story/azerty-decouverte.json'));
const [DINOS, KITCHEN] = worlds as [World, World];
const [TOLD_DINOS, TOLD_KITCHEN] = story.worlds as [
	(typeof story.worlds)[number],
	(typeof story.worlds)[number]
];
const FIRST = DINOS.lessons[0] as Lesson;
const SECOND = DINOS.lessons[1] as Lesson;
const LAST_DINO = DINOS.lessons.at(-1) as Lesson;
const FIRST_KITCHEN = KITCHEN.lessons[0] as Lesson;
const GROUP_LABEL = templateRegex('ui_target_text_label');
/** The state of a story picture that tells what changed (ADR-057, proposal 19). */
const AFTER = '[data-story-phase="after"]';
const BEFORE = '[data-story-phase="before"]';
const ALL_ARTS = story.worlds.flatMap((world) => [
	world.openingArt,
	...world.lessons.map((line) => line.art),
	world.endingArt
]);

function heading(page: Page, name: string) {
	return page.getByRole('heading', { level: 1, name });
}

function button(page: Page, name: string) {
	return page.getByRole('button', { name, exact: true });
}

function continueButton(page: Page) {
	return button(page, message('play_story_continue'));
}

function told(page: Page) {
	return page.locator('main figure[data-story-moment]');
}

function groupLabel(page: Page): Locator {
	return page.locator('.target-text > .dd-visually-hidden').first();
}

function passed(lessons: readonly Lesson[]): Record<string, StarCount> {
	return Object.fromEntries(lessons.map((lesson) => [lesson.id, PASSED_STARS]));
}

async function reachMapAs(page: Page, profile: Profile) {
	await openPage(page, PLAY_URL);
	await installProfile(page, profile);
	await reloadPage(page);
	await page.getByRole('button', { name: profile.name }).click();
	await expect(heading(page, message('play_map_title'))).toBeVisible();
}

/**
 * `Shift+Tab` for what lies above the focus: Firefox leaves the page for its own interface after
 * the last element and does not come back (L-056).
 */
async function focusByTab(page: Page, target: Locator, key: 'Tab' | 'Shift+Tab' = 'Tab') {
	await expect(target).toBeVisible();
	for (let press = 0; press < PRESS_BUDGET; press++) {
		if (await target.evaluate((element) => element === document.activeElement)) return;
		await page.keyboard.press(key);
	}
	throw new Error(`The element cannot be reached with the ${key} key`);
}

async function currentGroup(page: Page): Promise<string> {
	const label = groupLabel(page);
	await expect(label).toHaveText(GROUP_LABEL);
	return GROUP_LABEL.exec((await label.textContent()) ?? '')?.groups?.['text'] ?? '';
}

/** Types every group without a mistake until the stars of the result, past what was won. */
async function typeToResult(page: Page, keyboard = false) {
	const finale = button(page, message('game_shared_finale_continue'));
	const end = button(page, message('play_result_map'));
	for (;;) {
		await page.keyboard.type(await currentGroup(page));
		const found: { over?: boolean } = {};
		await expect(async () => {
			if ((await end.isVisible()) || (await finale.isVisible())) found.over = true;
			else if ((await groupLabel(page).allTextContents()).some((text) => GROUP_LABEL.test(text)))
				found.over = false;
			expect(found.over).toBeDefined();
		}).toPass({ timeout: STEP_TIMEOUT });
		if (found.over) break;
	}
	if (await finale.isVisible()) await finale.click();
	await expect(end).toBeVisible();
	await throughResult(page, { keyboard });
}

/** The moment on screen: its picture and its sentence, then Enter on "Continue". */
async function expectToldThenContinue(page: Page, art: string, text: string, worldTitle: string) {
	await expect(told(page)).toHaveAttribute('data-art', art);
	await expect(told(page).locator(`${AFTER} [data-story-art="${art}"]`)).toBeAttached();
	await expect(told(page).getByText(text, { exact: true })).toBeVisible();
	await expect(heading(page, worldTitle)).toBeVisible();
	await expect(continueButton(page)).toBeFocused();
	await page.keyboard.press('Enter');
}

test.beforeEach(async ({ page }) => {
	await setRewards(page, 'instant');
});

test.describe('the story between two exercises', () => {
	test('opens the first world, then tells the line of the passed lesson on the way to the next, with the keyboard alone', async ({
		page
	}) => {
		await reachMapAs(page, advancedProfile({ name: 'Noa', passed: {} }));

		await focusByTab(page, page.getByRole('button', { name: FIRST.title }));
		await page.keyboard.press('Enter');
		await expectToldThenContinue(page, TOLD_DINOS.openingArt, TOLD_DINOS.opening, DINOS.title);
		await expect(heading(page, FIRST.title)).toBeVisible();

		await page.locator('button[data-proposed]').click();
		await typeToResult(page, true);
		await expect(told(page)).toHaveCount(0);

		await focusByTab(page, button(page, message('play_result_next')));
		await page.keyboard.press('Enter');
		const line = TOLD_DINOS.lessons[0];
		await expectToldThenContinue(page, line?.art ?? '', line?.line ?? '', DINOS.title);
		await expect(heading(page, SECOND.title)).toBeVisible();
	});

	test(
		'tells nothing more when a passed lesson is played again',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, advancedProfile({ name: 'Eli', passed: passed([FIRST]) }));
			await page.getByRole('button', { name: FIRST.title }).click();
			await expect(heading(page, FIRST.title)).toBeVisible();
			await expect(told(page)).toHaveCount(0);

			await page.locator('button[data-proposed]').click();
			await typeToResult(page);
			await button(page, message('play_result_map')).click();
			await expect(heading(page, message('play_map_title'))).toBeVisible();
		}
	);

	test(
		'ends a world and opens the next one, after the line of its last lesson',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const before = DINOS.lessons.slice(0, -1);
			await reachMapAs(page, advancedProfile({ name: 'Sacha', passed: passed(before) }));
			await page.getByRole('button', { name: LAST_DINO.title }).click();
			await expect(heading(page, LAST_DINO.title)).toBeVisible();
			await page.locator('button[data-proposed]').click();
			await typeToResult(page);

			await button(page, message('play_result_next')).click();
			const line = TOLD_DINOS.lessons.at(-1);
			await expectToldThenContinue(page, line?.art ?? '', line?.line ?? '', DINOS.title);
			await expectToldThenContinue(page, TOLD_DINOS.endingArt, TOLD_DINOS.ending, DINOS.title);
			await expectToldThenContinue(
				page,
				TOLD_KITCHEN.openingArt,
				TOLD_KITCHEN.opening,
				KITCHEN.title
			);
			await expect(heading(page, FIRST_KITCHEN.title)).toBeVisible();
		}
	);

	// ADR-051: a button goes where it says; the line won waits in the notebook.
	test(
		'goes straight to a replay and to the map, without telling the line first',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, advancedProfile({ name: 'Ilan', passed: {} }));
			await page.getByRole('button', { name: FIRST.title }).click();
			await throughStory(page, heading(page, FIRST.title));
			await page.locator('button[data-proposed]').click();
			await typeToResult(page);

			await page.locator('[data-result-replay]').click();
			await expect(groupLabel(page)).toHaveText(GROUP_LABEL);
			await expect(told(page)).toHaveCount(0);
			await typeToResult(page);

			await button(page, message('play_result_map')).click();
			await expect(heading(page, message('play_map_title'))).toBeVisible();
			await expect(told(page)).toHaveCount(0);

			await button(page, message('play_story_so_far_open')).click();
			await expect(
				page.locator(`[data-story-art="${TOLD_DINOS.lessons[0]?.art ?? ''}"]`).first()
			).toBeAttached();
		}
	);

	// One more play to tame the new keys is often proposed first: the line won is not lost to it.
	test(
		'tells the line won on the way to the next lesson, after one more play of the lesson',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, advancedProfile({ name: 'Yan', passed: {} }));
			await page.getByRole('button', { name: FIRST.title }).click();
			await throughStory(page, heading(page, FIRST.title));
			await page.locator('button[data-proposed]').click();
			await typeToResult(page);

			await page.locator('[data-result-replay]').click();
			await expect(groupLabel(page)).toHaveText(GROUP_LABEL);
			await expect(told(page)).toHaveCount(0);
			await typeToResult(page);

			await button(page, message('play_result_next')).click();
			const line = TOLD_DINOS.lessons[0];
			await expect(told(page)).toHaveAttribute('data-art', line?.art ?? '');
			await expect(told(page).getByText(line?.line ?? '', { exact: true })).toBeVisible();
			await continueButton(page).click();
			await expect(heading(page, SECOND.title)).toBeVisible();
		}
	);

	test(
		'opens a world once per visit, even when the child goes back to the map',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, advancedProfile({ name: 'Lune', passed: {} }));
			await page.getByRole('button', { name: FIRST.title }).click();
			await expect(told(page)).toHaveAttribute('data-art', TOLD_DINOS.openingArt);
			await continueButton(page).click();
			await expect(heading(page, FIRST.title)).toBeVisible();

			await button(page, message('play_intro_back')).click();
			await page.getByRole('button', { name: FIRST.title }).click();
			await expect(heading(page, FIRST.title)).toBeVisible();
			await expect(told(page)).toHaveCount(0);
		}
	);
});

test.describe('the story said by the recorded voice', () => {
	test('says the opening of the first world as it appears, and offers to hear it again', async ({
		page
	}) => {
		// The voice is played by an audio element: what the page plays is noted, not what the network
		// carries. The WebKit of Playwright for Windows plays nothing and asks for no file (Q-06).
		await page.addInitScript(() => {
			const played: string[] = [];
			class NotedAudio extends EventTarget {
				src: string;
				constructor(src = '') {
					super();
					this.src = src;
				}
				play() {
					played.push(this.src);
					return Promise.resolve();
				}
				pause() {}
			}
			Object.assign(window, { Audio: NotedAudio, playedSounds: played });
		});
		const played = () =>
			page.evaluate(() => (window as unknown as { playedSounds: string[] }).playedSounds);
		const child = advancedProfile({ name: 'Iris', passed: {} });
		await reachMapAs(page, { ...child, settings: { ...child.settings, voiceEnabled: true } });
		await page.getByRole('button', { name: FIRST.title }).click();

		await expect(told(page)).toHaveAttribute('data-art', TOLD_DINOS.openingArt);
		const listen = new RegExp(`^(${message('ui_listen_start')}|${message('ui_listen_stop')})$`);
		await expect(told(page).getByRole('button', { name: listen })).toBeVisible();
		await expect
			.poll(async () => (await played()).some((url) => url.includes(voiceKey(TOLD_DINOS.opening))))
			.toBe(true);
	});
});

test.describe('the story so far', () => {
	test(
		'shows a new child an empty notebook, and goes back to the map',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, advancedProfile({ name: 'Lior', passed: {} }));
			await button(page, message('play_story_so_far_open')).click();
			await expect(heading(page, message('play_story_so_far_title'))).toBeVisible();
			await expect(page.getByText(message('play_story_so_far_empty'))).toBeVisible();
			await button(page, message('play_story_so_far_back')).click();
			await expect(heading(page, message('play_map_title'))).toBeVisible();
		}
	);

	test('tells a child who passed lessons before the story what they already won, with the keyboard alone', async ({
		page
	}) => {
		await reachMapAs(
			page,
			advancedProfile({ name: 'Maé', passed: passed([...DINOS.lessons, FIRST_KITCHEN]) })
		);
		// The map opens with the focus on the proposed lesson, below the button of the story.
		await focusByTab(page, button(page, message('play_story_so_far_open')), 'Shift+Tab');
		await page.keyboard.press('Enter');
		await expect(heading(page, message('play_story_so_far_title'))).toBeVisible();

		const pages = page.locator('main section[aria-labelledby^="story-page-"]');
		await expect(pages).toHaveCount(2);
		await expect(pages.nth(0)).toHaveAccessibleName(DINOS.title);
		await expect(pages.nth(1)).toHaveAccessibleName(KITCHEN.title);
		await expect(pages.nth(1).getByRole('heading', { level: 2 })).toHaveText(KITCHEN.title);
		// The world finished is folded on arrival (audit E-19): opened with Enter on its line.
		await expect(page.getByText(TOLD_DINOS.ending, { exact: true })).toHaveCount(0);
		await focusByTab(page, worldFold(page, DINOS.id));
		await page.keyboard.press('Enter');
		await expect(worldFold(page, DINOS.id)).toHaveAttribute('aria-expanded', 'true');
		const arts = await page
			.locator('main li[data-art]')
			.evaluateAll((items) => items.map((item) => item.getAttribute('data-art')));
		expect(arts).toEqual([
			TOLD_DINOS.openingArt,
			...TOLD_DINOS.lessons.map((line) => line.art),
			TOLD_DINOS.endingArt,
			TOLD_KITCHEN.openingArt,
			TOLD_KITCHEN.lessons[0]?.art
		]);
		await expect(page.getByText(TOLD_DINOS.ending, { exact: true })).toBeVisible();
		await expect(page.getByText(TOLD_KITCHEN.ending, { exact: true })).toHaveCount(0);

		await focusByTab(page, button(page, message('play_story_so_far_back')).first(), 'Shift+Tab');
		await page.keyboard.press('Enter');
		await expect(heading(page, message('play_map_title'))).toBeVisible();
	});
});

test.describe('the story pages for developers', CHROMIUM_ONLY, () => {
	// Every picture of the story twice, on one page of several megabytes: long to draw.
	test.beforeEach(() => {
		test.slow();
	});

	test('draws every picture of the story', async ({ page }) => {
		await openPage(page, '/dev/recit');
		const moments = story.worlds.flatMap((world) => [
			world.openingArt,
			...world.lessons.map((line) => line.art),
			world.endingArt
		]);
		await expect(page.locator('li[data-art]')).toHaveCount(moments.length);
		for (const art of moments) {
			const states = page.locator(`li[data-art="${art}"] [data-states]`);
			await expect(states.locator(`${BEFORE} [data-story-art="${art}"]`)).toBeAttached();
			await expect(states.locator(`${AFTER} [data-story-art="${art}"]`)).toBeAttached();
		}
	});

	test('draws a before that differs from its after, for every picture', async ({ page }) => {
		await openPage(page, '/dev/recit');
		await expect(page.locator('li[data-art]').first()).toBeVisible();
		const same = await page.locator('li[data-art]').evaluateAll((items) =>
			items.flatMap((item) => {
				// Clip paths and gradients are named after each drawing: only the drawing is compared.
				const drawn = (phase: string) =>
					(item.querySelector(`[data-states] [data-story-phase="${phase}"]`)?.innerHTML ?? '')
						.replace(/id="[^"]*"/g, '')
						.replace(/url\(#[^)]*\)/g, '');
				return drawn('before') === drawn('after') ? [item.getAttribute('data-art')] : [];
			})
		);
		expect(same).toEqual([]);
	});
});

test.describe('the two states of a story picture', CHROMIUM_ONLY, () => {
	test('shows before, then fades to after on the screen of the story', async ({ page }) => {
		await reachMapAs(page, advancedProfile({ name: 'Nour', passed: {} }));
		await page.getByRole('button', { name: FIRST.title }).click();
		const picture = told(page).locator('svg.story-picture');
		await expect(
			picture.locator(`${BEFORE} [data-story-art="${TOLD_DINOS.openingArt}"]`)
		).toBeAttached();
		const change = picture.locator(`${AFTER}[data-story-change]`);
		await expect(change).toBeAttached();

		// The fade, read from the animation itself: at its start only `before` shows, at its end `after`.
		const start = await change.evaluate((element) => {
			const [fade] = element.getAnimations();
			if (fade === undefined) return null;
			fade.pause();
			fade.currentTime = 0;
			const opacity = getComputedStyle(element).opacity;
			const delay = fade.effect?.getComputedTiming().delay ?? 0;
			fade.play();
			return { opacity, delay };
		});
		expect(start?.opacity).toBe('0');
		expect(start?.delay).toBeGreaterThan(0);
		await expect
			.poll(() => change.evaluate((element) => getComputedStyle(element).opacity))
			.toBe('1');
	});

	test('shows after at once in calm motion', async ({ page }) => {
		const child = advancedProfile({ name: 'Paz', passed: {} });
		await reachMapAs(page, { ...child, settings: { ...child.settings, motion: 'reduced' } });
		await page.getByRole('button', { name: FIRST.title }).click();
		const picture = told(page).locator('svg.story-picture');
		await expect(
			picture.locator(`${AFTER} [data-story-art="${TOLD_DINOS.openingArt}"]`)
		).toBeAttached();
		await expect(picture.locator(BEFORE)).toHaveCount(0);
		await expect(picture.locator('[data-story-change]')).toHaveCount(0);
		await expect(picture.locator(AFTER)).toHaveCSS('opacity', '1');
	});

	test('shows after alone in the story so far', async ({ page }) => {
		await reachMapAs(page, advancedProfile({ name: 'Ezra', passed: passed([FIRST]) }));
		await button(page, message('play_story_so_far_open')).click();
		const items = page.locator('main li[data-art]');
		await expect(items).toHaveCount(2);
		await expect(items.locator(AFTER)).toHaveCount(2);
		await expect(items.locator(BEFORE)).toHaveCount(0);
		await expect(items.locator('[data-story-change]')).toHaveCount(0);
	});
});

test.describe('the story, light and dark themes', () => {
	test('has no axe violation on a moment of the story and on the story so far', async ({
		page
	}) => {
		await reachMapAs(page, advancedProfile({ name: 'Axel', passed: passed(DINOS.lessons) }));
		await button(page, message('play_story_so_far_open')).click();
		// The world finished is folded (audit E-19): audited folded, then open.
		await expect(worldFold(page, DINOS.id)).toHaveAttribute('aria-expanded', 'false');
		await expectNoAxeViolation(page);
		await openWorld(page, DINOS.id);
		await expect(page.locator('main li[data-art]')).toHaveCount(DINOS.lessons.length + 2);
		await expectNoAxeViolation(page);

		await button(page, message('play_story_so_far_back')).first().click();
		await page.getByRole('button', { name: FIRST_KITCHEN.title }).click();
		await expect(told(page)).toHaveAttribute('data-art', TOLD_KITCHEN.openingArt);
		await expect(continueButton(page)).toBeFocused();
		await expectNoAxeViolation(page);
	});

	test('has no axe violation on the trial page of the story pictures', async ({ page }) => {
		// A page of several megabytes, audited in both themes.
		test.slow();
		await openPage(page, '/dev/recit');
		await expect(page.locator('li[data-art] [data-states]')).toHaveCount(ALL_ARTS.length);
		await expectNoAxeViolation(page);
	});
});
