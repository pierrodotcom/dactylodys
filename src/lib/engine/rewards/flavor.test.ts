import fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lessonIds, parseProgression } from '../progression/definition';
import { guestGroup, lessonFlavors } from './flavor';

const SHIPPED = parseProgression(
	JSON.parse(readFileSync('content/fr/progression/azerty-decouverte.json', 'utf8')) as unknown
);

describe('lessonFlavors', () => {
	it('ranks every lesson of the progression in its order, with the theme of its world', () => {
		const flavors = lessonFlavors([SHIPPED]);
		const ids = lessonIds(SHIPPED);

		expect([...flavors.keys()]).toEqual(ids);
		for (const world of SHIPPED.worlds) {
			for (const lesson of world.lessons) {
				expect(flavors.get(lesson.id)).toEqual({
					rank: ids.indexOf(lesson.id),
					themeId: world.themeId
				});
			}
		}
	});

	it('keeps the first progression that names a lesson', () => {
		const first = { worlds: [{ themeId: 'a', lessons: [{ id: 'x' }, { id: 'y' }] }] };
		const second = { worlds: [{ themeId: 'b', lessons: [{ id: 'y' }] }] };

		expect(lessonFlavors([first, second]).get('y')).toEqual({ rank: 1, themeId: 'a' });
	});

	it('knows no lesson without a progression', () => {
		expect(lessonFlavors([]).size).toBe(0);
	});
});

describe('guestGroup', () => {
	it('never sends the guest on the first group of a play that has more than one', () => {
		fc.assert(
			fc.property(fc.nat(200), fc.integer({ min: 2, max: 20 }), (rank, groups) => {
				const group = guestGroup(rank, groups);
				expect(group).toBeGreaterThanOrEqual(1);
				expect(group).toBeLessThan(groups);
			})
		);
	});

	it('moves the guest to another group from one lesson to the next', () => {
		fc.assert(
			fc.property(fc.nat(200), fc.integer({ min: 3, max: 20 }), (rank, groups) => {
				expect(guestGroup(rank + 1, groups)).not.toBe(guestGroup(rank, groups));
			})
		);
	});

	it('sends it on the only group of a play of one group, and counts no rank as rank 0', () => {
		expect(guestGroup(5, 1)).toBe(0);
		expect(guestGroup(-3, 4)).toBe(guestGroup(0, 4));
		expect(guestGroup(Number.NaN, 4)).toBe(1);
	});
});
