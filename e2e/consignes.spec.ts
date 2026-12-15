import { expect as baseExpect, test, type Page } from '@playwright/test';
import { voiceKey } from '../src/lib/audio/voice-key';
import { spokenMessages } from '../src/lib/audio/voice-messages';
import { parseRewardCatalogue } from '../src/lib/engine/rewards';
import { withCompanion, withEarnedRewards } from '../src/lib/state/profile';
import type { Profile } from '../src/lib/state/types';
import { CHROMIUM_ONLY } from './engines';
import {
	advancedProfile,
	type AdvancedProfileInput,
	expectNoAxeViolation,
	installProfile,
	loadMessages,
	openPage,
	readJson,
	reloadPage,
	setRewards,
	throughStory
} from './support';
import { endVoice, noteVoice, playedOf, recordAlso, recordOnly } from './voice-support';

/*
 * The instruction said one short sentence at a time, each while the hand shows its key (audit
 * P-13), the questions of Floup said on demand (P-12), and the result said as it appears (answer 1
 * of « Consignes courtes »). No sentence is recorded yet: the tests serve a manifest that names
 * them, and note what an audio element is asked to play, as the test of the story does (Q-06). The
 * voice depends on the engine: these run on the three of them.
 */

/** WebKit is slow when two workers run at once: give the page time to react. */
const expect = baseExpect.configure({ timeout: 15_000 });

const { message, numbered, templateRegex } = loadMessages();

interface Lesson {
	id: string;
	title: string;
	intro: string;
	steps?: { char: string; text: string }[];
}
const worlds = readJson<{ worlds: { lessons: Lesson[] }[] }>(
	'content/fr/progression/azerty-decouverte.json'
).worlds;
const lessons = worlds.flatMap((world) => world.lessons);
/** « Les œufs de dinosaure »: F, then J. */
const FIRST = lessons[0]!;
/** The first lesson of the world where a mistake is erased with Backspace: the last world. */
const ERASING_LESSON = worlds.at(-1)!.lessons[0]!;
const ERASING = message('play_intro_erasing');
const STEPS = FIRST.steps ?? [];

function heading(page: Page, name: string) {
	return page.getByRole('heading', { level: 1, name });
}

function child(name: string, passed: AdvancedProfileInput['passed'] = {}): Profile {
	const profile = advancedProfile({ name, passed });
	return { ...profile, settings: { ...profile.settings, voiceEnabled: true } };
}

/** A child who passed every lesson of the first worlds: the world where mistakes are erased is open. */
function childAtTheTexts(name: string): Profile {
	const before = worlds.slice(0, -1).flatMap((world) => world.lessons);
	return child(name, Object.fromEntries(before.map((lesson) => [lesson.id, 2 as const])));
}

async function reachMapAs(page: Page, profile: Profile) {
	await openPage(page, '/jouer');
	await installProfile(page, profile);
	await reloadPage(page);
	const map = heading(page, message('play_map_title'));
	const player = page.getByRole('button', { name: profile.name, exact: true });
	await expect(map.or(player)).toBeVisible();
	if (await player.isVisible()) await player.click();
	await expect(map).toBeVisible();
}

async function openIntro(page: Page, lesson: Lesson) {
	await page.getByRole('button', { name: lesson.title }).click();
	await throughStory(page, heading(page, lesson.title));
	await expect(page.locator('[data-intro]')).toHaveText(lesson.intro);
}

const sentence = (page: Page) => page.locator('[data-intro-keys]');
const listen = (page: Page) =>
	page.getByRole('button', { name: message('ui_listen_start'), exact: true });

test.describe('the instruction said in short sentences (audit P-13)', () => {
	test('says each sentence while the hand shows its key, then the hand shows them all again', async ({
		page
	}) => {
		expect(STEPS.map((step) => step.char)).toEqual(['f', 'j']);
		await noteVoice(page);
		await recordAlso(
			page,
			STEPS.map((step) => step.text)
		);
		await reachMapAs(page, child('Ilan'));
		await openIntro(page, FIRST);

		const texts = STEPS.map((step) => step.text);
		await expect.poll(() => playedOf(page, texts)).toEqual([voiceKey(texts[0]!)]);
		await expect(sentence(page)).toHaveAttribute('data-intro-step', 'f');
		await expect(page.locator('[data-hand-guide] [data-active]')).toHaveCount(1);

		await endVoice(page);
		await expect.poll(() => playedOf(page, texts)).toEqual(texts.map(voiceKey));
		await expect(sentence(page)).toHaveAttribute('data-intro-step', 'j');

		await endVoice(page);
		await expect(sentence(page)).not.toHaveAttribute('data-intro-step');
		// The whole instruction is not said: its short sentences are.
		expect(await playedOf(page, [FIRST.intro])).toEqual([]);

		// « Écouter » says them again, from the first one, with the hand.
		await listen(page).click();
		await expect(sentence(page)).toHaveAttribute('data-intro-step', 'f');
		await expect
			.poll(() => playedOf(page, texts))
			.toEqual([...texts.map(voiceKey), voiceKey(texts[0]!)]);
	});

	test('says the whole instruction, as before, while a short sentence is not recorded', async ({
		page
	}) => {
		await noteVoice(page);
		await recordAlso(page, [STEPS[0]!.text]);
		await reachMapAs(page, child('Inès'));
		await openIntro(page, FIRST);

		await expect.poll(() => playedOf(page, [FIRST.intro])).toEqual([voiceKey(FIRST.intro)]);
		await expect(listen(page)).toBeVisible();
		expect(await playedOf(page, [STEPS[0]!.text])).toEqual([]);
		await expect(sentence(page)).not.toHaveAttribute('data-intro-step');
	});
});

test.describe('the sentence of the world where a mistake is erased, said after the instruction', () => {
	const erasing = (page: Page) => page.locator('[data-erasing]');

	async function openErasingIntro(page: Page, name: string) {
		await reachMapAs(page, childAtTheTexts(name));
		await openIntro(page, ERASING_LESSON);
		await expect(page.locator('[data-erasing-notice]')).toHaveText(ERASING);
	}

	test('says it once the instruction is said, once, and again with the Listen beside it', async ({
		page
	}) => {
		const texts = [ERASING_LESSON.intro, ERASING];
		await noteVoice(page);
		await recordOnly(page, texts);
		await openErasingIntro(page, 'Lison');

		await expect.poll(() => playedOf(page, texts)).toEqual([voiceKey(ERASING_LESSON.intro)]);
		await endVoice(page);
		await expect.poll(() => playedOf(page, texts)).toEqual(texts.map(voiceKey));
		await endVoice(page);

		await erasing(page)
			.getByRole('button', { name: message('ui_listen_start') })
			.click();
		await expect
			.poll(() => playedOf(page, texts))
			.toEqual([...texts.map(voiceKey), voiceKey(ERASING)]);
	});

	test('says nothing of it and shows no Listen beside it while it is not recorded', async ({
		page
	}) => {
		await noteVoice(page);
		await recordOnly(page, [ERASING_LESSON.intro]);
		await openErasingIntro(page, 'Loïs');

		await expect
			.poll(() => playedOf(page, [ERASING_LESSON.intro]))
			.toEqual([voiceKey(ERASING_LESSON.intro)]);
		await expect(erasing(page).getByRole('button')).toHaveCount(0);
		await endVoice(page);
		// Listen says the instruction again: the sentence of the world never came between.
		await page.locator('.instruction').getByRole('button').click();
		await expect
			.poll(() => playedOf(page, [ERASING_LESSON.intro, ERASING]))
			.toEqual([voiceKey(ERASING_LESSON.intro), voiceKey(ERASING_LESSON.intro)]);
	});

	test('has no axe violation with the Listen beside the sentence of the world', async ({
		page
	}) => {
		await recordOnly(page, [ERASING_LESSON.intro, ERASING]);
		await openErasingIntro(page, 'Lilou');
		await expect(erasing(page).getByRole('button')).toBeVisible();

		await expectNoAxeViolation(page);
	});
});

test.describe('the questions of Floup said on demand (audit P-12)', () => {
	const TEXTS = [
		...numbered('game_dialogue_question_').map((key) => message(key)),
		...numbered('game_dialogue_quip_').map((key) => message(key))
	];

	async function playFloup(page: Page) {
		await setRewards(page, 'hold');
		await reachMapAs(page, child('Floris'));
		await openIntro(page, FIRST);
		await page.getByRole('button', { name: message('game_dialogue_play'), exact: true }).click();
		await expect(page.locator('.question')).toBeVisible();
	}

	test('offers to hear the question once it is recorded, and leaves the keys in the field', async ({
		page
	}) => {
		await noteVoice(page);
		await recordAlso(page, TEXTS);
		await playFloup(page);

		const question = ((await page.locator('.question').textContent()) ?? '').trim();
		expect(TEXTS).toContain(question);
		await page.locator('[data-floup-listen]').getByRole('button').click();
		await expect.poll(() => playedOf(page, [question])).toEqual([voiceKey(question)]);
		// The field keeps the focus: the next key is typed, never Space on the button.
		await expect(page.locator('#game-input')).toBeFocused();
	});

	test(
		'shows no listen button beside a question that is not recorded',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await playFloup(page);

			await expect(page.locator('.question')).toBeVisible();
			await expect(page.locator('[data-floup-listen]')).toHaveCount(0);
		}
	);

	test('has no axe violation with the listen button beside a question', async ({ page }) => {
		await recordAlso(page, TEXTS);
		await playFloup(page);
		await expect(page.locator('[data-floup-listen]').getByRole('button')).toBeVisible();

		await expectNoAxeViolation(page);
	});
});

test.describe('the result said as it appears (answer 1 of « Consignes courtes »)', () => {
	/** Every title and sentence a result can show: whatever this play gets, it is recorded. */
	const RESULT_TEXTS = spokenMessages(readJson<Record<string, string>>('messages/fr.json'))
		.filter((said) => said.id === 'play.result')
		.map((said) => said.text);
	const GROUP_LABEL = templateRegex('ui_target_text_label');
	const STEP_TIMEOUT = 15_000;
	const catalogue = parseRewardCatalogue(readJson('content/fr/rewards/azerty-decouverte.json'));
	const result = (page: Page) => page.locator('[data-result-step="result"]');

	/** A child who passed the first lesson and holds what it earned: a replay ends on the result alone. */
	function veteran(name: string, voiceEnabled: boolean): Profile {
		const passed = advancedProfile({ name, passed: { [FIRST.id]: 3 } });
		const earned = catalogue.rewards.filter(
			(reward) =>
				reward.condition.kind === 'lesson-passed' && reward.condition.lessonId === FIRST.id
		);
		const named = withCompanion(
			withEarnedRewards(
				passed,
				earned.map((reward) => reward.id)
			),
			{ name: 'Pistache', colorId: null, wornItemIds: [] }
		);
		return { ...named, settings: { ...named.settings, voiceEnabled } };
	}

	/** Plays the first lesson again without a mistake, up to its result. */
	async function playToResult(page: Page, profile: Profile) {
		await setRewards(page, 'instant');
		await reachMapAs(page, profile);
		await openIntro(page, FIRST);
		await page.locator('button[data-proposed]').click();
		const label = page.locator('.target-text > .dd-visually-hidden').first();
		const finale = page.getByRole('button', {
			name: message('game_shared_finale_continue'),
			exact: true
		});
		for (;;) {
			await expect(label).toHaveText(GROUP_LABEL);
			await page.keyboard.type(
				GROUP_LABEL.exec((await label.textContent()) ?? '')?.groups?.['text'] ?? ''
			);
			const found: { over?: boolean } = {};
			await expect(async () => {
				if ((await result(page).isVisible()) || (await finale.isVisible())) found.over = true;
				else if ((await label.allTextContents()).some((text) => GROUP_LABEL.test(text)))
					found.over = false;
				expect(found.over).toBeDefined();
			}).toPass({ timeout: STEP_TIMEOUT });
			if (found.over) break;
		}
		if (await finale.isVisible()) await finale.click();
		await expect(result(page)).toBeVisible();
	}

	test('says its title then its sentence once, and again with Listen, never its lines', async ({
		page
	}) => {
		test.slow();
		await noteVoice(page);
		await recordOnly(page, RESULT_TEXTS);
		await playToResult(page, veteran('Rémi', true));

		const title = ((await page.locator('main h1').textContent()) ?? '').trim();
		const said = ((await result(page).locator('.sentence').textContent()) ?? '').trim();
		expect(RESULT_TEXTS).toContain(title);
		expect(RESULT_TEXTS).toContain(said);
		await expect.poll(() => playedOf(page, RESULT_TEXTS)).toEqual([voiceKey(title)]);
		await endVoice(page);
		await expect.poll(() => playedOf(page, RESULT_TEXTS)).toEqual([title, said].map(voiceKey));
		await endVoice(page);

		// « Écouter » stays, and says them again from the title.
		await result(page)
			.getByRole('button', { name: message('ui_listen_start'), exact: true })
			.click();
		await expect
			.poll(() => playedOf(page, RESULT_TEXTS))
			.toEqual([title, said, title].map(voiceKey));
	});

	test('says nothing of it when the voice is turned off', CHROMIUM_ONLY, async ({ page }) => {
		test.slow();
		await noteVoice(page);
		await recordOnly(page, RESULT_TEXTS);
		await playToResult(page, veteran('Rose', false));

		// The voice would have started as the step appeared: nothing was asked of the audio.
		await expect(page.locator('main h1')).toBeFocused();
		expect(await playedOf(page, RESULT_TEXTS)).toEqual([]);
	});
});
