/**
 * The place of each world behind the companion on the steps of a result (V-10), in a box of
 * 520 x 280 cropped to the frame: nothing that counts stands near its edges. Decorative.
 */
import { birdPath, dotPath, ovalShape, twinkleShape } from '$lib/games/shared/decor-art';

/** One shape: its drawing, and the colour it takes (`WorldStage.svelte` names them). */
export interface StageShape {
	readonly tone: string;
	readonly d: string;
	/** Without an outline: a light, a marking, a reflection. */
	readonly plain?: boolean;
	/** Only stroked: a stem, a joint, a bird. */
	readonly open?: boolean;
}

function box(x: number, y: number, width: number, height: number): string {
	return `M${x} ${y}h${width}v${height}h${-width}Z`;
}

function cloud(x: number, y: number, k: number): string {
	return (
		`M${x - 28 * k} ${y + 10 * k}C${x - 40 * k} ${y + 8 * k} ${x - 36 * k} ${y - 8 * k} ${x - 22 * k} ${y - 6 * k}` +
		`C${x - 18 * k} ${y - 22 * k} ${x + 6 * k} ${y - 22 * k} ${x + 10 * k} ${y - 8 * k}` +
		`C${x + 28 * k} ${y - 14 * k} ${x + 38 * k} ${y + 8 * k} ${x + 24 * k} ${y + 10 * k}Z`
	);
}

const SKY = box(-6, -6, 532, 292);
const FAR_HILLS = 'M-6 176C70 140 150 150 230 172C320 196 410 138 526 158V286H-6Z';
const NEAR_GROUND = 'M-6 214C90 198 180 206 270 212C360 218 440 200 526 208V286H-6Z';

const OUTDOORS: readonly StageShape[] = [
	{ tone: 'sky', d: SKY, plain: true },
	{ tone: 'sun', d: dotPath(430, 52, 22) },
	{ tone: 'cloud', d: cloud(120, 62, 1) },
	{ tone: 'cloud', d: cloud(330, 44, 0.8) },
	{ tone: 'hill', d: FAR_HILLS }
];

/** A jar on a shelf, `x` its middle, `base` its foot. */
function jar(x: number, base: number, width: number, height: number, tone: string): StageShape[] {
	return [
		{
			tone,
			d: `M${x - width / 2} ${base}v${-height + 6}q0 -6 6 -6h${width - 12}q6 0 6 6v${height - 6}Z`
		},
		{ tone: 'cream', d: box(x - width / 2 + 3, base - height - 7, width - 6, 8) }
	];
}

function tiles(): string {
	const rows = [70, 104, 138, 172].map((y) => `M-6 ${y}H526`);
	const joints = [70, 104, 138, 172].flatMap((y, row) =>
		Array.from({ length: 10 }, (_, index) => `M${index * 60 + (row % 2) * 30} ${y}v34`)
	);
	return [...rows, ...joints].join('');
}

function posts(): string {
	return Array.from({ length: 13 }, (_, index) => {
		const x = 8 + index * 42;
		return `M${x} 224V172L${x + 9} 162L${x + 18} 172V224Z`;
	}).join('');
}

/** An envelope in the sky, a little askew. */
function letter(x: number, y: number, lean: number): StageShape[] {
	const at = (dx: number, dy: number) => `${x + dx} ${y + dy + dx * lean}`;
	return [
		{ tone: 'cream', d: `M${at(-24, -15)}L${at(24, -15)}L${at(24, 15)}L${at(-24, 15)}Z` },
		{ tone: 'line', d: `M${at(-24, -15)}L${at(0, 4)}L${at(24, -15)}`, open: true }
	];
}

/** By theme of world; the dinosaurs live in the valley where the eggs hatch (`WorldStage.svelte`). */
export const WORLD_STAGES: Readonly<Record<string, readonly StageShape[]>> = {
	cuisine: [
		{ tone: 'wall', d: SKY, plain: true },
		{ tone: 'tile', d: tiles(), open: true },
		{ tone: 'wood', d: box(28, 84, 150, 9) },
		...jar(60, 84, 30, 36, 'red'),
		...jar(102, 84, 26, 28, 'sun'),
		...jar(144, 84, 32, 42, 'green'),
		{ tone: 'wood', d: box(366, 14, 114, 96) },
		{ tone: 'sky', d: box(376, 24, 94, 76) },
		{ tone: 'hill', d: 'M376 82Q410 62 440 78T470 76V100H376Z' },
		{ tone: 'line', d: 'M423 24V100M376 60H470', open: true },
		{ tone: 'wood-light', d: box(-6, 206, 532, 20) },
		{ tone: 'wood', d: box(-6, 226, 532, 60) }
	],
	espace: [
		{ tone: 'space', d: SKY, plain: true },
		{
			tone: 'star',
			d:
				twinkleShape(60, 40, 9) +
				twinkleShape(212, 30, 7) +
				twinkleShape(486, 128, 8) +
				twinkleShape(330, 64, 6) +
				dotPath(26, 112, 2) +
				dotPath(150, 74, 2) +
				dotPath(280, 104, 2) +
				dotPath(352, 24, 2) +
				dotPath(500, 30, 2),
			plain: true
		},
		{ tone: 'planet', d: dotPath(420, 72, 34) },
		{ tone: 'cream', d: ovalShape(420, 74, 56, 9) },
		{ tone: 'planet', d: 'M386.6 66A34 34 0 0 1 453.4 66Q420 80 386.6 66Z' },
		{ tone: 'planet-far', d: dotPath(102, 104, 17) },
		{ tone: 'moon', d: 'M-6 214C120 186 400 186 526 214V286H-6Z' },
		{
			tone: 'crater',
			d:
				ovalShape(84, 238, 30, 8) +
				ovalShape(434, 234, 34, 9) +
				ovalShape(180, 264, 20, 5) +
				ovalShape(352, 262, 16, 4)
		}
	],
	animaux: [
		...OUTDOORS,
		{ tone: 'line', d: birdPath(214, 78, 18) + birdPath(238, 66, 13), open: true },
		{ tone: 'trunk', d: 'M58 200L62 130H76L80 200Z' },
		{
			tone: 'leaf',
			d: 'M68 54C96 50 112 74 102 94C118 112 96 140 70 134C40 142 20 114 36 94C26 70 44 50 68 54Z'
		},
		{ tone: 'wood-light', d: box(-6, 184, 532, 9) + box(-6, 206, 532, 9) },
		{ tone: 'wood-light', d: posts() },
		{ tone: 'grass', d: 'M-6 226C90 212 180 220 270 224C360 228 440 214 526 220V286H-6Z' }
	],
	vehicules: [
		...OUTDOORS,
		{ tone: 'grass', d: 'M-6 190C100 178 400 178 526 190V286H-6Z' },
		{ tone: 'road', d: box(-6, 212, 532, 74) },
		{
			tone: 'cream',
			d: Array.from({ length: 6 }, (_, index) => box(8 + index * 92, 246, 48, 7)).join(''),
			plain: true
		},
		{ tone: 'line', d: 'M70 200V92M450 200V92', open: true },
		{ tone: 'red', d: 'M70 92H116L104 108L116 124H70ZM450 92H404L416 108L404 124H450Z' }
	],
	general: [
		...OUTDOORS,
		{ tone: 'grass', d: NEAR_GROUND },
		...letter(214, 62, 0.18),
		...letter(300, 110, -0.2),
		{ tone: 'wood', d: box(76, 176, 14, 44) },
		{ tone: 'red', d: 'M50 180V138Q50 116 72 116H98Q120 116 120 138V180Z' },
		{ tone: 'line', d: box(66, 138, 38, 6) },
		{ tone: 'sun', d: 'M120 150H128V122H142V134H128' }
	]
};
