import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isNoteOfferedAfter, isNoteOpen, parseNoteBank } from './free-note';
import { parseProgression } from './progression/definition';

const readJson = (path: string): unknown => JSON.parse(readFileSync(`content/fr/${path}`, 'utf8'));
const DATA = readJson('free-notes/base.json') as { starters: Record<string, unknown>[] };
const RAW = readJson('progression/azerty-decouverte.json') as { rules: Record<string, unknown> };
const PROGRESSION = parseProgression(RAW);

describe('the beginnings of the free note', () => {
	it('are twenty, all different, each with three different ideas', () => {
		const { starters } = parseNoteBank(DATA);
		expect(starters).toHaveLength(20);
		expect(new Set(starters.map(({ start }) => start)).size).toBe(20);
		expect(new Set(starters.flatMap(({ ideas }) => ideas)).size).toBe(60);
	});

	it.each([
		['two ideas', { ideas: ['a', 'b'] }],
		['an unknown property', { score: 1 }],
		['an empty beginning', { start: ' ' }],
		['an identifier of another language', { id: 'en.free-note.x' }]
	])('refuse %s', (_name, change) => {
		const starters = [{ ...DATA.starters[0], ...change }];
		expect(() => parseNoteBank({ ...DATA, starters })).toThrow(/starters\[0\]/);
	});
});

describe('where the free note is offered', () => {
	it('opens on the map with the third world, never before', () => {
		const third = PROGRESSION.worlds[2]?.lessons[0]?.id;
		expect(isNoteOpen(PROGRESSION, (id) => id === third)).toBe(true);
		expect(isNoteOpen(PROGRESSION, (id) => id !== third)).toBe(false);
		const { freeNote, ...rules } = PROGRESSION.rules;
		expect(freeNote?.fromWorld).toBe(3);
		expect(isNoteOpen({ ...PROGRESSION, rules }, () => true)).toBe(false);
	});

	it('is offered after some lessons only', () => {
		const offered = PROGRESSION.worlds.map(
			(world) => world.lessons.filter(({ id }) => isNoteOfferedAfter(PROGRESSION, id)).length
		);
		expect(offered).toEqual([0, 0, 1, 1, 1, 2]);
	});

	it('refuses a lesson that comes before it is open', () => {
		const freeNote = { fromWorld: 3, afterLessons: ['fr.lesson.tartine-t-n'] };
		expect(() => parseProgression({ ...RAW, rules: { ...RAW.rules, freeNote } })).toThrow(
			/afterLessons\[0\]/
		);
	});
});
