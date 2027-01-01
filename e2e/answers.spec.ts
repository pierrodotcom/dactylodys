import { expect as baseExpect, test, type Page } from '@playwright/test';
import type { Profile } from '../src/lib/state/types';
import { CHROMIUM_ONLY } from './engines';
import {
	advancedProfile,
	expectNoAxeViolation,
	installProfile,
	loadMessages,
	openPage,
	passReward,
	readJson,
	reloadPage,
	seedExercises,
	setRewards,
	storedRecord,
	throughStory
} from './support';

/**
 * « Réponds à Floup »: a few groups of his game are questions whose answer the child picks by typing
 * its first letter. No answer is a mistake, and Floup reacts to the one picked.
 */

const expect = baseExpect.configure({ timeout: 15_000 });

interface Answer {
	text: string;
	reaction: string;
}
const { questions } = readJson<{ questions: { question: string; answers: Answer[] }[] }>(
	'content/fr/questions/floup.json'
);
const { worlds } = readJson<{ worlds: { lessons: { id: string; title: string }[] }[] }>(
	'content/fr/progression/azerty-decouverte.json'
);
const LESSON = worlds[3]?.lessons[0] as { id: string; title: string };
const NAME = 'Sacha';
const SAMPLE_COUNT = readJson<{ groups: string[] }>('content/common/dev/games-sample.json').groups
	.length;
/** A character no answer starts with: it does nothing. */
const WRONG = '=';

const { message, templateRegex } = loadMessages();
const GROUP_LABEL = templateRegex('ui_target_text_label');
const GROUP_DONE = templateRegex('ui_target_text_done');

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const answers = (page: Page) => page.locator('.answers li');
const label = (page: Page) => page.locator('.target-text > .dd-visually-hidden').first();
const question = (page: Page) => page.locator('.question');
const hint = (page: Page) => page.locator('[data-pick][data-hiding]');
const litKeys = (page: Page) => page.locator('.keyboard .key[data-target="true"]');

async function startSample(page: Page, calm = false) {
	await setRewards(page, 'hold');
	await openPage(page, '/dev/jeux');
	await page.getByRole('radio', { name: message('game_dialogue_title') }).check();
	await page.getByRole('checkbox', { name: message('dev_games_choice_label') }).check();
	const reduced = page.getByRole('checkbox', { name: message('dev_games_reduced_label') });
	await reduced.setChecked(calm);
	await button(page, message('dev_games_play')).click();
	await expect(hint(page)).toBeVisible();
}

const tops = (page: Page) =>
	answers(page).evaluateAll((list) =>
		list.map((item) => Math.round(item.getBoundingClientRect().top))
	);

test.describe('Answer Floup', () => {
	test('the first letter picks the answer, the others go pale, and Floup reacts to it', async ({
		page
	}) => {
		await startSample(page);
		const asked = questions[0];
		const picked = asked?.answers[1];
		await expect(question(page)).toHaveText(asked?.question ?? '');
		await expect(answers(page)).toHaveCount(3);
		await expect(litKeys(page)).toHaveCount(3);
		await expect(page.locator('[data-game-announcement]')).toContainText(picked?.text ?? '');
		const before = await tops(page);

		await page.keyboard.type(WRONG);
		await expect(hint(page)).toBeVisible();
		await expect(page.locator('.target-text [data-error]')).toHaveCount(0);

		await page.keyboard.type([...(picked?.text ?? '')][0] ?? '');
		await expect(answers(page).nth(1)).toHaveAttribute('data-picked', 'true');
		await expect(page.locator('.answers li[data-left]')).toHaveCount(2);
		await expect(litKeys(page)).toHaveCount(1);
		expect(await tops(page)).toEqual(before);

		await page.keyboard.type((picked?.text ?? '').slice(1));
		await expect(label(page)).toHaveText(GROUP_DONE);
		await expect(page.locator('.bubble')).toHaveText(picked?.reaction ?? '');
		await expect(page.locator('p.answer')).toHaveText(picked?.text ?? '');
	});

	test('the album keeps the answers picked', CHROMIUM_ONLY, async ({ page }) => {
		await startSample(page, true);
		const picked: string[] = [];
		for (let group = 0; group < SAMPLE_COUNT; group++) {
			const asked = questions[group];
			const answer = asked?.answers[group % 3]?.text ?? '';
			picked.push(answer);
			await expect(question(page)).toHaveText(asked?.question ?? '');
			await page.keyboard.type(answer);
			await expect(label(page)).toHaveText(GROUP_DONE);
			await passReward(page);
		}
		const kept = page.locator('[data-album] li');
		await expect(kept.locator('.answer')).toHaveText(picked);
		await expect(kept.locator('.question')).toHaveText(
			questions.slice(0, SAMPLE_COUNT).map((entry) => entry.question)
		);
		await expectNoAxeViolation(page);
	});

	test(
		'holds on a short laptop and an upright tablet, whatever is picked',
		CHROMIUM_ONLY,
		async ({ page }) => {
			for (const size of [
				{ width: 1366, height: 625 },
				{ width: 820, height: 1180 }
			]) {
				await page.setViewportSize(size);
				await startSample(page);
				await expect(page.locator('.keyboard')).toBeInViewport({ ratio: 1 });
				for (const item of await answers(page).all())
					await expect(item).toBeInViewport({ ratio: 1 });
				expect(
					await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
				).toBeLessThanOrEqual(0);
			}
		}
	);

	test('has no axe violation, before and after the choice', async ({ page }) => {
		await startSample(page);
		await expectNoAxeViolation(page);
		await page.keyboard.type([...(questions[0]?.answers[2]?.text ?? '')][0] ?? '');
		await expect(page.locator('.answers li[data-left]')).toHaveCount(2);
		await expectNoAxeViolation(page);
	});

	test('a lesson played with Floup asks two questions, and no answer lowers its result', async ({
		page
	}) => {
		const passed = [...worlds.slice(0, 3).flatMap((world) => world.lessons), LESSON];
		const profile: Profile = advancedProfile({
			name: NAME,
			passed: Object.fromEntries(passed.map((lesson) => [lesson.id, 3 as const]))
		});
		await setRewards(page, 'instant');
		await openPage(page, '/jouer');
		await installProfile(page, profile);
		await reloadPage(page);
		const map = page.getByRole('heading', { level: 1, name: message('play_map_title') });
		const player = button(page, NAME);
		await expect(map.or(player)).toBeVisible();
		if (await player.isVisible()) await player.click();
		await expect(map).toBeVisible();
		await seedExercises(page, 3);
		await page.getByRole('button', { name: LESSON.title }).click();
		await throughStory(page, page.getByRole('heading', { level: 1, name: LESSON.title }));
		await page.getByRole('button', { name: message('game_dialogue_play') }).click();
		await expect(page.locator('#game-input')).toBeFocused();

		let asked = 0;
		const finale = button(page, message('game_shared_finale_continue'));
		const result = page.locator('[data-result-step]').first();
		await expect(async () => {
			if (await finale.isVisible()) await finale.click();
			const choices = page.locator('.answers[data-choice="open"] .dd-visually-hidden');
			const open = await choices.allTextContents();
			// The second answer each time; a group to copy has only one text.
			const text = open[1] ?? (await label(page).allTextContents())[0] ?? '';
			const typed = GROUP_LABEL.exec(text)?.groups?.['text'];
			if (typed) {
				if (open.length > 0) {
					asked += 1;
					await page.keyboard.type(WRONG);
				}
				await page.keyboard.type(typed);
			}
			await expect(result).toBeVisible({ timeout: 300 });
		}).toPass({ timeout: 60_000 });
		expect(asked).toBeGreaterThanOrEqual(2);
		await expect
			.poll(async () => (await storedRecord(page, profile))?.['sessions'])
			.toMatchObject([{ accuracy: 100, errorCount: 0 }]);
	});
});
