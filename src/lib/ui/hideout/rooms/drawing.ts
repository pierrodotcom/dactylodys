/* Shapes the rooms of the hideout share, in units of their drawing. */
import type { XY } from '$lib/ui/companion/geometry';

/** Where the floor starts. */
export const FLOOR_Y = 250;
/** Width of a plank of the walls. */
export const PLANK = 35;

export function round(value: number): number {
	return Math.round(value * 100) / 100;
}

export function circlePath(cx: number, cy: number, r: number): string {
	return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}

/** A leaf from its stalk at (x, y), `length` long, pointing at `angle` degrees. */
export function leaf(x: number, y: number, length: number, angle: number, width = 0.32): string {
	const a = (angle * Math.PI) / 180;
	const dx = Math.cos(a) * length;
	const dy = Math.sin(a) * length;
	const nx = -Math.sin(a) * length * width;
	const ny = Math.cos(a) * length * width;
	const mid = (t: number, side: number) =>
		`${round(x + dx * t + nx * side)} ${round(y + dy * t + ny * side)}`;
	const tip = `${round(x + dx)} ${round(y + dy)}`;
	return `M${round(x)} ${round(y)}Q${mid(0.5, 1)} ${tip}Q${mid(0.5, -1)} ${round(x)} ${round(y)}Z`;
}

/** The vein of a leaf, from its stalk to near its tip. */
export function vein(x: number, y: number, length: number, angle: number): string {
	const a = (angle * Math.PI) / 180;
	return `M${round(x)} ${round(y)}L${round(x + Math.cos(a) * length * 0.8)} ${round(y + Math.sin(a) * length * 0.8)}`;
}

/** Leaves along a twig, alternately on each side. */
export function twig(
	from: XY,
	to: XY,
	count: number,
	length: number
): { path: string; leaves: { x: number; y: number; length: number; angle: number }[] } {
	const angle = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
	const leaves = Array.from({ length: count }, (_, i) => {
		const t = (i + 1) / (count + 1);
		return {
			x: round(from[0] + (to[0] - from[0]) * t),
			y: round(from[1] + (to[1] - from[1]) * t),
			length: length * (1 - i * 0.06),
			angle: angle + (i % 2 === 0 ? -48 : 48)
		};
	});
	leaves.push({ x: to[0], y: to[1], length: length * 0.9, angle });
	return { path: `M${from[0]} ${from[1]}L${to[0]} ${to[1]}`, leaves };
}
