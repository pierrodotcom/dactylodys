import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { sceneGroups } from './rhythm';

describe('sceneGroups', () => {
	it('puts a scene at the third, at two thirds and at the end of a play', () => {
		expect(sceneGroups(9, { scenes: 3 })).toEqual([2, 5, 8]);
		expect(sceneGroups(8, { scenes: 3 })).toEqual([2, 5, 7]);
		expect(sceneGroups(12, { scenes: 3 })).toEqual([3, 7, 11]);
	});

	it('gives one to each group of a play shorter than its scenes', () => {
		expect(sceneGroups(2, { scenes: 3 })).toEqual([0, 1]);
		expect(sceneGroups(1, { scenes: 3 })).toEqual([0]);
	});

	it('always ends with one, evenly spread, in order', () => {
		fc.assert(
			fc.property(
				fc.integer({ min: 1, max: 20 }),
				fc.integer({ min: 1, max: 6 }),
				(groupCount, scenes) => {
					const groups = sceneGroups(groupCount, { scenes });
					expect(groups.at(-1)).toBe(groupCount - 1);
					expect(groups).toHaveLength(Math.min(groupCount, scenes));
					const waits = groups.map((group, index) => group - (groups[index - 1] ?? -1));
					expect(Math.max(...waits) - Math.min(...waits)).toBeLessThanOrEqual(1);
				}
			)
		);
	});
});
