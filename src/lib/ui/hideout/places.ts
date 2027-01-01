/*
 * Where things go in each room of the hideout, in units of its drawing, a 560 × 320 view box. Which
 * rooms and places exist, and what goes on them, are data (`content/common/hideout.json`); a place
 * listed there has its spot here (tested).
 */
import type { XY } from '$lib/ui/companion/geometry';
import type { Mount } from './decorations';

export interface PlaceSpot {
	/** The hook, peg or nail an object hangs from, or the middle of the surface it stands on. */
	readonly point: XY;
	readonly mount: Mount;
	/** Widest and tallest an object may be there at its normal size, in units of the cabin. */
	readonly room: readonly [number, number];
}

/** The top of a piece of furniture: from `left` to `right`, at the height `y`. */
export type Surface = readonly [left: number, right: number, y: number];
/** An area a hook or the foot of an object may be in. */
export type Area = readonly [left: number, top: number, right: number, bottom: number];

export interface RoomGeometry {
	/** The marked places, by identifier. */
	readonly spots: Readonly<Record<string, PlaceSpot>>;
	/** What an object stands on, the floor aside. */
	readonly surfaces: readonly Surface[];
	/** Where a nail, or a peg on the line, may be. */
	readonly walls: readonly Area[];
	/** The floor: an object nearer the front is drawn over the one behind it. */
	readonly floor: Area;
	/** The light of the room, which glows over it in the evening. */
	readonly lamp: XY;
}

export const SCENE_WIDTH = 560;
export const SCENE_HEIGHT = 320;
const FLOOR: Area = [24, 262, 500, 312];

export const ROOMS: Readonly<Record<string, RoomGeometry>> = {
	tree: {
		spots: {
			ceiling: { point: [196, 22], mount: 'hang', room: [76, 100] },
			wall: { point: [372, 44], mount: 'hang', room: [42, 58] },
			pegs: { point: [128, 64], mount: 'hang', room: [62, 74] },
			window: { point: [290, 151], mount: 'stand', room: [84, 72] },
			shelf: { point: [428, 132], mount: 'stand', room: [56, 52] },
			'coat-stand': { point: [40, 121], mount: 'hang', room: [74, 112] },
			chest: { point: [136, 205], mount: 'stand', room: [72, 66] },
			desk: { point: [466, 204], mount: 'stand', room: [62, 68] },
			rug: { point: [190, 293], mount: 'stand', room: [78, 70] },
			corner: { point: [482, 303], mount: 'stand', room: [72, 74] }
		},
		surfaces: [
			[232, 338, 151],
			[398, 456, 132],
			[100, 172, 205],
			[432, 502, 204]
		],
		walls: [[16, 28, 500, 150]],
		floor: FLOOR,
		lamp: [414, 186]
	},
	kitchen: {
		spots: {
			'kitchen-hook-1': { point: [150, 86], mount: 'hang', room: [54, 82] },
			'kitchen-hook-2': { point: [212, 86], mount: 'hang', room: [54, 82] },
			'kitchen-fridge': { point: [64, 116], mount: 'stand', room: [58, 62] },
			'kitchen-window': { point: [290, 138], mount: 'stand', room: [84, 66] },
			'kitchen-shelf-1': { point: [396, 104], mount: 'stand', room: [54, 54] },
			'kitchen-shelf-2': { point: [460, 104], mount: 'stand', room: [54, 54] },
			'kitchen-counter-1': { point: [398, 196], mount: 'stand', room: [62, 62] },
			'kitchen-counter-2': { point: [466, 196], mount: 'stand', room: [62, 62] },
			'kitchen-table': { point: [146, 226], mount: 'stand', room: [64, 62] },
			'kitchen-floor-1': { point: [190, 304], mount: 'stand', room: [66, 66] },
			'kitchen-floor-2': { point: [394, 306], mount: 'stand', room: [70, 70] }
		},
		surfaces: [
			[38, 90, 116],
			[240, 340, 138],
			[372, 486, 104],
			[366, 498, 196],
			[110, 182, 226]
		],
		walls: [[104, 30, 500, 130]],
		floor: FLOOR,
		lamp: [352, 48]
	},
	stars: {
		spots: {
			'stars-ceiling': { point: [404, 22], mount: 'hang', room: [76, 96] },
			'stars-wall-1': { point: [146, 52], mount: 'hang', room: [46, 66] },
			'stars-wall-2': { point: [202, 52], mount: 'hang', room: [46, 66] },
			'stars-shelf-1': { point: [46, 132], mount: 'stand', room: [48, 56] },
			'stars-shelf-2': { point: [96, 132], mount: 'stand', room: [48, 56] },
			'stars-rocket-1': { point: [486, 150], mount: 'stand', room: [54, 50] },
			'stars-rocket-2': { point: [486, 208], mount: 'stand', room: [58, 50] },
			'stars-trunk': { point: [138, 216], mount: 'stand', room: [74, 62] },
			'stars-floor-1': { point: [190, 304], mount: 'stand', room: [66, 66] },
			'stars-floor-2': { point: [394, 306], mount: 'stand', room: [70, 70] }
		},
		surfaces: [
			[24, 120, 132],
			[462, 510, 150],
			[458, 514, 208],
			[98, 178, 216]
		],
		walls: [[16, 28, 520, 130]],
		floor: FLOOR,
		lamp: [60, 196]
	},
	garden: {
		spots: {
			'garden-branch': { point: [74, 84], mount: 'hang', room: [60, 86] },
			'garden-line-1': { point: [214, 66], mount: 'hang', room: [58, 76] },
			'garden-line-2': { point: [284, 69], mount: 'hang', room: [58, 76] },
			'garden-line-3': { point: [354, 66], mount: 'hang', room: [58, 76] },
			'garden-shelf-1': { point: [430, 128], mount: 'stand', room: [52, 52] },
			'garden-shelf-2': { point: [488, 128], mount: 'stand', room: [52, 52] },
			'garden-table-1': { point: [428, 202], mount: 'stand', room: [58, 58] },
			'garden-table-2': { point: [490, 202], mount: 'stand', room: [58, 58] },
			'garden-stump': { point: [140, 234], mount: 'stand', room: [66, 64] },
			'garden-floor-1': { point: [196, 304], mount: 'stand', room: [64, 62] },
			'garden-floor-2': { point: [394, 306], mount: 'stand', room: [70, 70] }
		},
		surfaces: [
			[404, 514, 128],
			[400, 518, 202],
			[112, 168, 234]
		],
		walls: [
			[20, 76, 150, 90],
			[176, 62, 392, 70]
		],
		floor: FLOOR,
		lamp: [140, 120]
	},
	garage: {
		spots: {
			'garage-hook-1': { point: [72, 58], mount: 'hang', room: [50, 74] },
			'garage-hook-2': { point: [126, 58], mount: 'hang', room: [50, 74] },
			'garage-hook-3': { point: [180, 58], mount: 'hang', room: [50, 74] },
			'garage-window': { point: [290, 138], mount: 'stand', room: [84, 66] },
			'garage-shelf-1': { point: [424, 84], mount: 'stand', room: [56, 52] },
			'garage-shelf-2': { point: [488, 84], mount: 'stand', room: [56, 52] },
			'garage-bench-1': { point: [72, 196], mount: 'stand', room: [62, 60] },
			'garage-bench-2': { point: [142, 196], mount: 'stand', room: [62, 60] },
			'garage-tires': { point: [380, 212], mount: 'stand', room: [62, 58] },
			'garage-floor-1': { point: [190, 304], mount: 'stand', room: [66, 66] },
			'garage-floor-2': { point: [452, 306], mount: 'stand', room: [70, 70] }
		},
		surfaces: [
			[240, 340, 138],
			[396, 516, 84],
			[36, 204, 196],
			[352, 408, 212]
		],
		walls: [[16, 28, 530, 130]],
		floor: FLOOR,
		lamp: [368, 56]
	},
	post: {
		spots: {
			'post-board-1': { point: [400, 54], mount: 'hang', room: [36, 62] },
			'post-board-2': { point: [438, 54], mount: 'hang', room: [36, 62] },
			'post-board-3': { point: [476, 54], mount: 'hang', room: [36, 62] },
			'post-window': { point: [290, 138], mount: 'stand', room: [84, 66] },
			'post-counter-1': { point: [62, 200], mount: 'stand', room: [56, 54] },
			'post-counter-2': { point: [122, 200], mount: 'stand', room: [56, 54] },
			'post-bench': { point: [390, 228], mount: 'stand', room: [70, 62] },
			'post-mailbox': { point: [484, 184], mount: 'stand', room: [58, 54] },
			'post-floor-1': { point: [196, 304], mount: 'stand', room: [64, 66] },
			'post-floor-2': { point: [424, 308], mount: 'stand', room: [70, 70] }
		},
		surfaces: [
			[240, 340, 138],
			[32, 208, 200],
			[354, 426, 228],
			[458, 510, 184]
		],
		walls: [[210, 28, 540, 130]],
		floor: FLOOR,
		lamp: [186, 178]
	},
	travel: {
		spots: {
			'travel-case-1': { point: [56, 84], mount: 'stand', room: [58, 50] },
			'travel-case-2': { point: [119, 84], mount: 'stand', room: [58, 50] },
			'travel-case-3': { point: [182, 84], mount: 'stand', room: [58, 50] },
			'travel-case-4': { point: [56, 144], mount: 'stand', room: [58, 50] },
			'travel-case-5': { point: [119, 144], mount: 'stand', room: [58, 50] },
			'travel-case-6': { point: [182, 144], mount: 'stand', room: [58, 50] },
			'travel-case-7': { point: [56, 204], mount: 'stand', room: [58, 50] },
			'travel-case-8': { point: [119, 204], mount: 'stand', room: [58, 50] },
			'travel-case-9': { point: [182, 204], mount: 'stand', room: [58, 50] },
			'travel-cabinet-1': { point: [420, 208], mount: 'stand', room: [48, 50] },
			'travel-cabinet-2': { point: [468, 208], mount: 'stand', room: [48, 50] },
			'travel-cabinet-3': { point: [516, 208], mount: 'stand', room: [48, 50] },
			'travel-shelf-1': { point: [436, 146], mount: 'stand', room: [54, 50] },
			'travel-shelf-2': { point: [500, 146], mount: 'stand', room: [54, 50] },
			'travel-hook-1': { point: [376, 46], mount: 'hang', room: [46, 68] },
			'travel-hook-2': { point: [468, 34], mount: 'hang', room: [46, 52] },
			'travel-floor-1': { point: [196, 304], mount: 'stand', room: [64, 62] },
			'travel-floor-2': { point: [394, 306], mount: 'stand', room: [70, 70] }
		},
		surfaces: [
			[32, 206, 84],
			[32, 206, 144],
			[32, 206, 204],
			[398, 538, 208],
			[410, 526, 146]
		],
		walls: [[216, 28, 540, 130]],
		floor: FLOOR,
		lamp: [366, 180]
	}
};

/** Where the companion stands when a room opens, and the side of its square. */
export const COMPANION_SPOT = { x: 230, y: 184, size: 110 } as const;
/** The ground under the feet of the companion: what stands nearer the front is drawn over it. */
export const COMPANION_GROUND = 294;

/** Share of its room an object hanging from a peg may rise above it (a hat on a peg). */
const ABOVE_HOOK = 0.45;

/**
 * The outline around a place being chosen: the room of the place, a little wider, and above a
 * hook what a hat may cover; always inside the drawing.
 */
export function markOf(spot: PlaceSpot, margin: number): [number, number, number, number] {
	const [x, y] = spot.point;
	const [width, height] = spot.room;
	const above = spot.mount === 'hang' ? height * ABOVE_HOOK : height;
	const below = spot.mount === 'hang' ? height * (1 - ABOVE_HOOK / 2) : 0;
	const left = Math.max(x - width / 2 - margin, 0);
	const top = Math.max(y - above - margin, 0);
	const right = Math.min(x + width / 2 + margin, SCENE_WIDTH);
	const bottom = Math.min(y + below + margin, SCENE_HEIGHT);
	return [left, top, right - left, bottom - top];
}
