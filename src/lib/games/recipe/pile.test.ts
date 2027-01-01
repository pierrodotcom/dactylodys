import { describe, expect, it } from 'vitest';
import { pileOf } from './pile';
import { POURED_VARIANT, ingredientVariant } from './prep';
import { SCENE } from './shapes';

describe('pileOf', () => {
	it('serves every ingredient that was cut, and leaves the poured one to the sauce', () => {
		for (const [total, offset] of [
			[1, 0],
			[3, 2],
			[8, 0],
			[8, 3],
			[12, 1]
		] as const) {
			const expected = Array.from({ length: total }, (_, index) => offset + index).filter(
				(variant) => ingredientVariant(variant) !== POURED_VARIANT
			);
			const served = pileOf(total, offset).map((item) => item.variant);
			expect(served.sort((a, b) => a - b)).toEqual(expected);
		}
	});

	it('keeps the pile in the kitchen, the lowest row drawn last', () => {
		const pile = pileOf(16, 0);
		for (const { x, y, scale } of pile) {
			expect(y - 40 * scale).toBeGreaterThan(0);
			expect(x - 49 * scale).toBeGreaterThan(0);
			expect(x + 49 * scale).toBeLessThan(SCENE.width);
		}
		const ys = pile.map((item) => item.y);
		expect(ys).toEqual([...ys].sort((a, b) => a - b));
	});
});
