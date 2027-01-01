import { expect as baseExpect, test, type Locator, type Page } from '@playwright/test';
import { parseRewardCatalogue, type RewardDefinition } from '../src/lib/engine/rewards';
import type { StarCount } from '../src/lib/engine/progression/types';
import {
	withAdultWords,
	withCompanion,
	withEarnedRewards,
	withProgress
} from '../src/lib/state/profile';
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
	storedRecord,
	throughStory,
	type StoredFormat
} from './support';

/** WebKit is slow when two workers run at once: give the page time to react. */
const expect = baseExpect.configure({ timeout: 15_000 });

const PLAY_URL = '/jouer';
const PRESS_BUDGET = 80;
const STEP_TIMEOUT = 15_000;
const PASSED_STARS: StarCount = 3;
const COMPANION_NAME = 'Pistache';
/** Recent keystrokes of a key that became hard again: half of them wrong. */
const FRAGILE = { attempts: 10, errors: 5 } as const;

interface Lesson {
	id: string;
	title: string;
	newChars: string[];
	tour?: unknown;
}

interface World {
	id: string;
	lessons: Lesson[];
}

const { message, templateRegex } = loadMessages();
// The lessons that give an item: a grand tour gives a stamp, once mastered (ADR-075, choice 3).
const worlds = readJson<{ worlds: World[] }>(
	'content/fr/progression/azerty-decouverte.json'
).worlds.map((world) => ({
	...world,
	lessons: world.lessons.filter((lesson) => lesson.tour === undefined)
}));
const catalogue = parseRewardCatalogue(readJson('content/fr/rewards/azerty-decouverte.json'));
const firstWorld = worlds[0] ?? { id: '', lessons: [] };
const [FIRST, SECOND] = firstWorld.lessons as [Lesson, Lesson];
const FRAGILE_KEY = FIRST.newChars[0] ?? '';

function itemOf(lessonId: string): RewardDefinition {
	const item = catalogue.rewards.find(
		(reward) =>
			reward.kind === 'item' &&
			reward.condition.kind === 'lesson-passed' &&
			reward.condition.lessonId === lessonId
	);
	if (!item) throw new Error(`No item for ${lessonId}`);
	return item;
}

const NECKLACE = itemOf(FIRST.id);
const SECOND_ITEM = itemOf(SECOND.id);
const FIRST_WORLD_SKILL = catalogue.rewards.find(
	(reward) =>
		reward.kind === 'skill' &&
		reward.condition.kind === 'world-passed' &&
		reward.condition.worldId === firstWorld.id
);
const [FIRST_COLOR, SECOND_COLOR] = catalogue.colors as [
	(typeof catalogue.colors)[number],
	(typeof catalogue.colors)[number]
];

function heading(page: Page, name: string) {
	return page.getByRole('heading', { level: 1, name });
}

function button(page: Page, name: string) {
	return page.getByRole('button', { name, exact: true });
}

function groupLabel(page: Page): Locator {
	return page.locator('.target-text > .dd-visually-hidden').first();
}

const GROUP_LABEL = templateRegex('ui_target_text_label');

function passedThrough(lessons: readonly Lesson[]): Record<string, StarCount> {
	return Object.fromEntries(lessons.map((lesson) => [lesson.id, PASSED_STARS]));
}

async function reachMapAs(page: Page, profile: Profile, format: StoredFormat = 'current') {
	await openPage(page, PLAY_URL);
	await installProfile(page, profile, format);
	await reloadPage(page);
	await page.getByRole('button', { name: profile.name }).click();
	await expect(heading(page, message('play_map_title'))).toBeVisible();
}

async function focusByTab(page: Page, target: Locator) {
	await expect(target).toBeVisible();
	for (let press = 0; press < PRESS_BUDGET; press++) {
		if (await target.evaluate((element) => element === document.activeElement)) return;
		await page.keyboard.press('Tab');
	}
	throw new Error('The element cannot be reached with the Tab key');
}

async function activateByTab(page: Page, target: Locator) {
	await focusByTab(page, target);
	await page.keyboard.press('Enter');
}

async function currentGroup(page: Page): Promise<string> {
	const label = groupLabel(page);
	await expect(label).toHaveText(GROUP_LABEL);
	return GROUP_LABEL.exec((await label.textContent()) ?? '')?.groups?.['text'] ?? '';
}

/** Types every group, from the one on screen, until the button that ends the play shows up. */
async function typeToEnd(page: Page, endButton: string) {
	const finale = button(page, message('game_shared_finale_continue'));
	const end = button(page, endButton);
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
}

async function playLesson(page: Page, lesson: Lesson) {
	await page.getByRole('button', { name: lesson.title }).click();
	await throughStory(page, heading(page, lesson.title));
	await page.locator('button[data-proposed]').click();
	await typeToEnd(page, message('play_result_map'));
}

/** The request of the companion: the sentence the voice says, the key lost drawn beside it. */
function helpBubble(page: Page, key: string) {
	return page
		.getByRole('region', { name: `${message('play_help_ask')} ${key}`, exact: true })
		.filter({ has: page.locator('[data-help-key]', { hasText: key }) });
}

function bigCompanion(page: Page) {
	return page.locator('.stage svg.companion');
}

function stored(page: Page, profile: Profile) {
	return storedRecord(page, profile) as Promise<Record<string, unknown> & Profile>;
}

/** A child who has passed the first lesson and holds what it earned. */
function profileWithNecklace(name: string): Profile {
	const passed = advancedProfile({ name, passed: passedThrough([FIRST]) });
	return withEarnedRewards(passed, [NECKLACE.id]);
}

/** A child who has passed the first lesson, whose first key became hard again. */
function profileWithFragileKey(name: string): Profile {
	const passed = profileWithNecklace(name);
	return withProgress(passed, {
		...passed.progress,
		chars: { [FRAGILE_KEY]: { ...FRAGILE, recent: [{ ...FRAGILE, latencyMs: null }] } }
	});
}

/** Words given by the adult, typed in free practice. */
const FREE_WORDS = ['lune', 'vélo', 'chat'];

/** A new child whose adult gave words to type. */
function profileWithWords(name: string): Profile {
	return withAdultWords(advancedProfile({ name, passed: {} }), FREE_WORDS);
}

test.beforeEach(async ({ page }) => {
	await setRewards(page, 'instant');
});

test.describe('companion and rewards', () => {
	test('announces the item of the first lesson, puts it on, then asks for a name, one step after the other, with the keyboard alone', async ({
		page
	}) => {
		const child = advancedProfile({ name: 'Nova', passed: {} });
		await reachMapAs(page, child);

		await page.getByRole('button', { name: FIRST.title }).click();
		await throughStory(page, heading(page, FIRST.title));
		await expect(
			page.getByText(message('play_reward_prize', { title: NECKLACE.title }))
		).toBeVisible();
		await page.locator('button[data-proposed]').click();
		await typeToEnd(page, message('play_result_map'));

		// The item first, alone, next to the companion that will wear it (audit E-04).
		await expect(heading(page, message('play_reward_new'))).toBeVisible();
		await expect(page.getByText(message('play_reward_won'))).toBeVisible();
		await expect(page.getByRole('img', { name: NECKLACE.title })).toBeVisible();
		const wearer = page.locator('[data-reward-wearer] svg.companion');
		await expect(wearer).not.toHaveAttribute('data-items', /./);

		await activateByTab(page, button(page, message('play_reward_wear')));
		// The companion next to the item, on the same screen: the child sees it put on where it clicked.
		await expect(wearer).toHaveAttribute('data-items', NECKLACE.artId);
		await expect(wearer).toBeInViewport();
		await expect(page.getByText(message('play_reward_worn'))).toBeVisible();
		await expect(button(page, message('play_reward_wear'))).toHaveCount(0);
		await expect(button(page, message('play_result_continue'))).toBeFocused();
		await page.keyboard.press('Enter');

		// Then the name, alone.
		await expect(heading(page, message('play_reward_name_question'))).toBeVisible();
		for (const idea of catalogue.nameSuggestions) {
			await expect(button(page, idea)).toBeVisible();
		}
		await focusByTab(page, page.getByLabel(message('play_companion_name_label')));
		await page.keyboard.type(COMPANION_NAME);
		await page.keyboard.press('Enter');
		await expect(
			page.getByText(message('play_companion_named', { name: COMPANION_NAME }))
		).toBeVisible();
		await expect(page.getByLabel(message('play_companion_name_label'))).toHaveCount(0);

		await expect
			.poll(async () => {
				const record = await stored(page, child);
				return [record.companion.name, record.companion.wornItemIds, record.earnedRewardIds];
			})
			.toEqual([COMPANION_NAME, [NECKLACE.id], [NECKLACE.id]]);

		// Then the stars, the item worn in the souvenir photo.
		await expect(button(page, message('play_result_continue'))).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(page.locator('.photo svg.companion')).toHaveAttribute(
			'data-items',
			NECKLACE.artId
		);
		await activateByTab(page, button(page, message('play_result_map')));
		await throughStory(page, heading(page, message('play_map_title')), { keyboard: true });
		await expect(page.locator('.hero svg.companion')).toHaveAttribute('data-items', NECKLACE.artId);
	});

	test(
		'lets the child answer later, and does not ask again during the visit',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const child = advancedProfile({ name: 'Lou', passed: {} });
			await reachMapAs(page, child);
			await playLesson(page, FIRST);
			await button(page, message('play_result_continue')).click();
			await button(page, message('play_reward_name_later')).click();
			await expect(
				page.getByRole('heading', { name: message('play_reward_name_question') })
			).toHaveCount(0);
			await expect(page.locator('[data-result-step="result"]')).toBeVisible();

			await page.locator('[data-result-replay]').click();
			await throughStory(page, groupLabel(page));
			await typeToEnd(page, message('play_result_map'));
			await expect(page.getByRole('heading', { name: message('play_reward_new') })).toHaveCount(0);
			await expect(
				page.getByRole('heading', { name: message('play_reward_name_question') })
			).toHaveCount(0);
			await expect(page.locator('[data-result-step="result"]')).toBeVisible();
			expect((await stored(page, child)).companion.name).toBe('');
		}
	);

	test('opens the companion from the map: an item taken off, a colour, a name, and back to the map', async ({
		page
	}) => {
		const child = withCompanion(profileWithNecklace('Sam'), {
			name: '',
			colorId: null,
			wornItemIds: [NECKLACE.id]
		});
		await reachMapAs(page, child);

		// Firefox in CI did not reach the top bar by tabbing from the map: the button is focused directly.
		await button(page, message('play_companion_open')).focus();
		await page.keyboard.press('Enter');
		await expect(heading(page, message('play_companion_title'))).toBeVisible();
		await expect(bigCompanion(page)).toHaveAttribute('data-items', NECKLACE.artId);
		await expect(page.getByText(SECOND_ITEM.description)).toBeVisible();
		await expect(
			page.getByRole('img', {
				name: message('play_companion_locked', { title: SECOND_ITEM.title })
			})
		).toBeVisible();
		for (const slot of ['head', 'face', 'neck', 'body', 'back', 'hand', 'feet']) {
			await expect(
				page.getByRole('heading', { level: 3, name: message(`play_companion_slot_${slot}`) })
			).toBeVisible();
		}

		// In the order of the page (audit V-19): the objects, the colours, the name last.
		const necklace = button(page, NECKLACE.title);
		await expect(necklace).toHaveAttribute('aria-pressed', 'true');
		await activateByTab(page, necklace);
		await expect(necklace).toHaveAttribute('aria-pressed', 'false');
		await expect(bigCompanion(page)).not.toHaveAttribute('data-items', /./);

		const firstColor = page.getByRole('radio', { name: FIRST_COLOR.title });
		await expect(firstColor).toBeChecked();
		await focusByTab(page, firstColor);
		await page.keyboard.press('ArrowRight');
		await expect(page.getByRole('radio', { name: SECOND_COLOR.title })).toBeChecked();
		await expect(bigCompanion(page)).toHaveAttribute('data-color', SECOND_COLOR.id);

		await focusByTab(page, page.getByLabel(message('play_companion_name_label')));
		await page.keyboard.type(COMPANION_NAME);
		await page.keyboard.press('Enter');
		await expect(
			page.getByText(message('play_companion_named', { name: COMPANION_NAME }))
		).toBeVisible();

		await expect
			.poll(async () => (await stored(page, child)).companion)
			.toEqual({ name: COMPANION_NAME, colorId: SECOND_COLOR.id, wornItemIds: [] });

		// Far down the page, Escape leaves the screen like its way out at the top.
		await page.keyboard.press('Escape');
		await expect(heading(page, message('play_map_title'))).toBeVisible();
		await expect(page.locator('.hero svg.companion')).toHaveAttribute(
			'data-color',
			SECOND_COLOR.id
		);
	});

	test(
		'keeps the companion in view while the child puts on an item far down the list',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await page.setViewportSize({ width: 1280, height: 720 });
			const lessons = worlds.slice(0, 2).flatMap((world) => world.lessons);
			await reachMapAs(page, advancedProfile({ name: 'Zia', passed: passedThrough(lessons) }));
			await button(page, message('play_companion_open')).click();
			await expect(heading(page, message('play_companion_title'))).toBeVisible();

			const last = itemOf(lessons.at(-1)?.id ?? '');
			await button(page, last.title).click();
			await expect(bigCompanion(page)).toHaveAttribute('data-items', new RegExp(last.artId));
			await expect(bigCompanion(page)).toBeInViewport();
		}
	);

	test(
		'gives a profile of version 4 what it has already earned, without announcing it',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const child = advancedProfile({ name: 'Ada', passed: passedThrough(firstWorld.lessons) });
			await reachMapAs(page, child, 'version-4');

			// Opening a profile never rewrites its record: what it earned is stored with the next play.
			expect((await stored(page, child)).schemaVersion).toBe(4);

			await button(page, message('play_companion_open')).click();
			await expect(heading(page, message('play_companion_title'))).toBeVisible();
			for (const lesson of firstWorld.lessons) {
				await expect(button(page, itemOf(lesson.id).title)).toHaveAttribute(
					'aria-pressed',
					'false'
				);
			}
			await button(page, message('play_companion_trick_show')).first().click();
			await expect(bigCompanion(page)).toHaveAttribute(
				'data-trick',
				FIRST_WORLD_SKILL?.artId ?? ''
			);
			await button(page, message('play_companion_back')).click();

			// The first world, finished, is folded on arrival (audit E-19): opened to play it again.
			await openWorld(page, firstWorld.id);
			await page.getByRole('button', { name: FIRST.title }).click();
			await throughStory(page, heading(page, FIRST.title));
			await expect(page.locator('[data-prize]')).toHaveCount(0);
			await page.locator('button[data-proposed]').click();
			await typeToEnd(page, message('play_result_map'));
			await expect(page.getByRole('heading', { name: message('play_reward_new') })).toHaveCount(0);
			const earned = firstWorld.lessons.map((lesson) => itemOf(lesson.id).id);
			await expect
				.poll(async () => (await stored(page, child)).earnedRewardIds)
				.toEqual(expect.arrayContaining([...earned, FIRST_WORLD_SKILL?.id]));
		}
	);

	test(
		'asks for help on a key that became hard, plays the quest up to the thanks, then stops asking',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const child = profileWithFragileKey('Kim');
			const key = FRAGILE_KEY.toLocaleUpperCase('fr');
			await reachMapAs(page, child);
			await expect(helpBubble(page, key)).toBeVisible();

			await button(page, message('play_help_later')).click();
			await expect(helpBubble(page, key)).toHaveCount(0);
			await button(page, message('play_settings_open')).click();
			await button(page, message('settings_back')).click();
			await expect(helpBubble(page, key)).toBeVisible();

			await activateByTab(page, button(page, message('play_help_yes')));
			await typeToEnd(page, message('play_help_back'));
			await expect(heading(page, message('play_help_thanks'))).toBeVisible();
			await expect(page.locator('.photo')).toHaveCount(0);
			await expect(page.getByText(/%/)).toHaveCount(0);
			await expect(button(page, message('play_companion_open'))).toBeVisible();

			await expect
				.poll(async () => {
					const record = await stored(page, child);
					return {
						lessons: record.progress.lessons,
						attempts: (record.progress.chars[FRAGILE_KEY]?.attempts ?? 0) > FRAGILE.attempts,
						helpQuest: record.helpQuest
					};
				})
				.toEqual({
					lessons: child.progress.lessons,
					attempts: true,
					helpQuest: { char: FRAGILE_KEY, lessonPlays: 1 }
				});

			await activateByTab(page, button(page, message('play_help_back')));
			await expect(heading(page, message('play_map_title'))).toBeVisible();
			await expect(helpBubble(page, key)).toHaveCount(0);
		}
	);

	test(
		'leaves a help quest for the map without keeping anything',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const child = profileWithFragileKey('Noa');
			const key = FRAGILE_KEY.toLocaleUpperCase('fr');
			await reachMapAs(page, child);
			await button(page, message('play_help_yes')).click();
			await expect(groupLabel(page)).toHaveText(GROUP_LABEL);
			await page.keyboard.press('Escape');
			await button(page, message('game_shared_quit')).click();
			await expect(heading(page, message('play_map_title'))).toBeVisible();
			await expect(helpBubble(page, key)).toBeVisible();
			const record = await stored(page, child);
			expect(record.helpQuest).toBeNull();
			expect(record.progress.chars[FRAGILE_KEY]?.attempts).toBe(FRAGILE.attempts);
		}
	);

	test('offers no free practice without words of the adult', CHROMIUM_ONLY, async ({ page }) => {
		await reachMapAs(page, advancedProfile({ name: 'Rio', passed: {} }));
		await expect(button(page, message('play_free_open'))).toHaveCount(0);
	});

	test('plays the words of the adult by the keyboard up to the well done, with no stars nor session', async ({
		page
	}) => {
		const child = profileWithWords('Mia');
		await reachMapAs(page, child);
		// The proposed lesson has the focus; the entry comes just before it, out of the arrows' path.
		await expect(page.getByRole('button', { name: FIRST.title })).toBeFocused();
		await page.keyboard.press('Shift+Tab');
		await expect(button(page, message('play_free_open'))).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(heading(page, message('play_free_title'))).toBeVisible();
		await expect(page.locator('button[data-proposed]')).toBeFocused();
		await page.keyboard.press('Enter');

		expect(FREE_WORDS).toContain(await currentGroup(page));
		await typeToEnd(page, message('play_help_back'));
		await expect(heading(page, message('play_free_done'))).toBeVisible();
		await expect(page.locator('.photo')).toHaveCount(0);
		await expect(page.getByText(/%/)).toHaveCount(0);

		await expect
			.poll(async () => {
				const record = await stored(page, child);
				return {
					lessons: record.progress.lessons,
					sessions: record.sessions,
					days: record.practiceDays.length,
					typedL: (record.progress.chars['l']?.attempts ?? 0) > 0
				};
			})
			.toEqual({ lessons: {}, sessions: [], days: 1, typedL: true });

		await activateByTab(page, button(page, message('play_help_back')));
		await expect(heading(page, message('play_map_title'))).toBeVisible();
		await expect(button(page, message('play_free_open'))).toBeVisible();
	});

	test('says « Dans la cabane » of an object set down there, and wears it once chosen', async ({
		page
	}) => {
		const child: Profile = {
			...profileWithNecklace('Rose'),
			hideout: {
				ambience: null,
				objects: [
					{
						objectId: NECKLACE.id,
						roomId: 'tree',
						at: { spotId: 'pegs' },
						flipped: false,
						size: 'normal'
					}
				]
			}
		};
		await reachMapAs(page, child);
		await button(page, message('play_companion_open')).click();
		await expect(heading(page, message('play_companion_title'))).toBeVisible();
		const necklace = page.locator('button[aria-pressed]').filter({ hasText: NECKLACE.title });
		await expect(necklace).toHaveAttribute('aria-pressed', 'false');
		await expect(necklace).toContainText(message('play_companion_in_hideout'));
		await expect(bigCompanion(page)).not.toHaveAttribute('data-items', /./);

		await activateByTab(page, necklace);
		await expect(necklace).toHaveAttribute('aria-pressed', 'true');
		await expect(necklace).not.toContainText(message('play_companion_in_hideout'));
		await expect(bigCompanion(page)).toHaveAttribute('data-items', NECKLACE.artId);
		await expect
			.poll(async () => {
				const record = await stored(page, child);
				return [record.hideout.objects, record.companion.wornItemIds];
			})
			.toEqual([[], [NECKLACE.id]]);
	});

	test(
		'leaves the free practice for the map from the choice of the game',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, profileWithWords('Lin'));
			await button(page, message('play_free_open')).click();
			await expect(heading(page, message('play_free_title'))).toBeVisible();
			await page.keyboard.press('Escape');
			await expect(heading(page, message('play_map_title'))).toBeVisible();
		}
	);
});

test.describe('companion and rewards, light and dark themes', () => {
	test('has no axe violation on the prize, the news, the name and the companion screen', async ({
		page
	}) => {
		// Five screens, each audited in both themes.
		test.slow();
		await reachMapAs(page, advancedProfile({ name: 'Axel', passed: {} }));
		await page.getByRole('button', { name: FIRST.title }).click();
		await throughStory(page, page.locator('[data-prize]'));
		await expectNoAxeViolation(page);

		await page.locator('button[data-proposed]').click();
		await typeToEnd(page, message('play_result_map'));
		await expect(heading(page, message('play_reward_new'))).toBeVisible();
		await expectNoAxeViolation(page);
		await button(page, message('play_result_continue')).click();
		await expect(
			page.getByRole('heading', { name: message('play_reward_name_question') })
		).toBeVisible();
		await expectNoAxeViolation(page);
		await button(page, message('play_companion_name_submit')).click();
		await expect(page.getByRole('alert').first()).toHaveText(
			message('play_companion_name_error_empty')
		);
		await expectNoAxeViolation(page);

		// The steps of a result carry no bar of the player (audit V-10): the way out, then the map.
		await button(page, message('play_result_map')).click();
		await throughStory(page, heading(page, message('play_map_title')));
		await button(page, message('play_companion_open')).click();
		await expect(heading(page, message('play_companion_title'))).toBeVisible();
		await expectNoAxeViolation(page);
	});

	test('has no axe violation on the help bubble and on the thanks', async ({ page }) => {
		await reachMapAs(page, profileWithFragileKey('Ivy'));
		await expect(helpBubble(page, FRAGILE_KEY.toLocaleUpperCase('fr'))).toBeVisible();
		await expectNoAxeViolation(page);

		await button(page, message('play_help_yes')).click();
		await typeToEnd(page, message('play_help_back'));
		await expect(heading(page, message('play_help_thanks'))).toBeVisible();
		await expectNoAxeViolation(page);
	});

	test('has no axe violation on the free practice, from the map to the well done', async ({
		page
	}) => {
		await reachMapAs(page, profileWithWords('Eden'));
		await expect(button(page, message('play_free_open'))).toBeVisible();
		await expectNoAxeViolation(page);

		await button(page, message('play_free_open')).click();
		await expect(page.locator('button[data-proposed]')).toBeFocused();
		await expectNoAxeViolation(page);

		await page.locator('button[data-proposed]').click();
		await typeToEnd(page, message('play_help_back'));
		await expect(heading(page, message('play_free_done'))).toBeVisible();
		await expectNoAxeViolation(page);
	});
});
