import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { paceGauge } from './pace-gauge';

describe('paceGauge', () => {
	it('sets the two marks on one track, in the order of the words written', () => {
		fc.assert(
			fc.property(
				fc.double({ min: 0.1, max: 60, noNaN: true }),
				fc.double({ min: 0, max: 200, noNaN: true }),
				(hand, keyboard) => {
					const gauge = paceGauge(hand, keyboard);
					for (const at of [gauge.handAt, gauge.keyboardAt]) {
						expect(at).toBeGreaterThanOrEqual(0);
						expect(at).toBeLessThan(1);
					}
					expect(gauge.caughtUp).toBe(gauge.keyboardAt >= gauge.handAt);
				}
			)
		);
	});

	it('agrees with the whole numbers the child reads', () => {
		expect(paceGauge(12, 11.6)).toMatchObject({ hand: 12, keyboard: 12, caughtUp: true });
		expect(paceGauge(12, 9.2)).toMatchObject({ hand: 12, keyboard: 9, caughtUp: false });
	});
});
