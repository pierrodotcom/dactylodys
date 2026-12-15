import { describe, expect, it } from 'vitest';
import { validateStory } from '$lib/engine/story';
import { STORY_ART_IDS } from '$lib/ui/story/art-ids';
import { progressionFor } from './content';
import { STORY, notYetTold, openingArts, storyFor, wholeStory } from './story';

const progression = progressionFor('fr-fr-azerty-pc');

describe('the shipped story', () => {
	it('follows the shipped progression, every world and every lesson', () => {
		expect(progression).toBeDefined();
		if (!progression) return;
		expect(storyFor(progression)).toBe(STORY);
		expect(validateStory(STORY, progression)).toEqual([]);
	});

	it('tells 46 moments: an opening and an ending per world, a line per lesson', () => {
		expect(wholeStory(STORY)).toHaveLength(46);
	});

	it('has a drawing for every picture it names, and no drawing it does not name', () => {
		const named = wholeStory(STORY).map((moment) => moment.art);
		expect(new Set(named).size).toBe(named.length);
		expect([...named].sort()).toEqual([...STORY_ART_IDS].sort());
	});
});

describe('openingArts', () => {
	it('gives each world of the progression the picture that opens it, in the order of the worlds', () => {
		const arts = openingArts(STORY);
		expect([...arts.keys()]).toEqual(progression?.worlds.map((world) => world.id));
		for (const world of STORY.worlds) {
			expect(arts.get(world.worldId)).toBe(world.openingArt);
			expect(STORY_ART_IDS).toContain(world.openingArt);
		}
	});

	it('gives no picture without a story', () => {
		expect(openingArts(undefined).size).toBe(0);
	});
});

describe('notYetTold', () => {
	it('keeps only the moments whose picture was not told yet, in their order', () => {
		const [opening, line, other] = wholeStory(STORY);
		if (!opening || !line || !other) throw new Error('The story is too short for this test');
		expect(notYetTold([opening, line, other], new Set([line.art]))).toEqual([opening, other]);
		expect(notYetTold([opening], new Set([opening.art]))).toEqual([]);
	});
});
