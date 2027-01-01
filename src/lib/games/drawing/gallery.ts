/** The wall where the finished drawing hangs, in the units of the scene (520 x 240). */
import { ellipsePath } from './geometry';
import { SCENE } from './scenery';

function box(x: number, y: number, width: number, height: number): string {
	return `M${x} ${y}h${width}v${height}h${-width}Z`;
}

const FLOOR_Y = 206;
const RAIL_HEIGHT = 7;

export const WALL_STRIPES = Array.from({ length: 13 }, (_, index) =>
	box(10 + index * 40, 0, 16, FLOOR_Y)
).join('');
export const RAIL = box(-6, FLOOR_Y - RAIL_HEIGHT, SCENE.width + 12, RAIL_HEIGHT);
export const FLOOR = box(0, FLOOR_Y, SCENE.width, SCENE.height - FLOOR_Y);
export const FLOOR_SEAMS =
	'M0 222H520M70 206V222M210 206V222M350 206V222M480 206V222M140 222V240M280 222V240M420 222V240';

/** The frame: its outer edge, the width of its wood, and the drawing on its white mat. */
const OUTER = { x: 162, y: 22, width: 196, height: 176 } as const;
const WOOD = 13;
const INNER = {
	x: OUTER.x + WOOD,
	y: OUTER.y + WOOD,
	width: OUTER.width - WOOD * 2,
	height: OUTER.height - WOOD * 2
} as const;
/** The 200 x 200 box of the drawing, centred on the mat. */
const PICTURE_SCALE = 0.74;
const CORNERS = [
	[OUTER.x + WOOD / 2, OUTER.y + WOOD / 2],
	[OUTER.x + OUTER.width - WOOD / 2, OUTER.y + WOOD / 2],
	[OUTER.x + WOOD / 2, OUTER.y + OUTER.height - WOOD / 2],
	[OUTER.x + OUTER.width - WOOD / 2, OUTER.y + OUTER.height - WOOD / 2]
] as const;

const outer = box(OUTER.x, OUTER.y, OUTER.width, OUTER.height);
const inner = box(INNER.x, INNER.y, INNER.width, INNER.height);

export const FRAME = {
	outer,
	inner,
	border: outer + inner,
	/** The sides away from the light, at the bottom and on the right. */
	lowSide:
		`M${OUTER.x} ${OUTER.y + OUTER.height}L${INNER.x} ${INNER.y + INNER.height}H${INNER.x + INNER.width}V${INNER.y}` +
		`L${OUTER.x + OUTER.width} ${OUTER.y}V${OUTER.y + OUTER.height}Z`,
	gleam:
		box(OUTER.x + 16, OUTER.y + 3, OUTER.width - 60, 2.4) + box(OUTER.x + 3, OUTER.y + 16, 2.4, 90),
	groove: box(OUTER.x + 7.5, OUTER.y + 7.5, OUTER.width - 15, OUTER.height - 15),
	corners: CORNERS.map(([x, y]) => ellipsePath(x, y, 7, 7)),
	mat: inner,
	shadow: box(OUTER.x + 6, OUTER.y + 7, OUTER.width, OUTER.height),
	picturePlace: `translate(${INNER.x + INNER.width / 2 - 100 * PICTURE_SCALE} ${INNER.y + INNER.height / 2 - 100 * PICTURE_SCALE}) scale(${PICTURE_SCALE})`
} as const;

const MIDDLE = OUTER.x + OUTER.width / 2;
export const HANGER = `M${OUTER.x + 34} ${OUTER.y}L${MIDDLE} 9L${OUTER.x + OUTER.width - 34} ${OUTER.y}`;

/** The picture light, above the frame where its string goes up, and its beam on the wall. */
export const LAMP = {
	shade: `M${MIDDLE - 34} 17Q${MIDDLE - 32} 10 ${MIDDLE - 26} 10H${MIDDLE + 26}Q${MIDDLE + 32} 10 ${MIDDLE + 34} 17Z`,
	beam: `M${MIDDLE - 40} 14H${MIDDLE + 40}L${MIDDLE + 150} ${FLOOR_Y}H${MIDDLE - 150}Z`
} as const;

export const BENCH =
	'M386 200H506Q510 200 510 204V208Q510 212 506 212H386Q382 212 382 208V204Q382 200 386 200Z';
export const BENCH_LEGS = 'M396 210H406L403 234H394ZM486 210H496L498 234H489Z';

/** Sparkles on the wall, beside the frame: always the same ones. */
export const GALLERY_SPARKS = [
	{ x: 140, y: 40, scale: 1 },
	{ x: 382, y: 52, scale: 1.1 },
	{ x: 122, y: 96, scale: 0.65 },
	{ x: 404, y: 108, scale: 0.7 },
	{ x: 440, y: 58, scale: 0.6 }
] as const;
