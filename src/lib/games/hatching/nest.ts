/** Where a baby stands in the nest at the end of a play: the middle of its feet, and its size. */
export interface NestPlace {
	/** Index of the group whose egg it came out of. */
	readonly index: number;
	readonly x: number;
	readonly y: number;
	readonly scale: number;
}

/** What the nest holds between its two ends, in the units of the scene. */
const NEST_ROOM = { center: 220, width: 316 } as const;
const BACK_ROW_Y = 218;
const FRONT_ROW_Y = 256;
/** Room of a baby at full size, its raised arm included. */
const BABY_WIDTH = 84;
const MAX_SCALE = 1.05;

function row(first: number, count: number, room: number, scale: number, y: number): NestPlace[] {
	return Array.from({ length: count }, (_, slot) => ({
		index: first + slot,
		x: NEST_ROOM.center + (slot - (count - 1) / 2) * room,
		y,
		scale
	}));
}

/**
 * The place of every baby of the play, each one in view: the first ones at the back, the others in
 * front of them, half a place aside. The more babies, the smaller; never fewer than were hatched.
 */
export function nestPlaces(total: number): NestPlace[] {
	const back = Math.floor(total / 2);
	const front = total - back;
	// A full place at each end of the front row, half a place of play for the back one.
	const room = Math.min(BABY_WIDTH * MAX_SCALE, NEST_ROOM.width / Math.max(front, back + 0.5));
	const scale = room / BABY_WIDTH;
	const aside = back === front ? room / 2 : 0;
	return [
		...row(0, back, room, scale, BACK_ROW_Y).map((place) => ({ ...place, x: place.x - aside / 2 })),
		...row(back, front, room, scale, FRONT_ROW_Y).map((place) => ({
			...place,
			x: place.x + aside / 2
		}))
	];
}
