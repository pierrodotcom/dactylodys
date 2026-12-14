/*
 * Where an object held in the hideout lands (ADR-071): the place, or the companion, whose zone is
 * under the hand when it lets go. Zones are generous and a release a little beside one still lands
 * in it: a child's hand is not precise, and a missed release only takes the object back where it
 * was. Units are those of the drawing of the cabin (`SCENE_WIDTH` × `SCENE_HEIGHT`).
 */
import type { Frame, XY } from '$lib/ui/companion/geometry';
import { DECORATION_ARTS, extentOf, fitScale } from './decorations';
import { COMPANION_SPOT, markOf, PLACE_SPOTS, SCENE_HEIGHT, SCENE_WIDTH } from './places';

export type HideoutTarget =
	{ readonly kind: 'place'; readonly place: string } | { readonly kind: 'companion' };

export interface DropZone {
	readonly target: HideoutTarget;
	readonly frame: Frame;
}

/** Room around a place, beyond what an object may cover there, outlined while one is held. */
export const ZONE_MARGIN = 6;
/** A release this far beside a zone, at most, still lands in it. */
export const DROP_TOLERANCE = 24;
/** Room around the companion, which receives what it can wear. */
const COMPANION_MARGIN = 4;

export const COMPANION_TARGET: HideoutTarget = { kind: 'companion' };

function insideScene([x, y, width, height]: Frame): Frame {
	const left = Math.max(x, 0);
	const top = Math.max(y, 0);
	const right = Math.min(x + width, SCENE_WIDTH);
	const bottom = Math.min(y + height, SCENE_HEIGHT);
	return [left, top, right - left, bottom - top];
}

/** The zone of a target: around the room of a place, or around the companion. */
export function zoneOf(target: HideoutTarget): Frame | null {
	if (target.kind === 'companion') {
		const { x, y, size } = COMPANION_SPOT;
		return insideScene([
			x - COMPANION_MARGIN,
			y - COMPANION_MARGIN,
			size + 2 * COMPANION_MARGIN,
			size + 2 * COMPANION_MARGIN
		]);
	}
	const spot = PLACE_SPOTS[target.place];
	return spot ? markOf(spot, ZONE_MARGIN) : null;
}

/** The zones of the targets offered, in their order; a place the drawing does not have is left out. */
export function dropZones(targets: readonly HideoutTarget[]): readonly DropZone[] {
	return targets.flatMap((target) => {
		const frame = zoneOf(target);
		return frame ? [{ target, frame }] : [];
	});
}

/** What an object set down in a place covers in the cabin: what the child takes it by. */
export function objectFrame(place: string, artId: string): Frame | null {
	const spot = PLACE_SPOTS[place];
	const art = DECORATION_ARTS[artId];
	if (!spot || !art) return null;
	const scale = fitScale(art, spot.room);
	const [left, top, width, height] = extentOf(art);
	const [x, y] = spot.point;
	return insideScene([x + left * scale, y + top * scale, width * scale, height * scale]);
}

/** A point of the screen, in units of the cabin drawn in `box` (its rectangle on the screen). */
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

/** How far a point is from a frame; 0 inside it. */
export function distanceTo([px, py]: XY, [x, y, width, height]: Frame): number {
	const dx = Math.max(x - px, 0, px - (x + width));
	const dy = Math.max(y - py, 0, py - (y + height));
	return Math.hypot(dx, dy);
}

function distanceToCentre([px, py]: XY, [x, y, width, height]: Frame): number {
	return Math.hypot(px - (x + width / 2), py - (y + height / 2));
}

/**
 * The target an object released at `point` lands in: the zone the point is in, or the nearest one
 * within `tolerance`; between two zones that both hold it, the one whose middle is nearer. `null`:
 * none, the object goes back where it was.
 */
export function targetAt(
	point: XY,
	zones: readonly DropZone[],
	tolerance: number = DROP_TOLERANCE
): HideoutTarget | null {
	if (!Number.isFinite(point[0]) || !Number.isFinite(point[1])) return null;
	let best: { zone: DropZone; distance: number; centre: number } | null = null;
	for (const zone of zones) {
		const distance = distanceTo(point, zone.frame);
		if (distance > tolerance) continue;
		const centre = distanceToCentre(point, zone.frame);
		if (
			best === null ||
			distance < best.distance ||
			(distance === best.distance && centre < best.centre)
		) {
			best = { zone, distance, centre };
		}
	}
	return best?.zone.target ?? null;
}

export function sameTarget(a: HideoutTarget | null, b: HideoutTarget | null): boolean {
	if (a === null || b === null) return a === b;
	if (a.kind === 'companion' || b.kind === 'companion') return a.kind === b.kind;
	return a.place === b.place;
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
