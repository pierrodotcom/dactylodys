import { describe, expect, it } from 'vitest';
import { lessonIds } from '$lib/engine/progression/definition';
import type { LessonProgress } from '$lib/engine/progression/types';
import type { KeyboardSample } from '$lib/state/types';
import { progressionFor } from '../jouer/content';
import { createProfile, parseProfile } from '$lib/state/profile';
import { MINUTE_TEXTS, nextMinute, withKeyboardSample } from './minute';

const progression = progressionFor('fr-fr-azerty-pc');
if (!progression) throw new Error('no progression');
const PASSED: LessonProgress = { bestAccuracy: 95, stars: 3, attempts: 1, lastPlayedAt: 0 };

function childAfter(lessonId: string | null, keyboardSamples: readonly KeyboardSample[] = []) {
	const ids = lessonIds(progression as NonNullable<typeof progression>);
	const passed = lessonId === null ? [] : ids.slice(0, ids.indexOf(lessonId) + 1);
	return {
		progress: { chars: {}, lessons: Object.fromEntries(passed.map((id) => [id, PASSED])) },
		keyboardSamples
	};
}

describe('withKeyboardSample', () => {
	it('adds a minute after the others, in a profile that still reads', () => {
		const child = createProfile({ id: 'p', name: 'Lou', now: 1, platform: 'pc' });
		const sample = {
			measuredAt: 2,
			textId: 'fr.minute-text.petit-dino',
			wordsPerMinute: 9,
			accuracy: 90
		};
		const twice = withKeyboardSample(withKeyboardSample(child, sample), {
			...sample,
			measuredAt: 3
		});
		expect(twice.keyboardSamples.map(({ measuredAt }) => measuredAt)).toEqual([2, 3]);
		expect(parseProfile(JSON.parse(JSON.stringify(twice)))).toEqual(twice);
	});
});

describe('nextMinute', () => {
	it('says after which lesson the measure opens, and opens it there', () => {
		const first = nextMinute(progression, childAfter(null));
		expect(first).toEqual({ text: null, afterLessonId: 'fr.lesson.virgule-point' });
		expect(nextMinute(progression, childAfter('fr.lesson.comete-cedille-u-grave')).text).toBeNull();
		expect(nextMinute(progression, childAfter('fr.lesson.virgule-point')).text?.id).toBe(
			'fr.minute-text.petit-dino'
		);
	});

	it('goes through every text before one comes back', () => {
		const samples: KeyboardSample[] = [];
		while (samples.length < MINUTE_TEXTS.texts.length) {
			const { text } = nextMinute(progression, childAfter('fr.lesson.reparer-message', samples));
			samples.push({ measuredAt: 1, textId: text?.id ?? '', wordsPerMinute: 9, accuracy: 90 });
		}
		expect(new Set(samples.map(({ textId }) => textId)).size).toBe(MINUTE_TEXTS.texts.length);
	});
});
