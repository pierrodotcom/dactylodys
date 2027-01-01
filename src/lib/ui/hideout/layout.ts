/*
 * Where an object of the hideout is drawn, and where it lands when the child lets it go (ADR-071,
 * and its rooms and free positions since). An object goes anywhere: one that hangs takes a nail on
 * the wall, one that stands comes down on the furniture or the floor below the hand; near a free
 * marked place, it takes that place. Zones are generous: a child's hand is not precise. Units are
 * those of the drawing of a room (`SCENE_WIDTH` × `SCENE_HEIGHT`). Pure: no DOM.
 */
import type { PlacedAt, PlacedObject, PlacedSize } from '$lib/state/types';
import type { Frame, XY } from '$lib/ui/companion/geometry';
import { DECORATION_ARTS, extentOf, fitScale, type DecorationArt } from './decorations';
import {
	COMPANION_SPOT,
	markOf,
	ROOMS,
	SCENE_HEIGHT,
	SCENE_WIDTH,
	type Area,
	type RoomGeometry
} from './places';

export type HideoutTarget =
	{ readonly kind: 'spot'; readonly spotId: string } | { readonly kind: 'companion' };

export type Direction = 'left' | 'right' | 'up' | 'down';

/** Where an object is drawn: the point of its place, and units of the room per unit of its drawing. */
export interface Pose {
	readonly point: XY;
	readonly scale: number;
	readonly flipped: boolean;
}

/** Room around a place, beyond what an object may cover there, outlined while one is held. */
export const ZONE_MARGIN = 6;
/** Let go this near the point of a free place, an object takes it. */
export const SNAP_DISTANCE = 22;
/** One press of an arrow moves an object this far. */
export const NUDGE_STEP = 12;
/** An object let go a little under the edge of a shelf still lands on it. */
const SURFACE_REACH = 14;
/** What stands on a piece of furniture stays this far from its ends. */
const SURFACE_INSET = 4;
const COMPANION_MARGIN = 4;
const ROOF_GAP = 2;
/** Nothing stands higher: a profile changed by hand could say so. */
const LOWEST_TOP = 40;
/** Away from a marked place, an object of normal size takes at most this much room. */
const FREE_ROOM = [84, 80] as const;
const SIZE_FACTORS: Readonly<Record<PlacedSize, number>> = {
	small: 0.75,
	normal: 1,
	large: 1.35,
	huge: 1.75
};

export const COMPANION_TARGET: HideoutTarget = { kind: 'companion' };

function clamp(value: number, low: number, high: number): number {
	return low > high ? (low + high) / 2 : Math.min(Math.max(value, low), high);
}

function round(value: number): number {
	return Math.round(value * 10) / 10;
}

function insideScene([x, y, width, height]: Frame): Frame {
	const left = clamp(x, 0, SCENE_WIDTH);
	const top = clamp(y, 0, SCENE_HEIGHT);
	const right = clamp(x + width, left, SCENE_WIDTH);
	const bottom = clamp(y + height, top, SCENE_HEIGHT);
	return [left, top, right - left, bottom - top];
}

/** What an object covers in the room. */
function frameAt(art: DecorationArt, { point, scale, flipped }: Pose): Frame {
	const [left, top, width, height] = extentOf(art);
	const from = flipped ? -(left + width) : left;
	return [point[0] + from * scale, point[1] + top * scale, width * scale, height * scale];
}

/** Moves a point so that the object stays inside the drawing. */
function keepInside(art: DecorationArt, pose: Pose): XY {
	const [x, y] = pose.point;
	const [left, top, width, height] = frameAt(art, pose);
	return [
		round(x - left + clamp(left, 0, SCENE_WIDTH - width)),
		round(y - top + clamp(top, 0, Math.max(SCENE_HEIGHT - height, 0)))
	];
}

function freeScale(art: DecorationArt, size: PlacedSize): number {
	return fitScale(art, FREE_ROOM) * SIZE_FACTORS[size];
}

/** What stands high up is never so tall that it would leave its shelf to fit under the roof. */
function underTheRoof(art: DecorationArt, scale: number, y: number): number {
	const [, top] = extentOf(art);
	return art.mount === 'stand' ? Math.min(scale, (y - ROOF_GAP) / -top) : scale;
}

/** Where a set-down object is drawn; `null`: an unknown room, place or drawing. */
export function poseOf(
	placed: Pick<PlacedObject, 'roomId' | 'at' | 'flipped' | 'size'>,
	artId: string
): Pose | null {
	const art = DECORATION_ARTS[artId];
	const room = ROOMS[placed.roomId];
	if (!art || !room) return null;
	const { flipped, size } = placed;
	if ('spotId' in placed.at) {
		const spot = room.spots[placed.at.spotId];
		if (!spot) return null;
		const wanted = fitScale(art, spot.room) * SIZE_FACTORS[size];
		const scale = size === 'normal' ? wanted : underTheRoof(art, wanted, spot.point[1]);
		const pose: Pose = { point: spot.point, scale, flipped };
		// As it always was there, unless the child made it larger or turned it.
		return size === 'normal' && !flipped ? pose : { ...pose, point: keepInside(art, pose) };
	}
	const y = art.mount === 'stand' ? Math.max(placed.at.y, LOWEST_TOP) : placed.at.y;
	const scale = underTheRoof(art, freeScale(art, size), y);
	const pose: Pose = { point: [placed.at.x, y], scale, flipped };
	return { ...pose, point: keepInside(art, pose) };
}

/** What a set-down object covers in its room: what the child takes it by. */
export function objectFrame(
	placed: Pick<PlacedObject, 'roomId' | 'at' | 'flipped' | 'size'>,
	artId: string
): Frame | null {
	const art = DECORATION_ARTS[artId];
	const pose = poseOf(placed, artId);
	return art && pose ? insideScene(frameAt(art, pose)) : null;
}

/** The zone of a target: around the room of a place, or around the companion where it stands. */
export function zoneOf(
	roomId: string,
	target: HideoutTarget,
	companionX: number = COMPANION_SPOT.x
): Frame | null {
	if (target.kind === 'companion') {
		const { y, size } = COMPANION_SPOT;
		return insideScene([
			companionX - COMPANION_MARGIN,
			y - COMPANION_MARGIN,
			size + 2 * COMPANION_MARGIN,
			size + 2 * COMPANION_MARGIN
		]);
	}
	const spot = ROOMS[roomId]?.spots[target.spotId];
	return spot ? markOf(spot, ZONE_MARGIN) : null;
}

/** A point of the screen, in units of the room drawn in `box` (its rectangle on the screen). */
export function scenePoint(
	clientX: number,
	clientY: number,
	box: {
		readonly left: number;
		readonly top: number;
		readonly width: number;
		readonly height: number;
	}
): XY {
	if (box.width <= 0 || box.height <= 0) return [Number.NaN, Number.NaN];
	return [
		((clientX - box.left) / box.width) * SCENE_WIDTH,
		((clientY - box.top) / box.height) * SCENE_HEIGHT
	];
}

export function isInside([px, py]: XY, [x, y, width, height]: Frame): boolean {
	return px >= x && px <= x + width && py >= y && py <= y + height;
}

function nearestInArea([x, y]: XY, [left, top, right, bottom]: Area): XY {
	return [clamp(x, left, right), clamp(y, top, bottom)];
}

function distance(a: XY, b: XY): number {
	return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/** On the nearest wall for a nail; on the furniture or the floor under the point for the rest. */
function settle(room: RoomGeometry, art: DecorationArt, point: XY): XY {
	if (art.mount === 'hang') {
		return room.walls
			.map((wall) => nearestInArea(point, wall))
			.reduce((best, one) => (distance(one, point) < distance(best, point) ? one : best));
	}
	const [x, y] = point;
	const [, floorTop] = room.floor;
	const under = room.surfaces
		.filter(
			([left, right, top]) =>
				x >= left && x <= right && y < floorTop && top >= y - SURFACE_REACH && top < floorTop
		)
		.sort((a, b) => a[2] - b[2])[0];
	if (!under) return nearestInArea(point, room.floor);
	const [left, right, top] = under;
	return [clamp(x, left + SURFACE_INSET, right - SURFACE_INSET), top];
}

/** The point of the object whose drawing has its middle (or, standing, its foot) under the hand. */
function pointUnderHand(art: DecorationArt, size: PlacedSize, [x, y]: XY): XY {
	if (art.mount === 'stand') return [x, y];
	const [, top, , height] = extentOf(art);
	return [x, y - (top + height / 2) * freeScale(art, size)];
}

/**
 * Where an object let go at `hand` lands: the free marked place the hand is on or beside, or the
 * nearest spot of the wall, of the furniture or of the floor. `null`: not a point of the room.
 */
export function landingAt(
	roomId: string,
	artId: string,
	size: PlacedSize,
	hand: XY,
	freeSpotIds: readonly string[]
): PlacedAt | null {
	const art = DECORATION_ARTS[artId];
	const room = ROOMS[roomId];
	if (!art || !room || !isInside(hand, [0, 0, SCENE_WIDTH, SCENE_HEIGHT])) return null;
	const point = pointUnderHand(art, size, hand);
	const near = freeSpotIds
		.flatMap((spotId) => {
			const spot = room.spots[spotId];
			if (!spot || spot.mount !== art.mount) return [];
			const mark = markOf(spot, 0);
			const middle: XY = [mark[0] + mark[2] / 2, mark[1] + mark[3] / 2];
			return [{ spotId, far: Math.min(distance(spot.point, point), distance(middle, hand)) }];
		})
		.filter(({ far }) => far <= SNAP_DISTANCE)
		.sort((a, b) => a.far - b.far)[0];
	if (near) return { spotId: near.spotId };
	return freeAt(art, size, settle(room, art, point));
}

function freeAt(art: DecorationArt, size: PlacedSize, point: XY): PlacedAt {
	const scale = underTheRoof(art, freeScale(art, size), point[1]);
	const [x, y] = keepInside(art, { point, scale, flipped: false });
	return { x, y };
}

/**
 * One step of a set-down object with an arrow, without dragging (WCAG 2.5.7). Up and down, what
 * stands goes along the floor, then to the furniture above or below it. `null`: it goes no further.
 */
export function nudged(
	placed: Pick<PlacedObject, 'roomId' | 'at' | 'flipped' | 'size'>,
	artId: string,
	direction: Direction
): PlacedAt | null {
	const art = DECORATION_ARTS[artId];
	const room = ROOMS[placed.roomId];
	const pose = poseOf(placed, artId);
	if (!art || !room || !pose) return null;
	const [x, y] = pose.point;
	const dx = direction === 'left' ? -NUDGE_STEP : direction === 'right' ? NUDGE_STEP : 0;
	const dy = direction === 'up' ? -NUDGE_STEP : direction === 'down' ? NUDGE_STEP : 0;
	const to = dy === 0 || art.mount === 'hang' ? settle(room, art, [x + dx, y + dy]) : climb();
	if (to === null) return null;
	const at = freeAt(art, placed.size, to);
	return 'x' in at && distance([at.x, at.y], [x, y]) < 1 ? null : at;

	function climb(): XY | null {
		const [, floorTop, , floorBottom] = room?.floor ?? [0, 0, 0, 0];
		const onFloor = y >= floorTop;
		if (onFloor && y + dy >= floorTop) return [x, Math.min(y + dy, floorBottom)];
		if (onFloor && y > floorTop + 1) return [x, floorTop];
		const levels = (room?.surfaces ?? [])
			.filter(([left, right]) => x >= left && x <= right)
			.map(([, , top]) => top);
		if (!onFloor) levels.push(floorTop);
		const next =
			dy < 0
				? Math.max(...levels.filter((top) => top < y - 1))
				: Math.min(...levels.filter((top) => top > y + 1));
		return Number.isFinite(next) ? [x, next] : null;
	}
}

/** Distance between two columns tried by `roomiest`. */
const TRY_STEP = 16;

function overlap(a: Frame, b: Frame): number {
	const width = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]);
	const height = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
	return width > 0 && height > 0 ? width * height : 0;
}

/**
 * Where an object covers the others least, for a child who does not point: its first free marked
 * place, or the emptiest stretch of wall, furniture or floor.
 */
export function roomiest(
	roomId: string,
	artId: string,
	size: PlacedSize,
	freeSpotIds: readonly string[],
	others: readonly Frame[]
): PlacedAt | null {
	const art = DECORATION_ARTS[artId];
	const room = ROOMS[roomId];
	if (!art || !room) return null;
	const spotId = freeSpotIds.find((id) => room.spots[id]?.mount === art.mount);
	if (spotId !== undefined) return { spotId };
	const rows: readonly Area[] =
		art.mount === 'hang'
			? room.walls
			: [...room.surfaces.map(([left, right, y]): Area => [left, y, right, y]), room.floor];
	let best: { at: PlacedAt; covered: number } | null = null;
	for (const [left, top, right, bottom] of rows) {
		for (const y of new Set([bottom, (top + bottom) / 2, top])) {
			for (let x = left; x <= right; x += TRY_STEP) {
				const at = freeAt(art, size, settle(room, art, [x, y]));
				const frame = objectFrame({ roomId, at, flipped: false, size }, artId);
				if (!frame) continue;
				const covered = others.reduce((sum, other) => sum + overlap(frame, other), 0);
				if (best === null || covered < best.covered) best = { at, covered };
			}
		}
	}
	return best?.at ?? null;
}

/** Where the companion goes to look at an object: beside it, on the side with more room. */
export function companionBeside([x, , width]: Frame): {
	readonly x: number;
	readonly flip: boolean;
} {
	const { size } = COMPANION_SPOT;
	const middle = x + width / 2;
	const left = middle > SCENE_WIDTH / 2;
	const wanted = left ? x - size * 0.9 : x + width - size * 0.1;
	return { x: Math.round(clamp(wanted, 4, SCENE_WIDTH - size - 4)), flip: !left };
}

export function sameTarget(a: HideoutTarget | null, b: HideoutTarget | null): boolean {
	if (a === null || b === null) return a === b;
	if (a.kind === 'companion' || b.kind === 'companion') return a.kind === b.kind;
	return a.spotId === b.spotId;
}

/** Where a frame is on the drawing, in hundredths of its width and height: its middle and size. */
export function shareOf([x, y, width, height]: Frame): {
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
} {
	return {
		x: ((x + width / 2) / SCENE_WIDTH) * 100,
		y: ((y + height / 2) / SCENE_HEIGHT) * 100,
		width: (width / SCENE_WIDTH) * 100,
		height: (height / SCENE_HEIGHT) * 100
	};
}
