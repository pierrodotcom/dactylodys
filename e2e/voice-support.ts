import type { Page } from '@playwright/test';
import { voiceKey } from '../src/lib/audio/voice-key';
import { readJson } from './support';

/*
 * The recorded voice in a test: no sentence of a new screen is recorded yet, so the test serves a
 * manifest that names it, and notes what an audio element is asked to play (Q-06). The voice depends
 * on the engine: a test that hears it runs on the three of them.
 */

const MANIFEST_URL = '**/voice/fr/manifest.json';
const manifest = readJson<{ clips: Record<string, { file: string; durationMs: number }> }>(
	'static/voice/fr/manifest.json'
);

/** A clip for each of these sentences. */
function clipsOf(texts: readonly string[]) {
	return Object.fromEntries(
		texts.map((text) => {
			const key = voiceKey(text);
			return [key, { file: `${key}.mp3`, durationMs: 1000 }] as const;
		})
	);
}

/** The published voice, and a clip for each of these sentences besides. */
export async function recordAlso(page: Page, texts: readonly string[]): Promise<void> {
	const served = { ...manifest, clips: { ...manifest.clips, ...clipsOf(texts) } };
	await page.route(MANIFEST_URL, (route) => route.fulfill({ json: served }));
}

/**
 * A voice that has these sentences and no other: what the site publishes never changes what the
 * test hears (L-195).
 */
export async function recordOnly(page: Page, texts: readonly string[]): Promise<void> {
	const served = { ...manifest, clips: clipsOf(texts) };
	await page.route(MANIFEST_URL, (route) => route.fulfill({ json: served }));
}

/**
 * An audio element that notes the file it is asked to play, and plays until the test ends it
 * (`endVoice`): the sentence being said stays on screen as long as the test looks at it.
 */
export async function noteVoice(page: Page): Promise<void> {
	await page.addInitScript(() => {
		const played: string[] = [];
		const playing: EventTarget[] = [];
		class NotedAudio extends EventTarget {
			src: string;
			constructor(src = '') {
				super();
				this.src = src;
			}
			play() {
				played.push(this.src);
				playing.push(this);
				return Promise.resolve();
			}
			pause() {}
		}
		Object.assign(window, {
			Audio: NotedAudio,
			playedSounds: played,
			endVoice: () => playing.at(-1)?.dispatchEvent(new Event('ended'))
		});
	});
}

/** The files played for these sentences, in the order they were played. */
export async function playedOf(page: Page, texts: readonly string[]): Promise<string[]> {
	const keys = texts.map(voiceKey);
	const played = await page.evaluate(
		() => (window as unknown as { playedSounds: string[] }).playedSounds
	);
	return played
		.map((url) => keys.find((key) => url.includes(key)) ?? '')
		.filter((key) => key !== '');
}

/** The sentence being said comes to its end. */
export async function endVoice(page: Page): Promise<void> {
	await page.evaluate(() => (window as unknown as { endVoice: () => void }).endVoice());
}
