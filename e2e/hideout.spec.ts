import { readFileSync } from 'node:fs';
import { expect as baseExpect, test, type Locator, type Page } from '@playwright/test';
import { voiceKey } from '../src/lib/audio/voice-key';
import { parseRewardCatalogue, type RewardDefinition } from '../src/lib/engine/rewards';
import type { StarCount } from '../src/lib/engine/progression/types';
import type { HideoutState, Profile } from '../src/lib/state/types';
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
	storedRecord,
	throughStory
} from './support';
import { endVoice, noteVoice, playedOf, recordOnly } from './voice-support';

/** WebKit is slow when two workers run at once: give the page time to react. */
const expect = baseExpect.configure({ timeout: 15_000 });

const PLAY_URL = '/jouer';
const PRESS_BUDGET = 40;
const PASSED_STARS: StarCount = 3;
/** Pointer moves of a drag: the object follows the hand on its way. */
const DRAG_STEPS = 8;
/** Far enough from where the hand went down for a drag to start (`DRAG_THRESHOLD`). */
const DRAG_START = 24;
const SUBPIXEL = 1;
/** Side of a target for a finger (WCAG 2.5.5). */
const FINGER_TARGET = 44;
/** Changes between two reminders of the map (`HideoutPanel`). */
const REMINDER_EVERY = 10;
/** What the child presses here (rule « Cibles cliquables »). */
const TOUCH_TARGET = 48;

interface Lesson {
	id: string;
	title: string;
	/** A grand tour (ADR-088) gives no object of its own. */
	tour?: unknown;
}

interface Point {
	readonly x: number;
	readonly y: number;
}

const { message } = loadMessages();
const worlds = readJson<{ worlds: { id: string; lessons: Lesson[] }[] }>(
	'content/fr/progression/azerty-decouverte.json'
).worlds;
const catalogue = parseRewardCatalogue(readJson('content/fr/rewards/azerty-decouverte.json'));
interface Spot {
	id: string;
	label: string;
	mount: string;
}
const rules = readJson<{
	rooms: { id: string; opens: { kind: string; worldId?: string }; spots: Spot[] }[];
	decorations: Record<string, string>;
}>('content/common/hideout.json');
const TREE = 'tree';
const KITCHEN = 'kitchen';
const KITCHEN_WORLD = worlds.find(({ id }) => id === 'fr.world.cuisine');
const firstWorld = (worlds[0]?.lessons ?? []).filter((lesson) => lesson.tour === undefined);

const gateNumbers = readJson<{ numbers: { value: number; words: string }[] }>(
	'content/fr/adult/gate-numbers.json'
).numbers;

/** The name of a marked place, numbered when its room has several alike. */
function placeName(place: string): string {
	const spots = rules.rooms.find((room) => room.spots.some(({ id }) => id === place))?.spots ?? [];
	const spot = spots.find(({ id }) => id === place);
	if (!spot) return place;
	const name = message(`play_hideout_place_${spot.label.replaceAll('-', '_')}`);
	const alike = spots.filter(({ label }) => label === spot.label);
	return alike.length > 1
		? message('play_hideout_place_number', { place: name, number: alike.indexOf(spot) + 1 })
		: name;
}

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

/** What the first world gives, in the order of the catalogue. */
const FIRST_WORLD_ITEMS = firstWorld.map((lesson) => itemOf(lesson.id));

/** The marked places of an object in a room, in the order of the room. */
function placesOf(reward: RewardDefinition, roomId = TREE): string[] {
	const spots = rules.rooms.find(({ id }) => id === roomId)?.spots ?? [];
	return spots.filter(({ mount }) => mount === rules.decorations[reward.artId]).map(({ id }) => id);
}

/** The first object of the first world: it hangs, and the companion can wear it. */
const NECKLACE = FIRST_WORLD_ITEMS[0] as RewardDefinition;
const NECKLACE_PLACES = placesOf(NECKLACE);
const NECKLACE_FIRST = NECKLACE_PLACES[0] ?? '';
const NECKLACE_SECOND = NECKLACE_PLACES[1] ?? '';
/** One that stands: on the furniture or on the floor. */
const CROWN = catalogue.rewards.find(({ artId }) => artId === 'crown') as RewardDefinition;

/** An object on a marked place of the first room, as the profile keeps it. */
function kept(place: string, reward: RewardDefinition) {
	return {
		objectId: reward.id,
		roomId: TREE,
		at: { spotId: place },
		flipped: false,
		size: 'normal' as const
	};
}

function cabin(...objects: HideoutState['objects']): HideoutState {
	return { ambience: null, objects };
}

function inSentence(title: string): string {
	return title.charAt(0).toLocaleLowerCase('fr') + title.slice(1);
}

function heading(page: Page, name: string) {
	return page.getByRole('heading', { level: 1, name });
}

function button(page: Page, name: string) {
	return page.getByRole('button', { name, exact: true });
}

/** An object of « Mes objets ». */
function tile(page: Page, reward: RewardDefinition): Locator {
	return page.locator(`button[data-hideout-tile="${reward.id}"]`);
}

/** An object set down in the cabin, as a button. */
function placed(page: Page, reward: RewardDefinition): Locator {
	return page.locator(`button[data-hideout-object="${reward.id}"]`);
}

/** A place lit up, or the companion, where the object held may go. */
function target(page: Page, place: string): Locator {
	return page.locator(`button[data-hideout-target="${place}"]`);
}

/** Every object drawn in the room shown. */
function drawnObjects(page: Page): Locator {
	return page.locator('[data-hideout-scene] [data-placed-object]');
}

/** The object is drawn in the room, and its button says it is on that place. */
async function expectDrawnAt(page: Page, place: string, reward: RewardDefinition) {
	await expect(
		page.locator(`[data-placed-object="${reward.id}"] [data-decoration="${reward.artId}"]`)
	).toHaveCount(1);
	await expect(placed(page, reward)).toHaveAttribute('data-place', place);
}

function room(page: Page, id: string): Locator {
	return page.locator(`button[data-hideout-room="${id}"]`);
}

function tool(page: Page, name: string): Locator {
	return page.locator('[data-hideout-tools]').getByRole('button', { name, exact: true });
}

/** The companion of the cabin, wearing the object. */
function dinoWearing(page: Page, reward: RewardDefinition): Locator {
	return page.locator(`[data-hideout-scene] [data-story-dino] [data-items~="${reward.artId}"]`);
}

function status(page: Page): Locator {
	return page.locator('[data-hideout-status]');
}

function put(place: string, reward: RewardDefinition): string {
	return message('play_hideout_done_put', {
		place: placeName(place),
		item: inSentence(reward.title)
	});
}

/** A child who has passed the lessons of the first world. */
function firstWorldDone(name: string): Profile {
	return advancedProfile({
		name,
		passed: Object.fromEntries(firstWorld.map((lesson) => [lesson.id, PASSED_STARS]))
	});
}

/** A child who has passed every lesson: every room is open to it, the journey too. */
function everythingDone(name: string): Profile {
	return advancedProfile({
		name,
		passed: Object.fromEntries(
			worlds.flatMap(({ lessons }) => lessons.map(({ id }) => [id, PASSED_STARS]))
		)
	});
}

/** The first world passed, and one lesson of the kitchen played: two rooms. */
function kitchenOpen(name: string): Profile {
	const lessons = [...firstWorld, ...(KITCHEN_WORLD?.lessons.slice(0, 1) ?? [])];
	return advancedProfile({
		name,
		passed: Object.fromEntries(lessons.map(({ id }) => [id, PASSED_STARS]))
	});
}

async function reachMapAs(
	page: Page,
	profile: Profile,
	format: Parameters<typeof installProfile>[2] = 'current'
) {
	await openPage(page, PLAY_URL);
	await installProfile(page, profile, format);
	await reloadPage(page);
	await page.getByRole('button', { name: profile.name }).click();
	await expect(heading(page, message('play_map_title'))).toBeVisible();
}

async function openHideout(page: Page) {
	await button(page, message('play_hideout_open')).click();
	await expect(heading(page, message('play_hideout_title'))).toBeVisible();
}

async function focusByTab(page: Page, element: Locator, key: 'Tab' | 'Shift+Tab' = 'Tab') {
	await expect(element).toBeVisible();
	for (let press = 0; press < PRESS_BUDGET; press++) {
		if (await element.evaluate((node) => node === document.activeElement)) return;
		await page.keyboard.press(key);
	}
	throw new Error('The element cannot be reached with the Tab key');
}

/** The adult space asks for a number written in words. */
async function passGate(page: Page) {
	const words = (await page.locator('[data-gate-words]').textContent())?.trim();
	const asked = gateNumbers.find((entry) => entry.words === words);
	if (!asked) throw new Error(`unknown gate number: ${words}`);
	await page.getByLabel(message('adult_gate_answer_label')).fill(String(asked.value));
	await button(page, message('adult_gate_enter')).click();
	await expect(page.locator('[data-adult-home]')).toBeVisible();
}

async function centreOf(element: Locator): Promise<Point> {
	const box = await element.boundingBox();
	if (!box) throw new Error('The element is not on the screen');
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Drags an object with the mouse, in small steps as a hand does, and lets it go where `to` says:
 * read once the drag has started, when the places it may go have lit up.
 */
async function drag(page: Page, from: Locator, to: () => Promise<Point>) {
	await from.scrollIntoViewIfNeeded();
	const start = await centreOf(from);
	await page.mouse.move(start.x, start.y);
	await page.mouse.down();
	await page.mouse.move(start.x + DRAG_START, start.y - DRAG_START, { steps: 2 });
	await expect(page.locator('[data-hideout-ghost]')).toBeVisible();
	const end = await to();
	await page.mouse.move(end.x, end.y, { steps: DRAG_STEPS });
	await page.mouse.up();
	await expect(page.locator('[data-hideout-ghost]')).toHaveCount(0);
}

const onto = (element: Locator) => () => centreOf(element);

/** « Mes objets », near its title: an object of the cabin let go there goes back to it. */
function storageOf(page: Page) {
	return async () => {
		const box = await page.locator('[data-hideout-storage] h2').boundingBox();
		if (!box) throw new Error('« Mes objets » is not on the screen');
		return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
	};
}

/** A point of the drawing, as hundredths of its width and height. */
function inScene(page: Page, share: Point) {
	return async () => {
		const box = await page.locator('[data-hideout-scene]').boundingBox();
		if (!box) throw new Error('The cabin is not on the screen');
		return { x: box.x + (box.width * share.x) / 100, y: box.y + (box.height * share.y) / 100 };
	};
}

async function storedHideout(page: Page, child: Profile) {
	return (await storedRecord(page, child))?.['hideout'];
}

async function storedWorn(page: Page, child: Profile) {
	const record = await storedRecord(page, child);
	return (record?.['companion'] as { wornItemIds?: unknown } | undefined)?.wornItemIds;
}

test.describe('the hideout', () => {
	test('sets an object down by dragging it, moves it, puts it away, and keeps the cabin', async ({
		page
	}) => {
		test.slow();
		const child = firstWorldDone('Nour');
		await reachMapAs(page, child);
		await openHideout(page);
		await expect(drawnObjects(page)).toHaveCount(0);
		await expect(status(page)).toHaveText(message('play_hideout_hint'));

		await drag(page, tile(page, NECKLACE), onto(target(page, NECKLACE_FIRST)));
		await expectDrawnAt(page, NECKLACE_FIRST, NECKLACE);
		await expect(tile(page, NECKLACE)).toHaveCount(0);
		await expect(status(page)).toHaveText(put(NECKLACE_FIRST, NECKLACE));
		await expect(placed(page, NECKLACE)).toHaveAccessibleName(
			message('play_hideout_place_with', {
				place: placeName(NECKLACE_FIRST),
				item: inSentence(NECKLACE.title)
			})
		);
		await expect
			.poll(() => storedHideout(page, child))
			.toEqual(cabin(kept(NECKLACE_FIRST, NECKLACE)));

		// From one place to another: the first one is free again.
		await drag(page, placed(page, NECKLACE), onto(target(page, NECKLACE_SECOND)));
		await expectDrawnAt(page, NECKLACE_SECOND, NECKLACE);
		await expect(drawnObjects(page)).toHaveCount(1);
		await expect(status(page)).toHaveText(put(NECKLACE_SECOND, NECKLACE));
		await expect
			.poll(() => storedHideout(page, child))
			.toEqual(cabin(kept(NECKLACE_SECOND, NECKLACE)));

		// Back to « Mes objets ».
		await drag(page, placed(page, NECKLACE), storageOf(page));
		await expect(drawnObjects(page)).toHaveCount(0);
		await expect(tile(page, NECKLACE)).toBeVisible();
		await expect(status(page)).toHaveText(
			message('play_hideout_done_store', { item: inSentence(NECKLACE.title) })
		);
		await expect.poll(() => storedHideout(page, child)).toEqual(cabin());

		await drag(page, tile(page, NECKLACE), onto(target(page, NECKLACE_FIRST)));
		await expectDrawnAt(page, NECKLACE_FIRST, NECKLACE);
		await expect
			.poll(() => storedHideout(page, child))
			.toEqual(cabin(kept(NECKLACE_FIRST, NECKLACE)));
		// The last player comes back on the map at once.
		await reloadPage(page);
		await expect(heading(page, message('play_map_title'))).toBeVisible();
		await openHideout(page);
		await expectDrawnAt(page, NECKLACE_FIRST, NECKLACE);
	});

	test('dresses the companion with an object dropped on it, out of the cabin', async ({ page }) => {
		test.slow();
		const child = { ...firstWorldDone('Sami'), hideout: cabin(kept(NECKLACE_FIRST, NECKLACE)) };
		await reachMapAs(page, child);
		await openHideout(page);
		await expectDrawnAt(page, NECKLACE_FIRST, NECKLACE);
		await expect(dinoWearing(page, NECKLACE)).toHaveCount(0);

		await drag(page, placed(page, NECKLACE), onto(target(page, 'companion')));
		await expect(dinoWearing(page, NECKLACE)).toHaveCount(1);
		await expect(drawnObjects(page)).toHaveCount(0);
		await expect(status(page)).toHaveText(
			message('play_hideout_done_wear', { item: inSentence(NECKLACE.title) })
		);
		// Worn, it is back in « Mes objets », with the mark of the companion.
		await expect(tile(page, NECKLACE)).toHaveAttribute('data-worn');
		await expect(tile(page, NECKLACE)).toHaveAccessibleName(
			message('play_hideout_object_worn', { item: NECKLACE.title })
		);
		await expect.poll(() => storedHideout(page, child)).toEqual(cabin());
		await expect.poll(() => storedWorn(page, child)).toEqual([NECKLACE.id]);

		// Set down again, the companion no longer wears it.
		await drag(page, tile(page, NECKLACE), onto(target(page, NECKLACE_SECOND)));
		await expectDrawnAt(page, NECKLACE_SECOND, NECKLACE);
		await expect(dinoWearing(page, NECKLACE)).toHaveCount(0);
		await expect.poll(() => storedWorn(page, child)).toEqual([]);
	});

	test('puts an object back where it was when it is let go out of the cabin', async ({ page }) => {
		const child = { ...firstWorldDone('Lina'), hideout: cabin(kept(NECKLACE_FIRST, NECKLACE)) };
		const other = FIRST_WORLD_ITEMS.find((reward) => reward !== NECKLACE);
		if (!other) throw new Error('No other object to drag');
		await reachMapAs(page, child);
		await openHideout(page);

		// Let go on the title of the screen: nothing changes.
		await drag(page, tile(page, other), onto(heading(page, message('play_hideout_title'))));
		await expect(tile(page, other)).toHaveAttribute('aria-pressed', 'false');
		await drag(page, placed(page, NECKLACE), onto(heading(page, message('play_hideout_title'))));
		await expectDrawnAt(page, NECKLACE_FIRST, NECKLACE);
		await expect(drawnObjects(page)).toHaveCount(1);
		await expect(tile(page, other)).toBeVisible();
		await expect(status(page)).toHaveText(message('play_hideout_hint'));
		await expect(page.getByRole('alert')).toHaveCount(0);
		await expect(page.locator('[data-hideout-target]')).toHaveCount(0);
		await expect
			.poll(() => storedHideout(page, child))
			.toEqual(cabin(kept(NECKLACE_FIRST, NECKLACE)));
	});

	test('does everything with the keyboard only', async ({ page }) => {
		test.slow();
		const child = kitchenOpen('Malo');
		await reachMapAs(page, child);
		await openHideout(page);

		// The first object of « Mes objets » is reached by Tab; Enter takes it.
		await focusByTab(page, tile(page, NECKLACE));
		await page.keyboard.press('ArrowRight');
		await expect(tile(page, FIRST_WORLD_ITEMS[1] as RewardDefinition)).toBeFocused();
		await page.keyboard.press('Home');
		await expect(tile(page, NECKLACE)).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(tile(page, NECKLACE)).toHaveAttribute('aria-pressed', 'true');
		await expect(status(page)).toHaveText(
			message('play_hideout_taken_wearable', { item: NECKLACE.title })
		);
		// Its places light up as buttons, in the order of the cabin, then the companion.
		await expect(target(page, NECKLACE_FIRST)).toBeFocused();
		await expect(target(page, NECKLACE_FIRST)).toHaveAccessibleName(
			message('play_hideout_place_free', { place: placeName(NECKLACE_FIRST) })
		);
		await expect(page.locator('[data-hideout-scene] [data-mark]')).toHaveCount(
			NECKLACE_PLACES.length + 1
		);
		await page.keyboard.press('End');
		await expect(target(page, 'companion')).toBeFocused();
		await expect(target(page, 'companion')).toHaveAccessibleName(message('play_hideout_companion'));
		await page.keyboard.press('Home');
		await page.keyboard.press('Enter');
		await expectDrawnAt(page, NECKLACE_FIRST, NECKLACE);
		await expect(status(page)).toHaveText(put(NECKLACE_FIRST, NECKLACE));
		// The focus follows the object, now in the cabin.
		await expect(placed(page, NECKLACE)).toBeFocused();

		// Enter on an object of the cabin shows what can be done with it; Escape closes that first.
		await page.keyboard.press('Enter');
		await expect(status(page)).toHaveText(message('play_hideout_selected'));
		await expect(page.locator('[data-hideout-tools]')).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(page.locator('[data-hideout-tools]')).toHaveCount(0);
		await expect(placed(page, NECKLACE)).toBeFocused();
		await expect(heading(page, message('play_hideout_title'))).toBeVisible();

		// « Déplacer »: taken, then put back by Escape, then set down on its second place.
		const move = async () => {
			await page.keyboard.press('Enter');
			await focusByTab(page, tool(page, message('play_hideout_tool_move')));
			await page.keyboard.press('Enter');
			await expect(target(page, NECKLACE_SECOND)).toBeFocused();
		};
		await move();
		await page.keyboard.press('Escape');
		await expect(placed(page, NECKLACE)).toBeFocused();
		await expect(page.locator('[data-hideout-target]')).toHaveCount(0);
		await move();
		await page.keyboard.press('Enter');
		await expectDrawnAt(page, NECKLACE_SECOND, NECKLACE);
		await expect(placed(page, NECKLACE)).toBeFocused();

		// Turned, enlarged and moved by steps, the tools staying open.
		await page.keyboard.press('Enter');
		for (const [name, done] of [
			['play_hideout_tool_flip', 'play_hideout_done_flip'],
			['play_hideout_tool_larger', 'play_hideout_done_larger']
		] as const) {
			await focusByTab(page, tool(page, message(name)));
			await page.keyboard.press('Enter');
			await expect(status(page)).toHaveText(message(done, { item: inSentence(NECKLACE.title) }));
		}
		await focusByTab(page, tool(page, message('play_hideout_nudge_right')));
		await page.keyboard.press('Enter');
		await expect(status(page)).toHaveText(
			message('play_hideout_moved_right', { item: NECKLACE.title })
		);
		await expect
			.poll(async () => ((await storedHideout(page, child)) as HideoutState).objects)
			.toEqual([
				{
					objectId: NECKLACE.id,
					roomId: TREE,
					at: { x: expect.any(Number), y: expect.any(Number) },
					flipped: true,
					size: 'large'
				}
			]);

		// To the kitchen with the object in hand.
		await focusByTab(page, tool(page, message('play_hideout_tool_move')), 'Shift+Tab');
		await page.keyboard.press('Enter');
		await focusByTab(page, room(page, KITCHEN), 'Shift+Tab');
		await page.keyboard.press('Enter');
		await expect(room(page, KITCHEN)).toHaveAttribute('aria-current', 'true');
		const inKitchen = placesOf(NECKLACE, KITCHEN)[0] ?? '';
		await focusByTab(page, target(page, inKitchen));
		await page.keyboard.press('Enter');
		await expectDrawnAt(page, inKitchen, NECKLACE);

		// Onto the companion, then off it.
		await page.keyboard.press('Enter');
		await focusByTab(page, tool(page, message('play_hideout_tool_wear')));
		await page.keyboard.press('Enter');
		await expect(dinoWearing(page, NECKLACE)).toHaveCount(1);
		await expect(drawnObjects(page)).toHaveCount(0);
		await expect(tile(page, NECKLACE)).toBeFocused();
		await page.keyboard.press('Enter');
		await focusByTab(page, button(page, message('play_hideout_tool_store')));
		await page.keyboard.press('Enter');
		await expect(dinoWearing(page, NECKLACE)).toHaveCount(0);
		await expect(status(page)).toHaveText(
			message('play_hideout_done_take_off', { item: inSentence(NECKLACE.title) })
		);
		await expect(tile(page, NECKLACE)).toBeFocused();
		await expect.poll(() => storedWorn(page, child)).toEqual([]);

		// « Poser où il y a de la place » asks for no aim at all.
		await page.keyboard.press('Enter');
		await focusByTab(page, button(page, message('play_hideout_anywhere')));
		await page.keyboard.press('Enter');
		await expectDrawnAt(page, inKitchen, NECKLACE);

		// « Ranger la pièce », then « Annuler ».
		await focusByTab(page, button(page, message('play_hideout_clear')));
		await page.keyboard.press('Enter');
		await expect(drawnObjects(page)).toHaveCount(0);
		await focusByTab(page, button(page, message('play_hideout_undo')), 'Shift+Tab');
		await page.keyboard.press('Enter');
		await expectDrawnAt(page, inKitchen, NECKLACE);

		// Nothing held, Escape leaves the cabin.
		await page.keyboard.press('Escape');
		await expect(heading(page, message('play_map_title'))).toBeVisible();
	});

	test('sets down anywhere and puts away with clicks, without dragging', async ({ page }) => {
		test.slow();
		const child = everythingDone('Eli');
		await reachMapAs(page, child);
		await openHideout(page);

		await tile(page, NECKLACE).click();
		await expect(tile(page, NECKLACE)).toHaveAttribute('aria-pressed', 'true');
		await target(page, NECKLACE_SECOND).click();
		await expectDrawnAt(page, NECKLACE_SECOND, NECKLACE);

		// A place taken is not offered: nothing set down is ever pushed away.
		await tile(page, CROWN).click();
		await expect(target(page, NECKLACE_SECOND)).toHaveCount(0);
		// A click on the floor, beside every place: it lands there.
		const floor = await inScene(page, { x: 24, y: 94 })();
		await page.mouse.click(floor.x, floor.y);
		await expectDrawnAt(page, 'free', CROWN);
		await expect(status(page)).toHaveText(
			message('play_hideout_done_put_here', { item: inSentence(CROWN.title) })
		);

		// Taken again, a click out of the cabin puts it back.
		await placed(page, CROWN).click();
		await tool(page, message('play_hideout_tool_move')).click();
		await heading(page, message('play_hideout_title')).click();
		await expect(page.locator('[data-hideout-target]')).toHaveCount(0);
		await expectDrawnAt(page, 'free', CROWN);

		await placed(page, CROWN).click();
		await tool(page, message('play_hideout_tool_store')).click();
		await expect(drawnObjects(page)).toHaveCount(1);
		await expect(tile(page, CROWN)).toBeVisible();

		await placed(page, NECKLACE).click();
		await tool(page, message('play_hideout_tool_wear')).click();
		await expect(dinoWearing(page, NECKLACE)).toHaveCount(1);
		await expect.poll(() => storedHideout(page, child)).toEqual(cabin());
		await expect.poll(() => storedWorn(page, child)).toEqual([NECKLACE.id]);

		// « Annuler », one change at a time, back to the crown on the floor.
		await button(page, message('play_hideout_undo')).click();
		await expect(dinoWearing(page, NECKLACE)).toHaveCount(0);
		await button(page, message('play_hideout_undo')).click();
		await expect(drawnObjects(page)).toHaveCount(2);
		await expect(status(page)).toHaveText(message('play_hideout_undone'));
	});

	test(
		'keeps in the cabin an object that an older version had also left on the companion',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const before = firstWorldDone('Tom');
			const child = {
				...before,
				hideout: cabin(kept(NECKLACE_FIRST, NECKLACE)),
				companion: { ...before.companion, wornItemIds: [NECKLACE.id] }
			};
			await reachMapAs(page, child);
			await openHideout(page);
			await expectDrawnAt(page, NECKLACE_FIRST, NECKLACE);
			await expect(dinoWearing(page, NECKLACE)).toHaveCount(0);
			await expect(tile(page, NECKLACE)).toHaveCount(0);
		}
	);

	test(
		'welcomes a new child in an empty cabin, with nothing to unlock in sight',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, advancedProfile({ name: 'Iris', passed: {} }));
			await openHideout(page);
			await expect(status(page)).toHaveText(message('play_hideout_welcome'));
			await expect(drawnObjects(page)).toHaveCount(0);
			await expect(page.locator('[data-hideout-storage]')).toHaveCount(0);
			await expect(
				page.locator('[data-silhouette], [data-owned="false"], [data-locked]')
			).toHaveCount(0);
			// Nothing to choose: only the way out.
			await expect(page.locator('[data-hideout-scene] button')).toHaveCount(0);
		}
	);

	test(
		'shows every object won in « Mes objets », and the cabin empty, without a counter',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, firstWorldDone('Jade'));
			await openHideout(page);
			await expect(status(page)).toHaveText(message('play_hideout_hint'));
			for (const reward of FIRST_WORLD_ITEMS) {
				await expect(tile(page, reward)).toHaveAccessibleName(reward.title);
			}
			// Only what was won: nothing of the next world, not even a shadow of it.
			const notWon = itemOf(worlds[1]?.lessons[0]?.id ?? '');
			await expect(tile(page, notWon)).toHaveCount(0);
			await expect(page.locator('[data-hideout-storage]')).not.toContainText(/\d/);
			await expect(page.locator('[data-hideout-scene] [data-mark]')).toHaveCount(0);
		}
	);

	test('offers the hideout from the map only', CHROMIUM_ONLY, async ({ page }) => {
		await reachMapAs(page, firstWorldDone('Sacha'));
		await expect(button(page, message('play_hideout_open'))).toBeVisible();
		const lesson = firstWorld[0] as Lesson;
		// The first world, finished, is folded on arrival (audit E-19): opened to play it again.
		await openWorld(page, worlds[0]?.id ?? '');
		await page.getByRole('button', { name: lesson.title }).click();
		await throughStory(page, heading(page, lesson.title));
		await expect(button(page, message('play_companion_open'))).toBeVisible();
		await expect(button(page, message('play_hideout_open'))).toHaveCount(0);
	});
});

test.describe('the rooms of the hideout', () => {
	test(
		'opens a room by what was played, and shows nothing of the others',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, firstWorldDone('Ana'));
			await openHideout(page);
			await expect(page.locator('[data-hideout-rooms]')).toHaveCount(0);

			await reachMapAs(page, kitchenOpen('Bilal'));
			await openHideout(page);
			await expect(page.locator('[data-hideout-room]')).toHaveCount(2);
		}
	);

	test(
		'opens every room to a child who has been everywhere, each drawn and named',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, everythingDone('Cléo'));
			await openHideout(page);
			await expect(page.locator('[data-hideout-room]')).toHaveCount(rules.rooms.length);
			for (const { id, spots } of rules.rooms) {
				await room(page, id).click();
				await expect(page.locator(`[data-hideout-scene] [data-room="${id}"]`)).toBeVisible();
				await tile(page, CROWN).click();
				await expect(page.locator('[data-hideout-target]')).toHaveCount(
					spots.filter(({ mount }) => mount === 'stand').length + (CROWN.kind === 'item' ? 1 : 0)
				);
				await page.keyboard.press('Escape');
				const box = await room(page, id).boundingBox();
				expect(box?.height ?? 0, id).toBeGreaterThanOrEqual(TOUCH_TARGET);
				expect(box?.width ?? 0, id).toBeGreaterThanOrEqual(TOUCH_TARGET);
			}
		}
	);

	test(
		'carries an object dropped on the name of a room into it',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const child = kitchenOpen('Dina');
			await reachMapAs(page, child);
			await openHideout(page);
			await drag(page, tile(page, NECKLACE), onto(room(page, KITCHEN)));
			await expect(room(page, KITCHEN)).toHaveAttribute('aria-current', 'true');
			await expectDrawnAt(page, placesOf(NECKLACE, KITCHEN)[0] ?? '', NECKLACE);
			await room(page, TREE).click();
			await expect(drawnObjects(page)).toHaveCount(0);
		}
	);

	test(
		'keeps the mood chosen, and gives it back when it is pressed again',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const child = firstWorldDone('Élio');
			await reachMapAs(page, child);
			await openHideout(page);
			const scene = page.locator('[data-hideout-scene] [data-room]');
			for (const ambience of ['day', 'evening', 'party']) {
				const mood = page.locator(`[data-hideout-ambience="${ambience}"]`);
				await mood.click();
				await expect(mood).toHaveAttribute('aria-pressed', 'true');
				await expect(scene).toHaveAttribute('data-ambience', ambience);
			}
			await expect
				.poll(async () => ((await storedHideout(page, child)) as HideoutState).ambience)
				.toBe('party');
			await page.locator('[data-hideout-ambience="party"]').click();
			await expect(scene).not.toHaveAttribute('data-ambience', /./);
		}
	);

	test(
		'says now and then that the map is there, and never more',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, {
				...firstWorldDone('Éva'),
				hideout: cabin(kept(NECKLACE_FIRST, NECKLACE))
			});
			await openHideout(page);
			await placed(page, NECKLACE).click();
			const reminder = message('play_hideout_map_reminder');
			for (let change = 1; change <= REMINDER_EVERY + 1; change++) {
				await tool(page, message('play_hideout_tool_flip')).click();
				if (change === REMINDER_EVERY) await expect(status(page)).toContainText(reminder);
				else await expect(status(page)).not.toContainText(reminder);
			}
		}
	);

	test('sorts « Mes objets » by family', CHROMIUM_ONLY, async ({ page }) => {
		await reachMapAs(page, {
			...everythingDone('Fanny'),
			earnedRewardIds: catalogue.rewards.map(({ id }) => id)
		});
		await openHideout(page);
		const all = await page.locator('[data-hideout-tile]').count();
		await page.locator('[data-hideout-family="keys"]').click();
		await expect(page.locator('[data-hideout-storage] h2')).toHaveText(
			message('play_hideout_family_keys')
		);
		expect(await page.locator('[data-hideout-tile]').count()).toBeLessThan(all);
		await page.locator('[data-hideout-family="all"]').click();
		await expect(page.locator('[data-hideout-tile]')).toHaveCount(all);
	});

	test(
		'answers a touch and sends the companion to the object, never in calm motion',
		CHROMIUM_ONLY,
		async ({ page }) => {
			const child = {
				...firstWorldDone('Gaël'),
				hideout: cabin(kept(NECKLACE_SECOND, NECKLACE))
			};
			await reachMapAs(page, child);
			await openHideout(page);
			const companion = page.locator('[data-companion-at]');
			const before = await companion.getAttribute('data-companion-at');
			await placed(page, NECKLACE).click();
			await expect(page.locator('[data-reaction]')).toHaveCount(1);
			await expect(companion).not.toHaveAttribute('data-companion-at', before ?? '');

			await reachMapAs(page, {
				...child,
				name: 'Hugo',
				id: 'p-calm',
				settings: { ...child.settings, motion: 'reduced' }
			});
			await openHideout(page);
			await placed(page, NECKLACE).click();
			await expect(page.locator('[data-hideout-tools]')).toBeVisible();
			await expect(page.locator('[data-reaction]')).toHaveCount(0);
			await expect(companion).toHaveAttribute('data-companion-at', before ?? '');
		}
	);
});

test.describe('a cabin furnished before there were rooms', () => {
	/** One object on each place of version 24: all ten of them. */
	const FULL = (rules.rooms[0]?.spots ?? []).reduce<HideoutState['objects'][number][]>(
		(objects, spot) => {
			const reward = catalogue.rewards.find(
				(one) =>
					rules.decorations[one.artId] === spot.mount &&
					one.condition.kind === 'lesson-passed' &&
					!objects.some(({ objectId }) => objectId === one.id)
			);
			return reward ? [...objects, kept(spot.id, reward)] : objects;
		},
		[]
	);

	async function expectFull(page: Page) {
		await expect(drawnObjects(page)).toHaveCount(FULL.length);
		for (const { objectId, at } of FULL) {
			await expect(page.locator(`button[data-hideout-object="${objectId}"]`)).toHaveAttribute(
				'data-place',
				'spotId' in at ? at.spotId : ''
			);
		}
	}

	test('keeps every object where it was, after a reload and through a backup file', async ({
		page,
		browser
	}) => {
		test.slow();
		expect(FULL).toHaveLength(10);
		const child = { ...everythingDone('Inès'), hideout: cabin(...FULL) };
		await reachMapAs(page, child, 'version-24');
		expect((await storedRecord(page, child))?.['schemaVersion']).toBe(24);
		await openHideout(page);
		await expectFull(page);

		// A first change writes the profile in its new format: the nine others do not move.
		await page.locator('[data-hideout-ambience="day"]').click();
		await expect.poll(() => storedHideout(page, child)).toEqual({ ambience: 'day', objects: FULL });
		await reloadPage(page);
		await expect(heading(page, message('play_map_title'))).toBeVisible();
		await openHideout(page);
		await expectFull(page);

		await openPage(page, '/adulte');
		await passGate(page);
		const downloading = page.waitForEvent('download');
		await page.locator('[data-backup-all]').click();
		const file = await (await downloading).path();

		const elsewhere = await (await browser.newContext()).newPage();
		await openPage(elsewhere, '/adulte');
		await passGate(elsewhere);
		await elsewhere.locator('[data-backup-load] input[type="file"]').setInputFiles({
			name: 'sauvegarde.json',
			mimeType: 'application/json',
			buffer: readFileSync(file)
		});
		await expect(elsewhere.locator('[data-import-result]')).toHaveAttribute(
			'data-import-result',
			'ok'
		);
		await openPage(elsewhere, PLAY_URL);
		await elsewhere.getByRole('button', { name: child.name }).click();
		await expect(heading(elsewhere, message('play_map_title'))).toBeVisible();
		await openHideout(elsewhere);
		await expectFull(elsewhere);
		await elsewhere.context().close();
	});
});

test.describe('the sentence of the hideout, said when the child asks for it (answer C4)', () => {
	const HINT = message('play_hideout_hint');
	const listen = (page: Page) =>
		page
			.locator('[data-hideout-said]')
			.getByRole('button', { name: message('ui_listen_start'), exact: true });

	function hearingChild(name: string): Profile {
		const profile = firstWorldDone(name);
		return { ...profile, settings: { ...profile.settings, voiceEnabled: true } };
	}

	test('offers to hear it once it is recorded, and never says it by itself', async ({ page }) => {
		await noteVoice(page);
		await recordOnly(page, [HINT]);
		await reachMapAs(page, hearingChild('Yaël'));
		await openHideout(page);
		await expect(status(page)).toHaveText(HINT);
		await expect(listen(page)).toBeVisible();
		expect(await playedOf(page, [HINT])).toEqual([]);

		await listen(page).click();
		await expect.poll(() => playedOf(page, [HINT])).toEqual([voiceKey(HINT)]);
		await endVoice(page);
		// An object taken replaces the sentence: its Listen goes with it, and comes back after.
		await tile(page, NECKLACE).click();
		await expect(listen(page)).toHaveCount(0);
		await page.keyboard.press('Escape');
		await expect(status(page)).toHaveText(HINT);
		await expect(listen(page)).toBeVisible();
	});

	test('shows no Listen beside it while it is not recorded', CHROMIUM_ONLY, async ({ page }) => {
		await recordOnly(page, []);
		await reachMapAs(page, hearingChild('Yanis'));
		await openHideout(page);
		await expect(status(page)).toHaveText(HINT);
		await expect(page.locator('[data-hideout-said]').getByRole('button')).toHaveCount(0);
	});

	test('has no axe violation with the Listen beside the sentence', async ({ page }) => {
		await recordOnly(page, [HINT]);
		await reachMapAs(page, hearingChild('Yuna'));
		await openHideout(page);
		await expect(listen(page)).toBeVisible();

		await expectNoAxeViolation(page);
	});
});

test.describe('the hideout under a finger', () => {
	test.use({ hasTouch: true });

	test('sets an object down with a finger', CHROMIUM_ONLY, async ({ page }) => {
		const child = firstWorldDone('Noé');
		await reachMapAs(page, child);
		await openHideout(page);
		const session = await page.context().newCDPSession(page);
		const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', point?: Point) =>
			session.send('Input.dispatchTouchEvent', {
				type,
				touchPoints: point ? [{ x: point.x, y: point.y }] : []
			});

		const start = await centreOf(tile(page, NECKLACE));
		await touch('touchStart', start);
		await touch('touchMove', { x: start.x + DRAG_START, y: start.y - DRAG_START });
		await expect(page.locator('[data-hideout-ghost]')).toBeVisible();
		const end = await centreOf(target(page, NECKLACE_FIRST));
		for (let step = 1; step <= DRAG_STEPS; step++) {
			await touch('touchMove', {
				x: start.x + ((end.x - start.x) * step) / DRAG_STEPS,
				y: start.y + ((end.y - start.y) * step) / DRAG_STEPS
			});
		}
		await touch('touchEnd');
		await expectDrawnAt(page, NECKLACE_FIRST, NECKLACE);
		await expect(status(page)).toHaveText(put(NECKLACE_FIRST, NECKLACE));
		await expect
			.poll(() => storedHideout(page, child))
			.toEqual(cabin(kept(NECKLACE_FIRST, NECKLACE)));
	});
});

test.describe('the hideout on a laptop and on a phone', () => {
	const SCREENS = [
		{ width: 1280, height: 720, beside: true },
		{ width: 1366, height: 625, beside: true },
		{ width: 390, height: 844, beside: false }
	] as const;

	for (const screen of SCREENS) {
		test(
			`fits ${screen.width} × ${screen.height}, « Mes objets » in view, nothing sideways`,
			CHROMIUM_ONLY,
			async ({ page }) => {
				await page.setViewportSize({ width: screen.width, height: screen.height });
				await reachMapAs(page, firstWorldDone('Lou'));
				await openHideout(page);
				const scene = await page.locator('[data-hideout-scene]').boundingBox();
				const storage = await page.locator('[data-hideout-storage] h2').boundingBox();
				const object = await page.locator('button[data-hideout-tile]').first().boundingBox();
				if (!scene || !storage || !object) throw new Error('The cabin is not on the screen');
				expect(scene.y + scene.height).toBeLessThanOrEqual(screen.height + SUBPIXEL);
				expect(object.y + object.height, 'an object in view').toBeLessThanOrEqual(
					screen.height + SUBPIXEL
				);
				if (screen.beside) {
					expect(storage.x, '« Mes objets » beside the cabin').toBeGreaterThanOrEqual(
						scene.x + scene.width
					);
				} else {
					expect(storage.y, '« Mes objets » under the cabin').toBeGreaterThanOrEqual(
						scene.y + scene.height
					);
					expect(scene.width, 'the cabin as wide as the screen allows').toBeGreaterThan(
						screen.width * 0.8
					);
				}
				for (const reward of FIRST_WORLD_ITEMS) {
					const box = await tile(page, reward).boundingBox();
					expect(box?.width ?? 0, 'a target for a finger').toBeGreaterThanOrEqual(FINGER_TARGET);
					expect(box?.height ?? 0, 'a target for a finger').toBeGreaterThanOrEqual(FINGER_TARGET);
				}
				const sideways = await page.evaluate(
					() => document.documentElement.scrollWidth - document.documentElement.clientWidth
				);
				expect(sideways, 'nothing scrolls sideways').toBeLessThanOrEqual(SUBPIXEL);
			}
		);
	}
});

test.describe('the hideout, light and dark themes', () => {
	test('has no axe violation in an empty cabin', async ({ page }) => {
		await reachMapAs(page, advancedProfile({ name: 'Axelle', passed: {} }));
		await openHideout(page);
		await expectNoAxeViolation(page);
	});

	test('has no axe violation in a furnished cabin, and with an object taken', async ({ page }) => {
		await reachMapAs(page, {
			...firstWorldDone('Basile'),
			hideout: cabin(kept(NECKLACE_FIRST, NECKLACE))
		});
		await openHideout(page);
		await expectNoAxeViolation(page);
		await placed(page, NECKLACE).click();
		await expect(page.locator('[data-hideout-tools]')).toBeVisible();
		await expectNoAxeViolation(page);
		await tool(page, message('play_hideout_tool_move')).click();
		await expect(target(page, NECKLACE_SECOND)).toBeFocused();
		await expectNoAxeViolation(page);
	});

	test(
		'has no axe violation with every room open and everything won',
		CHROMIUM_ONLY,
		async ({ page }) => {
			await reachMapAs(page, everythingDone('Jules'));
			await openHideout(page);
			await expectNoAxeViolation(page);
		}
	);
});
