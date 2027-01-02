/*
 * Drawings kept as data, for the second set of surprise scenes (ADR-116): forms with their volume,
 * grouped into parts that move. `SceneArt.svelte` draws them, `moves` names what it can play.
 * Every path is written with absolute M, L, C, Q and Z commands in "x y" pairs.
 */
import { mapPath, shadeOf } from '../../hatching/shapes';
import { ovalPath, type XY } from '$lib/ui/companion/geometry';

/** The colours a scene is painted with; `SceneArt.svelte` gives each its token. */
export const TONES = [
	'ink',
	'white',
	'cream',
	'sand',
	'grey',
	'steel',
	'slate',
	'night',
	'glass',
	'red',
	'coral',
	'blush',
	'pink',
	'rose',
	'orange',
	'rust',
	'peach',
	'yellow',
	'gold',
	'green',
	'leaf',
	'mint',
	'moss',
	'sea',
	'sky',
	'blue',
	'lilac',
	'violet',
	'wood',
	'brown',
	'soup',
	'shell',
	'shell-spot',
	'baby',
	'baby-belly',
	'baby-plate',
	'baby-cheek'
] as const;

export type Tone = (typeof TONES)[number];

/** What a part can do; each move ends on the drawing as it is written. */
export const MOVES = [
	'rise',
	'drop',
	'from-left',
	'from-right',
	'pop',
	'inflate',
	'swing',
	'shake',
	'nod',
	'hop',
	'spin',
	'float',
	'fade',
	'part-left',
	'part-right',
	'stand',
	'squash'
] as const;

export type Move = (typeof MOVES)[number];

/** When a part moves: at once, or a quarter or half of the scene later. */
export type Beat = 0 | 1 | 2;

/** A filled form: its outline (`edge`), its shade away from the light, its marks and its lights. */
export interface Form {
	readonly d: string;
	readonly tone: Tone;
	readonly edge: 'thick' | 'thin' | 'none';
	/** The shade, drawn even-odd and kept inside the form; empty: a flat form. */
	readonly shade: string;
	readonly marks: readonly Form[];
	readonly lights: readonly string[];
	readonly clear?: boolean;
}

/** A bare line: an open mouth corner, a whisker, a rope. */
export interface Stroke {
	readonly line: string;
	readonly tone: Tone;
	readonly width: 'thin' | 'thick' | 'wide';
}

/** Forms grown from one another: one outline around them all. */
export interface Joined {
	readonly joined: readonly Form[];
}

export interface Part {
	readonly move?: Move;
	readonly beat?: Beat;
	readonly place?: string;
	readonly nodes: readonly Node[];
}

/** Where the game draws what it holds: its ingredient, its visitor. */
export interface Slot {
	readonly slot: string;
}

export type Node = Form | Stroke | Joined | Part | Slot;

interface FormOptions {
	readonly edge?: Form['edge'];
	/** How far the shade comes in from the lower right, in units; 0: none. */
	readonly shade?: number;
	readonly marks?: readonly Form[];
	readonly lights?: readonly string[];
	readonly clear?: boolean;
}

const DEFAULT_SHADE = 5;

export function form(d: string, tone: Tone, options: FormOptions = {}): Form {
	const by = options.shade ?? DEFAULT_SHADE;
	return {
		d,
		tone,
		edge: options.edge ?? 'thick',
		shade: by === 0 ? '' : shadeOf(d, by, by * 0.8),
		marks: options.marks ?? [],
		lights: options.lights ?? [],
		...(options.clear ? { clear: true } : {})
	};
}

/** A flat mark without outline. */
export function mark(d: string, tone: Tone): Form {
	return form(d, tone, { edge: 'none', shade: 0 });
}

export function stroke(line: string, width: Stroke['width'] = 'thick', tone: Tone = 'ink'): Stroke {
	return { line, width, tone };
}

export function joined(...forms: Form[]): Joined {
	return { joined: forms };
}

export function part(nodes: readonly Node[], move?: Move, beat?: Beat, place?: string): Part {
	return {
		nodes,
		...(move === undefined ? {} : { move }),
		...(beat === undefined ? {} : { beat }),
		...(place === undefined ? {} : { place })
	};
}

/* ------------------------------------------------------------------ Shapes */

function round(value: number): number {
	const rounded = Math.round(value * 10) / 10;
	return Object.is(rounded, -0) ? 0 : rounded;
}

function pt(x: number, y: number): string {
	return `${round(x)} ${round(y)}`;
}

const RADIANS = Math.PI / 180;

/** An ellipse, turned by `angle` degrees around its middle. */
export function oval(cx: number, cy: number, rx: number, ry = rx, angle = 0): string {
	const path = ovalPath(cx, cy, rx, ry);
	if (angle === 0) return path;
	const cos = Math.cos(angle * RADIANS);
	const sin = Math.sin(angle * RADIANS);
	return mapPath(path, (x, y) => [
		cx + (x - cx) * cos - (y - cy) * sin,
		cy + (x - cx) * sin + (y - cy) * cos
	]);
}

/** Smooth curves through `points`, each bent by its neighbours (Catmull-Rom). */
function through(points: readonly XY[], closed: boolean, bend: number): string {
	const count = points.length;
	const at = (index: number): XY =>
		(closed
			? points[((index % count) + count) % count]
			: points[Math.min(count - 1, Math.max(0, index))]) ?? [0, 0];
	const spans = closed ? count : count - 1;
	return Array.from({ length: spans }, (_, i) => {
		const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
		return (
			`C${pt(p1[0] + (p2[0] - p0[0]) * bend, p1[1] + (p2[1] - p0[1]) * bend)}` +
			` ${pt(p2[0] - (p3[0] - p1[0]) * bend, p2[1] - (p3[1] - p1[1]) * bend)}` +
			` ${pt(p2[0], p2[1])}`
		);
	}).join('');
}

/** A soft closed form through `points`. */
export function blob(points: readonly XY[], bend = 1 / 6): string {
	const [x, y] = points[0] ?? [0, 0];
	return `M${pt(x, y)}${through(points, true, bend)}Z`;
}

/** An open soft line through `points`. */
export function curve(points: readonly XY[]): string {
	const [x, y] = points[0] ?? [0, 0];
	return `M${pt(x, y)}${through(points, false, 1 / 6)}`;
}

/** A polygon whose corners are rounded by `radius` units at most. */
export function poly(points: readonly XY[], radius = 3): string {
	const count = points.length;
	const toward = ([x, y]: XY, [tx, ty]: XY): string => {
		const length = Math.hypot(tx - x, ty - y) || 1;
		const by = Math.min(radius, length / 2) / length;
		return pt(x + (tx - x) * by, y + (ty - y) * by);
	};
	return `${points
		.map((corner, i) => {
			const before = points[(i + count - 1) % count] ?? corner;
			const after = points[(i + 1) % count] ?? corner;
			return `${i === 0 ? 'M' : 'L'}${toward(corner, before)}Q${pt(...corner)} ${toward(corner, after)}`;
		})
		.join('')}Z`;
}

/** An upright rectangle with round corners. */
export function box(x: number, y: number, width: number, height: number, radius = 3): string {
	return poly(
		[
			[x, y],
			[x + width, y],
			[x + width, y + height],
			[x, y + height]
		],
		radius
	);
}

/**
 * A limb along a soft line: `from` and `to` are its half thicknesses at both ends, which are round.
 * An arm, a neck, a tail, a tentacle.
 */
export function limb(points: readonly XY[], from: number, to = from): string {
	if (points.length === 2) return rod(points[0] ?? [0, 0], points[1] ?? [0, 0], from, to);
	const line = dense(points);
	const last = line.length - 1;
	const side = (sign: 1 | -1): XY[] =>
		line.map(([x, y], i) => {
			const [ax, ay] = line[Math.max(0, i - 1)] ?? [x, y];
			const [bx, by] = line[Math.min(last, i + 1)] ?? [x, y];
			const length = Math.hypot(bx - ax, by - ay) || 1;
			const half = (from + ((to - from) * i) / last) * sign;
			return [x - ((by - ay) / length) * half, y + ((bx - ax) / length) * half];
		});
	const tip = (end: XY, before: XY, half: number): XY => {
		const length = Math.hypot(end[0] - before[0], end[1] - before[1]) || 1;
		return [
			end[0] + ((end[0] - before[0]) / length) * half,
			end[1] + ((end[1] - before[1]) / length) * half
		];
	};
	const first = line[0] ?? [0, 0];
	const end = line[last] ?? first;
	return blob([
		...side(1),
		tip(end, line[last - 1] ?? first, to),
		...side(-1).reverse(),
		tip(first, line[1] ?? end, from)
	]);
}

/** A straight limb: two round ends and the lines between them. */
function rod([x1, y1]: XY, [x2, y2]: XY, from: number, to: number): string {
	const length = Math.hypot(x2 - x1, y2 - y1) || 1;
	const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length];
	const at = (x: number, y: number, along: number, across: number): string =>
		pt(x + ux * along - uy * across, y + uy * along + ux * across);
	const cap = 4 / 3;
	return (
		`M${at(x1, y1, 0, from)}L${at(x2, y2, 0, to)}` +
		`C${at(x2, y2, to * cap, to)} ${at(x2, y2, to * cap, -to)} ${at(x2, y2, 0, -to)}` +
		`L${at(x1, y1, 0, -from)}` +
		`C${at(x1, y1, -from * cap, -from)} ${at(x1, y1, -from * cap, from)} ${at(x1, y1, 0, from)}Z`
	);
}

/** More points on the soft line through `points`, close enough for a limb to follow it. */
function dense(points: readonly XY[]): XY[] {
	const at = (index: number): XY =>
		points[Math.min(points.length - 1, Math.max(0, index))] ?? [0, 0];
	const steps = 3;
	const found: XY[] = [];
	for (let i = 0; i < points.length - 1; i += 1) {
		const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
		for (let step = 0; step < steps; step += 1) {
			const t = step / steps;
			const mix = (axis: 0 | 1): number =>
				0.5 *
				(2 * p1[axis] +
					(p2[axis] - p0[axis]) * t +
					(2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t * t +
					(3 * p1[axis] - p0[axis] - 3 * p2[axis] + p3[axis]) * t * t * t);
			found.push([mix(0), mix(1)]);
		}
	}
	found.push(at(points.length - 1));
	return found;
}

/** A path flipped around the upright line at `x`. */
export function flip(d: string, x: number): string {
	return mapPath(d, (px, py) => [2 * x - px, py]);
}

/* ------------------------------------------------------------------ Faces */

interface EyeOptions {
	/** Where it looks, from -1 to 1 on each axis. */
	readonly look?: XY;
	readonly iris?: Tone;
	/** How much of the eye its lid covers, from 0 to 1, and in which colour. */
	readonly lid?: { readonly share: number; readonly tone: Tone };
}

/** A round lively eye: white, iris, pupil and two glints, like those of the baby dinos. */
export function eye(cx: number, cy: number, r: number, options: EyeOptions = {}): Node[] {
	const [lx, ly] = options.look ?? [0, 0];
	const ix = cx + lx * r * 0.32;
	const iy = cy + ly * r * 0.36;
	const marks = [
		mark(oval(ix, iy, r * 0.66, r * 0.72), options.iris ?? 'brown'),
		mark(oval(ix, iy, r * 0.42, r * 0.48), 'ink'),
		mark(oval(ix - r * 0.2, iy - r * 0.28, r * 0.2), 'white'),
		mark(oval(ix + r * 0.22, iy + r * 0.24, r * 0.1), 'white')
	];
	if (options.lid) {
		const bottom = cy - r * 1.3 + r * 2.5 * options.lid.share;
		marks.push(
			form(box(cx - r * 2, cy - r * 3, r * 4, bottom - cy + r * 3, 0.1), options.lid.tone, {
				edge: 'thin',
				shade: 0
			})
		);
	}
	return [form(oval(cx, cy, r, r * 1.14), 'white', { shade: 0, marks })];
}

/** An eye closed in a smile (`up`) or asleep. */
export function shut(cx: number, cy: number, half: number, up = true): Stroke {
	const bend = up ? -half * 1.1 : half * 0.9;
	return stroke(`M${pt(cx - half, cy)}Q${pt(cx, cy + bend * 1.6)} ${pt(cx + half, cy)}`);
}

/** A smile; `open` shows the mouth and its tongue. */
export function smile(cx: number, cy: number, half: number, open = 0): Node[] {
	if (open === 0) {
		return [stroke(`M${pt(cx - half, cy)}Q${pt(cx, cy + half * 0.9)} ${pt(cx + half, cy)}`)];
	}
	const d = `M${pt(cx - half, cy)}Q${pt(cx, cy + half * 0.3)} ${pt(cx + half, cy)}C${pt(cx + half, cy + open)} ${pt(cx + half * 0.5, cy + open * 1.3)} ${pt(cx, cy + open * 1.3)}C${pt(cx - half * 0.5, cy + open * 1.3)} ${pt(cx - half, cy + open)} ${pt(cx - half, cy)}Z`;
	return [
		form(d, 'ink', {
			shade: 0,
			marks: [mark(oval(cx, cy + open * 1.35, half * 0.62, open * 0.55), 'coral')]
		})
	];
}
