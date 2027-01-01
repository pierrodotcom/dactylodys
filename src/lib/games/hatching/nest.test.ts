import { describe, expect, it } from 'vitest';
import { SCENE } from './decor';
import { nestPlaces } from './nest';

describe('nestPlaces', () => {
	const counts = [1, 2, 3, 5, 8, 12, 20];

	it('gives a place to every baby of the play, each one once', () => {
		for (const total of counts) {
			const indexes = nestPlaces(total).map((place) => place.index);
			expect(indexes.sort((a, b) => a - b)).toEqual(Array.from({ length: total }, (_, i) => i));
		}
	});

	it('keeps every baby inside the scene, and none behind another at the same spot', () => {
		for (const total of counts) {
			const places = nestPlaces(total);
			for (const { x, scale } of places) {
				expect(x - 42 * scale).toBeGreaterThan(0);
				expect(x + 42 * scale).toBeLessThan(SCENE.width);
			}
			expect(new Set(places.map(({ x, y }) => `${x.toFixed(1)} ${y}`)).size).toBe(total);
		}
	});

	it('draws the front row over the back one', () => {
		const ys = nestPlaces(8).map((place) => place.y);
		expect(ys).toEqual([...ys].sort((a, b) => a - b));
	});
});
