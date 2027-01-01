import { expect as baseExpect, test, type Page } from '@playwright/test';
import { parseJourney } from '../src/lib/engine/journey/definition';
import type { JourneyState, PartKind, StopDefinition } from '../src/lib/engine/journey/types';
import { withEarnedRewards, withJourney } from '../src/lib/state/profile';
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
	setRewards,
	storedRecord
} from './support';

/** « Le grand voyage »: after the last lesson, stops of three parts, without an end nor a speed. */

const expect = baseExpect.configure({ timeout: 15_000 });

const JOURNEY = parseJourney(readJson('content/fr/journey/azerty-decouverte.json'));
const [PHARE, AUBERGE, BANQUISE, OBSERVATOIRE] = JOURNEY.stops as [
	StopDefinition,
	StopDefinition,
	StopDefinition,
	StopDefinition
];
const { worlds } = readJson<{ worlds: { lessons: { id: string }[] }[] }>(
	'content/fr/progression/azerty-decouverte.json'
);
const NAME = 'Sacha';
const WRITTEN = 'un crabe lit mon courrier xyzzy';
const LAPTOP = { width: 1366, height: 625 };
const SIZES = [LAPTOP, { width: 820, height: 1180 }, { width: 320, height: 640 }];

const { message, templateRegex } = loadMessages();
const GROUP_LABEL = templateRegex('ui_target_text_label');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });
const stopCard = (page: Page, { id }: StopDefinition) => page.locator(`[data-stop="${id}"]`);
const partCard = (page: Page, kind: PartKind) => page.locator(`[data-part="${kind}"]`);
const souvenirOf = ({ souvenirId }: StopDefinition) => {
	const { rewards } = readJson<{ rewards: { id: string; title: string }[] }>(
		'content/fr/rewards/azerty-decouverte.json'
	);
	return rewards.find(({ id }) => id === souvenirId)?.title ?? '';
};

function child(missing = 0): Profile {
	const ids = worlds.flatMap((world) => world.lessons.map(({ id }) => id));
	return advancedProfile({
		name: NAME,
		passed: Object.fromEntries(ids.slice(0, ids.length - missing).map((id) => [id, 3 as const]))
	});
}

/** The same child, every part of these stops done. */
function visited(stops: readonly StopDefinition[]): Profile {
	const journey: JourneyState = {
		visits: stops.map((stop) => ({
			stopId: stop.id,
			done: ['copy', 'recall', 'write'],
			gameIds: [],
			timesFinished: 1
		})),
		seenIds: [],
		copies: []
	};
	return withEarnedRewards(
		withJourney(child(), journey),
		stops.map((stop) => stop.souvenirId)
	);
}

async function enterMap(page: Page) {
	const map = heading(page, message('play_map_title'));
	const player = button(page, NAME);
	await expect(map.or(player)).toBeVisible();
	if (await player.isVisible()) await player.click();
	await expect(map).toBeVisible();
}

async function openMap(page: Page, profile: Profile) {
	await setRewards(page, 'instant');
	await openPage(page, '/jouer');
	await installProfile(page, profile);
	await reloadPage(page);
	await enterMap(page);
}

async function openJourney(page: Page) {
	await button(page, message('play_journey_open')).click();
	await expect(heading(page, message('play_journey_title'))).toBeVisible();
}

async function openStop(page: Page, stop: StopDefinition) {
	await stopCard(page, stop).click();
	await expect(heading(page, stop.title)).toBeVisible();
}

/** Types what the game shows until the stop is back; gives the groups typed, in their order. */
async function playPart(page: Page, kind: PartKind): Promise<string[]> {
	await expect(page.locator('#game-input')).toBeFocused();
	const label = page.locator('.target-text > .dd-visually-hidden').first();
	const finale = button(page, message('game_shared_finale_continue'));
	const typed: string[] = [];
	await expect(async () => {
		if (await finale.isVisible()) await finale.click();
		const open = await page
			.locator('.answers[data-choice="open"] .dd-visually-hidden')
			.allTextContents();
		const text = open[1] ?? (await label.allTextContents())[0] ?? '';
		const group = GROUP_LABEL.exec(text)?.groups?.['text'];
		if (group) {
			typed.push(group);
			await page.keyboard.type(group);
		}
		await expect(partCard(page, kind).or(page.locator('[data-stop-over]'))).toBeVisible({
			timeout: 300
		});
	}).toPass({ timeout: 60_000 });
	return typed;
}

const journeyOf = async (page: Page, profile: Profile) =>
	(await storedRecord(page, profile))?.['journey'] as JourneyState | undefined;

test.describe('The journey', () => {
	test(
		'is on the map once the last lesson is done, not before',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await openMap(page, child(1));
			await expect(button(page, message('play_journey_open'))).toHaveCount(0);
			await openMap(page, child());
			await openJourney(page);
			await expect(page.locator('[data-stop]')).toHaveCount(JOURNEY.stops.length);
			await expect(stopCard(page, PHARE)).toBeFocused();
		}
	);

	test('a stop is done with the keyboard alone, in any order, and kept over a reload', async ({
		page
	}) => {
		test.slow();
		const profile = child();
		await openMap(page, profile);
		await openJourney(page);
		await page.keyboard.press('Enter');
		await expect(heading(page, PHARE.title)).toBeVisible();
		await expect(page.getByText(PHARE.opening)).toBeVisible();
		const announced = message('play_journey_souvenir', { title: souvenirOf(PHARE) });
		await expect(page.getByText(announced)).toBeVisible();

		// The last part first: the child writes as it likes.
		await partCard(page, 'write').focus();
		await page.keyboard.press('Enter');
		await expect(page.getByRole('textbox')).toBeFocused();
		await page.keyboard.type(WRITTEN);
		await page.keyboard.press('Escape');
		await expect(page.getByRole('textbox')).toHaveValue(WRITTEN);
		await button(page, message('play_journey_write_finish')).focus();
		await page.keyboard.press('Enter');
		await expect(page.locator('[data-written]')).toContainText(WRITTEN);
		await page.keyboard.press('Escape');
		await expect(partCard(page, 'write')).toHaveAttribute('data-done', 'true');

		await partCard(page, 'copy').focus();
		await page.keyboard.press('Enter');
		const copied = await playPart(page, 'copy');
		const [text] = PHARE.parts.copy.texts;
		expect(copied.join('')).toBe(text?.lines.slice(0, text.ends[0]).join('\n'));
		await expect(partCard(page, 'copy')).toHaveAttribute('data-done', 'true');

		// The child closes the page there, and comes back another day.
		await expect.poll(async () => (await journeyOf(page, profile))?.copies.length).toBe(1);
		expect(JSON.stringify(await storedRecord(page, profile))).not.toContain('xyzzy');
		await reloadPage(page);
		await enterMap(page);
		await openJourney(page);
		await expect(stopCard(page, PHARE)).toContainText(
			message('play_journey_state_begun', { done: '2', total: '3' })
		);
		await expect(stopCard(page, PHARE)).toBeFocused();
		await page.keyboard.press('Enter');
		await partCard(page, 'recall').focus();
		await page.keyboard.press('Enter');
		await expect(page.locator('[data-hiding]')).toHaveText(message('game_shared_hidden_word'));
		const recalled = await playPart(page, 'recall');
		expect(recalled).toHaveLength(JOURNEY.rules.recallWords + JOURNEY.rules.recallGroups);

		await expect(page.getByText(PHARE.ending)).toBeVisible();
		await expect(
			page.getByText(message('play_journey_souvenir_won', { title: souvenirOf(PHARE) }))
		).toBeVisible();
		await expect
			.poll(async () => (await storedRecord(page, profile))?.['earnedRewardIds'])
			.toContain(PHARE.souvenirId);
		expect((await storedRecord(page, profile))?.['sessions']).toEqual([]);

		await button(page, message('play_journey_to_stops')).click();
		await expect(stopCard(page, PHARE)).toContainText(message('play_journey_state_visited'));
		await expect(stopCard(page, AUBERGE)).toBeFocused();
	});

	test(
		'Back and Escape leave one step at a time, a game paused first',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await openMap(page, child());
			await openJourney(page);
			await openStop(page, AUBERGE);
			await partCard(page, 'copy').click();
			await expect(page.locator('#game-input')).toBeFocused();
			await page.goBack();
			await button(page, message('game_shared_quit')).click();
			await expect(heading(page, AUBERGE.title)).toBeVisible();
			await expect(partCard(page, 'copy')).not.toHaveAttribute('data-done');
			await page.goBack();
			await expect(heading(page, message('play_journey_title'))).toBeVisible();
			await page.keyboard.press('Escape');
			await expect(heading(page, message('play_map_title'))).toBeVisible();
		}
	);

	test(
		'the map opens on the way to the journey, not on the last lesson',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await page.setViewportSize({ width: 1366, height: 625 });
			await openMap(page, child());
			const journey = button(page, message('play_journey_open'));
			await expect(journey).toBeFocused();
			await expect(journey).toBeInViewport({ ratio: 1 });
			await page.keyboard.press('Enter');
			await expect(heading(page, message('play_journey_title'))).toBeVisible();
		}
	);

	test(
		'the questions of a stop are answered as the child likes',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await openMap(page, child());
			await openJourney(page);
			await openStop(page, BANQUISE);
			await partCard(page, 'write').click();
			const answers = await playPart(page, 'write');
			expect(answers.length).toBeGreaterThanOrEqual(3);
			await expect(partCard(page, 'write')).toHaveAttribute('data-done', 'true');
		}
	);

	test(
		'the three sentences of the menu are finished, and nothing written stays to do',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await openMap(page, child());
			await openJourney(page);
			await openStop(page, AUBERGE);
			await partCard(page, 'write').click();
			await expect(page.getByRole('textbox')).toHaveCount(3);
			await button(page, message('play_journey_write_finish')).click();
			await expect(partCard(page, 'write')).not.toHaveAttribute('data-done');
		}
	);

	test(
		'a finished stop is visited again only when the child asks',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const profile = visited([OBSERVATOIRE]);
			await openMap(page, profile);
			await openJourney(page);
			await openStop(page, OBSERVATOIRE);
			await expect(page.getByText(OBSERVATOIRE.ending)).toBeVisible();
			await button(page, message('play_journey_return')).click();
			await expect(partCard(page, 'copy')).toBeVisible();
			await expect(partCard(page, 'copy')).not.toHaveAttribute('data-done');
			await expect
				.poll(async () => (await journeyOf(page, profile))?.visits)
				.toMatchObject([{ done: [], timesFinished: 1 }]);
		}
	);

	test(
		'shows its stops, a stop and its writing whole, without any axe violation',
		CHROMIUM_ONLY,
		async ({ page }) => {
			test.slow();
			await openMap(page, visited([PHARE]));
			for (const size of SIZES) {
				await page.setViewportSize(size);
				await openJourney(page);
				await expectNoAxeViolation(page);
				await openStop(page, PHARE);
				await expectNoAxeViolation(page);
				await button(page, message('play_journey_stop_back')).click();
				await openStop(page, AUBERGE);
				await expectNoAxeViolation(page);
				if (size === LAPTOP) {
					for (const kind of ['copy', 'recall', 'write'] as const) {
						await expect(partCard(page, kind)).toBeInViewport({ ratio: 1 });
					}
				}
				await partCard(page, 'write').click();
				await button(page, message('play_journey_write_ideas')).click();
				await expectNoAxeViolation(page);
				if (size === LAPTOP) {
					await expect(button(page, message('play_journey_write_finish'))).toBeInViewport({
						ratio: 1
					});
				}
				const width = await page.evaluate(() => document.documentElement.scrollWidth);
				expect(width).toBeLessThanOrEqual(size.width);
				await button(page, message('play_journey_write_back')).click();
				await button(page, message('play_journey_stop_back')).click();
				await button(page, message('play_journey_back')).click();
			}
		}
	);
});
