import { fingerForKey, modifierCodes } from './fingering';
import type {
	Finger,
	FingerName,
	FingeringProfile,
	Hand,
	KeyboardGeometryDefinition,
	KeyCode,
	KeyPress
} from './types';

/**
 * A point on the drawn keyboard, from its top left corner, in key pitches: one letter key and the
 * gap after it. Key `i` of a row starts at the sum of the widths before it, offset included.
 */
export interface Point {
	readonly x: number;
	readonly y: number;
}

export interface KeyBox {
	readonly left: number;
	readonly right: number;
	readonly center: Point;
}

export interface FingerShape {
	readonly finger: Finger;
	/** Where the fingertip rests; for a folded finger, the end of the short part that shows. */
	readonly tip: Point;
	/** The knuckle the finger grows from. */
	readonly base: Point;
	/**
	 * A finger of a reduced fingering, which rests on no key (ADR-075, choice 6): drawn folded,
	 * short and faded, so that a hand never shows two fingers only. It never shows a key.
	 */
	readonly folded: boolean;
}

export interface HandShape {
	readonly hand: Hand;
	readonly fingers: readonly FingerShape[];
	/** Corners of the palm, in drawing order. */
	readonly palm: readonly Point[];
}

/** A finger that leaves its resting place to show a key, then comes back. */
export interface FingerMove {
	readonly finger: Finger;
	readonly code: KeyCode;
	readonly from: Point;
	readonly to: Point;
}

/** Proportions of the drawn hands, in key pitches. */
const SHAPE = {
	/**
	 * From a fingertip on the home row down to its knuckle: low enough that the palm stays under the
	 * letters of the bottom row (ADR-052).
	 */
	knuckleDrop: 1.65,
	/**
	 * How far each knuckle leans towards the middle of the keyboard: little enough that a finger
	 * crossing the bottom row passes beside its letters, never over their middle.
	 */
	fan: { pinky: 0.25, ring: 0.12, middle: 0, index: -0.06 },
	/** From the knuckles down to the wrist. */
	wristDrop: 1.7,
	/** How much narrower the wrist is than the knuckles, on each side. */
	wristInset: 0.2,
	/** From the tip of the index towards the middle, where the thumb rests on the bottom row. */
	thumbReach: 1.1,
	/** From the knuckle of the index down to the root of the thumb. */
	thumbRootDrop: 1,
	/** A key the finger already rests on is shown by a little press downwards. */
	pressDip: 0.3,
	/** How close to the edge of a wide key the finger goes. */
	edgeMargin: 0.5,
	/** The part of its length a folded finger shows, from its knuckle towards where it would rest. */
	fold: 0.4
} as const;

const FINGER_ORDER: readonly Exclude<FingerName, 'thumb'>[] = ['pinky', 'ring', 'middle', 'index'];
/** Where the index stands in `FINGER_ORDER`: the other fingers rest one key further out each. */
const INDEX_PLACE = FINGER_ORDER.length - 1;
const HANDS: readonly Hand[] = ['left', 'right'];

/** Every key of the drawing with its place, in key pitches. */
export function keyBoxes(geometry: KeyboardGeometryDefinition): ReadonlyMap<KeyCode, KeyBox> {
	const boxes = new Map<KeyCode, KeyBox>();
	geometry.rows.forEach((row, rowIndex) => {
		let left = row.offset;
		for (const key of row.keys) {
			const right = left + key.width;
			boxes.set(key.code, { left, right, center: { x: (left + right) / 2, y: rowIndex + 0.5 } });
			left = right;
		}
	});
	return boxes;
}

/** Width and height of the drawing, in key pitches. */
export function keyboardSize(geometry: KeyboardGeometryDefinition): {
	readonly width: number;
	readonly height: number;
} {
	const width = Math.max(
		0,
		...geometry.rows.map((row) => row.keys.reduce((sum, key) => sum + key.width, row.offset))
	);
	return { width, height: geometry.rows.length };
}

/** +1 when the middle of the keyboard is to the right of the hand, -1 when it is to the left. */
function inward(hand: Hand): number {
	return hand === 'left' ? 1 : -1;
}

function homeBox(
	finger: Finger,
	boxes: ReadonlyMap<KeyCode, KeyBox>,
	fingering: FingeringProfile
): KeyBox | undefined {
	const code = fingering.homeKeys[finger];
	return code === undefined ? undefined : boxes.get(code);
}

/** The point `share` of the way from `from` to `to`. */
function between(from: Point, to: Point, share: number): Point {
	return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
}

function handShape(
	hand: Hand,
	boxes: ReadonlyMap<KeyCode, KeyBox>,
	fingering: FingeringProfile
): HandShape | null {
	const side = inward(hand);
	const indexBox = homeBox(`${hand}-index`, boxes, fingering);
	if (indexBox === undefined) return null;
	// Each of the four fingers is drawn: on its home key, or folded where it would rest, one key
	// further out than its neighbour towards the index, so that the hand keeps its shape.
	const fingers: FingerShape[] = FINGER_ORDER.map((name, place) => {
		const finger: Finger = `${hand}-${name}`;
		const box = homeBox(finger, boxes, fingering);
		const rest = box?.center ?? {
			x: indexBox.center.x - side * (INDEX_PLACE - place),
			y: indexBox.center.y
		};
		const base = { x: rest.x + side * SHAPE.fan[name], y: rest.y + SHAPE.knuckleDrop };
		const folded = box === undefined;
		return { finger, tip: folded ? between(base, rest, SHAPE.fold) : rest, base, folded };
	});
	const [outer] = fingers;
	const index = fingers[INDEX_PLACE];
	if (outer === undefined || index === undefined) return null;

	// Only a thumb with a home key is drawn: two thumbs on the space bar left a child unsure which one presses it.
	const thumbBox = homeBox(`${hand}-thumb`, boxes, fingering);
	if (thumbBox !== undefined) {
		fingers.push({
			finger: `${hand}-thumb`,
			tip: { x: index.tip.x + side * SHAPE.thumbReach, y: thumbBox.center.y },
			base: { x: index.base.x, y: index.base.y + SHAPE.thumbRootDrop },
			folded: false
		});
	}

	const wristY = (point: Point) => point.y + SHAPE.wristDrop;
	return {
		hand,
		fingers,
		palm: [
			outer.base,
			index.base,
			{ x: index.base.x - side * SHAPE.wristInset, y: wristY(index.base) },
			{ x: outer.base.x + side * SHAPE.wristInset, y: wristY(outer.base) }
		]
	};
}

/**
 * The two hands at rest: each fingertip on its home key, a finger without one folded, a thumb only
 * where the fingering puts one.
 */
export function restingHands(
	geometry: KeyboardGeometryDefinition,
	fingering: FingeringProfile
): readonly HandShape[] {
	const boxes = keyBoxes(geometry);
	return HANDS.flatMap((hand) => handShape(hand, boxes, fingering) ?? []);
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}

/** The point of a key a finger coming from `from` reaches: the near end of a wide key. */
function reachedPoint(box: KeyBox, from: Point): Point {
	const min = Math.min(box.left + SHAPE.edgeMargin, box.center.x);
	const max = Math.max(box.right - SHAPE.edgeMargin, box.center.x);
	const point = { x: clamp(from.x, min, max), y: box.center.y };
	const distance = Math.hypot(point.x - from.x, point.y - from.y);
	return distance < SHAPE.pressDip ? { x: from.x, y: from.y + SHAPE.pressDip } : point;
}

/**
 * The fingers that show a key press: the typing finger, then the fingers on the modifiers it
 * needs (the little finger of the other hand on Shift, the right thumb on AltGr). Empty when the
 * key or its finger is not drawn.
 */
export function fingerMoves(
	geometry: KeyboardGeometryDefinition,
	fingering: FingeringProfile,
	press: KeyPress
): readonly FingerMove[] {
	const boxes = keyBoxes(geometry);
	const tips = new Map(
		restingHands(geometry, fingering).flatMap((hand) =>
			hand.fingers
				.filter((shape) => !shape.folded)
				.map((shape) => [shape.finger, shape.tip] as const)
		)
	);
	return [press.code, ...modifierCodes(press, fingering)].flatMap((code) => {
		const finger = fingerForKey(fingering, code);
		const from = finger === null ? undefined : tips.get(finger);
		const box = boxes.get(code);
		if (finger === null || from === undefined || box === undefined) return [];
		return [{ finger, code, from, to: reachedPoint(box, from) }];
	});
}

/** Thickness of the drawn fingers and of their outline, in key pitches. */
export const HAND_STROKES = { finger: 0.5, outline: 0.06 } as const;

/** Where a moving finger is, `progress` going from 0 (at rest) to 1 (on the key). */
export function tipAt(move: FingerMove, progress: number): Point {
	return {
		x: move.from.x + (move.to.x - move.from.x) * progress,
		y: move.from.y + (move.to.y - move.from.y) * progress
	};
}

/** A moving finger seen from its knuckle: turned from its rest, in degrees, and this long. */
export interface FingerPose {
	readonly turn: number;
	readonly length: number;
}

const DEGREES_PER_RADIAN = 180 / Math.PI;
const FULL_TURN = 360;
/** Poses between rest and key: the finger turns and grows evenly from one to the next. */
const POSE_STEPS = 12;

/** Where the finger at rest points, in degrees, clockwise from the right. */
export function fingerAngle({ base, tip }: Pick<FingerShape, 'base' | 'tip'>): number {
	return Math.atan2(tip.y - base.y, tip.x - base.x) * DEGREES_PER_RADIAN;
}

/**
 * The movement of the finger that grows from `base`, from its rest to the key, as turns and lengths
 * that the browser animates by itself: nothing is drawn again on the way. Evenly spaced along the
 * straight way of `tipAt`, which the tip never leaves by more than a hair.
 */
export function fingerPoses(base: Point, move: FingerMove): readonly FingerPose[] {
	const rest = fingerAngle({ base, tip: move.from });
	let turn = 0;
	return Array.from({ length: POSE_STEPS + 1 }, (_, step) => {
		const tip = tipAt(move, step / POSE_STEPS);
		const change = fingerAngle({ base, tip }) - rest - turn;
		// The short way round from the pose before.
		turn += change - FULL_TURN * Math.round(change / FULL_TURN);
		return { turn, length: Math.hypot(tip.x - base.x, tip.y - base.y) };
	});
}
