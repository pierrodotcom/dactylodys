import { POURED_VARIANT, ingredientVariant } from './prep';

/** An ingredient on the plate that is served. */
export interface ServedIngredient {
	readonly variant: number;
	readonly x: number;
	readonly y: number;
	readonly scale: number;
}

/** The plate, in the units of the kitchen: its middle, and the row that rests on it. */
export const PLATE = { x: 260, y: 196, rx: 128, ry: 15 } as const;
const BASE_Y = 172;
const ROW_HEIGHT = 32;
const COLUMN = 46;
const FULL_SCALE = 0.68;
/** Rows the kitchen has room for above the plate, at full size. */
const MAX_ROWS = 3;
/** A dish of a few ingredients is drawn larger. */
const LARGEST = 1.3;

/**
 * The dish of the play (V-06): every ingredient that was cut, piled up, the first ones at the
 * bottom; a poured one is the sauce under them, it has no place of its own. The pile is drawn from
 * its top down, so that each row stands in front of the one above.
 */
export function pileOf(total: number, offset: number): ServedIngredient[] {
	const solids = Array.from({ length: total }, (_, index) => offset + index).filter(
		(variant) => ingredientVariant(variant) !== POURED_VARIANT
	);
	let base = 1;
	while ((base * (base + 1)) / 2 < solids.length) base += 1;
	const size = LARGEST * Math.min(1, MAX_ROWS / base);
	const served: ServedIngredient[] = [];
	let row = 0;
	let left = solids;
	while (left.length > 0) {
		const count = Math.min(left.length, base - row);
		for (const [slot, variant] of left.slice(0, count).entries()) {
			served.push({
				variant,
				x: PLATE.x + (slot - (count - 1) / 2) * COLUMN * size,
				y: BASE_Y - row * ROW_HEIGHT * size,
				scale: FULL_SCALE * size
			});
		}
		left = left.slice(count);
		row += 1;
	}
	return served.reverse();
}
