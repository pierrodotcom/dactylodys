/**
 * The landscapes of the hatching (`shared/decor.ts`), in the units of the scene (520 x 280): the egg
 * sits in the middle, on the near ground; the companion stands on its right. Decorative.
 */
import {
	birdPath,
	crescentShape,
	dotPath,
	flakePath,
	leafShape,
	leafVein,
	ovalShape,
	starShape,
	twinkleShape
} from '../shared/decor-art';

function round(value: number): number {
	const rounded = Math.round(value * 100) / 100;
	return Object.is(rounded, -0) ? 0 : rounded;
}

function pt(x: number, y: number): string {
	return `${round(x)} ${round(y)}`;
}

/** Drawing space of the scene, in SVG units. */
export const SCENE = { width: 520, height: 280 } as const;

/** Where the 120 x 150 drawing of the egg is put, its foot on the near ground. */
export const EGG_PLACE = { x: 166, y: 36, width: 184, height: 230 } as const;

/** Beyond the sides of the scene, so that an outline never shows on its edge. */
const BEYOND = 6;

/** Rolling ground whose edge goes through `points`, from one side of the scene to the other. */
function hills(points: readonly (readonly [number, number])[]): string {
	const [first = [0, 0], ...others] = points;
	let [px, py] = first;
	let edge = `M${pt(px, py)}`;
	for (const [x, y] of others) {
		const middle = (px + x) / 2;
		edge += `C${pt(middle, py)} ${pt(middle, y)} ${pt(x, y)}`;
		[px, py] = [x, y];
	}
	return `${edge}L${pt(px, SCENE.height + BEYOND)}L${pt(first[0], SCENE.height + BEYOND)}Z`;
}

const LEFT = -BEYOND;
const RIGHT = SCENE.width + BEYOND;

/** A round sun with a small light on its upper left. */
function sun(cx: number, cy: number, r: number) {
	return {
		disc: dotPath(cx, cy, r),
		light: ovalShape(cx - r * 0.36, cy - r * 0.38, r * 0.3, r * 0.18)
	};
}

/** A cloud around its own centre. */
function cloud(cx: number, cy: number, k: number): string {
	const p = (dx: number, dy: number) => pt(cx + dx * k, cy + dy * k);
	return (
		`M${p(-12, 4)}C${p(-16, 4)} ${p(-17, -2)} ${p(-12, -3)}C${p(-12, -8)} ${p(-5, -10)} ${p(-2, -6)}` +
		`C${p(1, -11)} ${p(9, -10)} ${p(10, -4)}C${p(15, -4)} ${p(17, 3)} ${p(12, 4)}Z`
	);
}

/** A tuft of long leaves that spread from the same foot, the ones on the sides first. */
function fronds(x: number, y: number, length: number, angles: readonly number[]) {
	return angles.map((degrees) => {
		const angle = (degrees * Math.PI) / 180;
		const cx = x + (Math.cos(angle) * length) / 2;
		const cy = y + (Math.sin(angle) * length) / 2;
		return { leaf: leafShape(cx, cy, length, degrees), vein: leafVein(cx, cy, length, degrees) };
	});
}

/** Three blades of grass. */
function tuft(x: number, y: number): string {
	return (
		`M${pt(x - 5, y)}Q${pt(x - 6, y - 5)} ${pt(x - 9, y - 8)}M${pt(x, y)}Q${pt(x, y - 7)} ${pt(x - 1, y - 12)}` +
		`M${pt(x + 5, y)}Q${pt(x + 6, y - 5)} ${pt(x + 9, y - 8)}`
	);
}

function flower(x: number, y: number, r: number) {
	return {
		petals: Array.from({ length: 6 }, (_, index) => {
			const angle = (index * 60 * Math.PI) / 180;
			return dotPath(x + Math.cos(angle) * r * 0.62, y + Math.sin(angle) * r * 0.62, r * 0.4);
		}),
		heart: dotPath(x, y, r * 0.38)
	};
}

/* ------------------------------------------------------------------ The valley of the dinosaurs */

export const VALLEY = {
	sun: sun(396, 48, 20),
	clouds: [cloud(300, 40, 1.9), cloud(476, 96, 1.5)],
	birds: birdPath(222, 66, 18) + birdPath(246, 54, 13),
	smoke: [dotPath(112, 72, 9), dotPath(124, 58, 12), dotPath(142, 46, 15)],
	volcano: `M${pt(8, 190)}C${pt(50, 170)} ${pt(72, 116)} ${pt(86, 88)}Q${pt(105, 94)} ${pt(126, 87)}C${pt(140, 118)} ${pt(166, 168)} ${pt(212, 190)}Z`,
	lava: `M${pt(86, 88)}Q${pt(105, 94)} ${pt(126, 87)}C${pt(130, 96)} ${pt(133, 106)} ${pt(128, 114)}C${pt(124, 119)} ${pt(120, 113)} ${pt(118, 107)}C${pt(114, 114)} ${pt(116, 134)} ${pt(109, 137)}C${pt(102, 138)} ${pt(104, 118)} ${pt(99, 110)}C${pt(96, 118)} ${pt(88, 122)} ${pt(82, 114)}C${pt(79, 108)} ${pt(83, 96)} ${pt(86, 88)}Z`,
	ridges: `M${pt(74, 134)}Q${pt(66, 152)} ${pt(54, 164)}M${pt(144, 138)}Q${pt(150, 152)} ${pt(162, 162)}M${pt(118, 148)}Q${pt(120, 160)} ${pt(126, 168)}`,
	hillFar: hills([
		[LEFT, 176],
		[110, 162],
		[260, 180],
		[410, 152],
		[RIGHT, 172]
	]),
	hillNear: hills([
		[LEFT, 218],
		[130, 204],
		[290, 216],
		[420, 202],
		[RIGHT, 212]
	]),
	fronds: [
		...fronds(20, 282, 96, [-152, -28, -118, -62, -90]),
		...fronds(88, 286, 58, [-150, -30, -112, -68]),
		...fronds(506, 226, 50, [-160, -128, -96])
	],
	tufts: [tuft(148, 256), tuft(384, 262), tuft(414, 232)].join(''),
	pebbles: ovalShape(136, 268, 9, 5) + ovalShape(152, 272, 6, 3.6) + ovalShape(368, 272, 8, 4.4)
} as const;

/* ------------------------------------------------------------------ Nest, in spring */

export const NEST_SPRING = {
	sun: sun(66, 88, 19),
	clouds: [cloud(188, 36, 1.8), cloud(420, 52, 2.1)],
	birds: birdPath(118, 78, 18) + birdPath(140, 66, 13),
	hillFar: hills([
		[LEFT, 160],
		[90, 144],
		[240, 172],
		[400, 138],
		[RIGHT, 156]
	]),
	hillNear: hills([
		[LEFT, 206],
		[150, 192],
		[310, 208],
		[440, 194],
		[RIGHT, 204]
	]),
	tufts: [
		tuft(40, 226),
		tuft(110, 258),
		tuft(150, 220),
		tuft(376, 232),
		tuft(400, 268),
		tuft(496, 230)
	].join(''),
	flowers: [
		flower(34, 252, 11),
		flower(74, 236, 9),
		flower(70, 268, 8),
		flower(132, 240, 7),
		flower(384, 254, 9)
	]
} as const;

/** The nest, in the units of the egg drawing: its back behind the egg, its front rim over its foot. */
export const NEST = {
	back: 'M2 134C2 120 24 115 60 115C96 115 118 120 118 134C118 144 96 148 60 148C24 148 2 144 2 134Z',
	front:
		'M-2 130C10 139 38 142 60 142C82 142 110 139 122 130C126 138 124 150 112 152L8 152C-4 150 -6 138 -2 130Z',
	frontShade: 'M-8 140C8 149 38 151 60 151C82 151 112 149 128 140L128 156L-8 156Z',
	straws:
		'M4 138Q18 146 34 146M28 149Q44 151 60 149M64 149Q80 151 94 148M88 145Q104 145 116 137' +
		'M10 147Q18 144 26 147M48 146Q56 143 64 146M76 146Q84 143 92 147M0 134Q4 132 8 136M112 136Q116 132 120 134',
	backStraws:
		'M14 121Q30 117 44 119M76 119Q92 117 106 121M6 128Q12 124 20 125M100 125Q108 124 114 128'
} as const;

/** The nest around the egg, and the wide one that holds every baby of the play at the end. */
export const NEST_PLACE = `translate(${EGG_PLACE.x} ${EGG_PLACE.y}) scale(${round(EGG_PLACE.width / 120)})`;
const FAMILY_NEST = { x: 37, y: -76, scaleX: 3.05, scaleY: 2.28 } as const;
export const FAMILY_NEST_PLACE = `translate(${FAMILY_NEST.x} ${FAMILY_NEST.y}) scale(${FAMILY_NEST.scaleX} ${FAMILY_NEST.scaleY})`;

/* ------------------------------------------------------------------ Beach */

export const BEACH = {
	sun: sun(412, 50, 21),
	clouds: [cloud(96, 84, 1.9), cloud(300, 40, 1.6)],
	sea: hills([
		[LEFT, 148],
		[RIGHT, 148]
	]),
	waves:
		'M30 164Q42 158 54 164Q66 170 78 164M126 178Q138 172 150 178M392 168Q404 162 416 168Q428 174 440 168M470 182Q480 176 490 182',
	wet: hills([
		[LEFT, 206],
		[150, 192],
		[330, 206],
		[RIGHT, 194]
	]),
	sand: hills([
		[LEFT, 216],
		[150, 202],
		[330, 217],
		[RIGHT, 204]
	]),
	ripples: 'M96 240Q110 234 124 240M380 262Q394 256 408 262M20 266Q32 260 44 266',
	shell: { place: 'translate(74 262) scale(1.7)' },
	starfish: starShape(134, 258, 15, 5),
	starfishDots: [
		dotPath(134, 258, 1.8),
		dotPath(134, 250, 1.3),
		dotPath(141, 256, 1.3),
		dotPath(127, 256, 1.3)
	].join('')
} as const;

export const SHELL = {
	fan: 'M-1 0L-8 -7Q-7 -13 0 -13Q7 -13 8 -7L1 0Z',
	ribs: 'M-0.6 -1L-5 -10.4M0 -1L0 -12.4M0.6 -1L5 -10.4'
} as const;

/* ------------------------------------------------------------------ Snow, at night */

function fir(x: number, y: number, h: number) {
	const w = h * 0.42;
	return {
		tree:
			`M${pt(x, y - h)}L${pt(x + w * 0.62, y - h * 0.56)}L${pt(x + w * 0.36, y - h * 0.56)}` +
			`L${pt(x + w, y - h * 0.12)}L${pt(x - w, y - h * 0.12)}L${pt(x - w * 0.36, y - h * 0.56)}` +
			`L${pt(x - w * 0.62, y - h * 0.56)}Z`,
		snow:
			`M${pt(x, y - h)}L${pt(x + w * 0.42, y - h * 0.7)}Q${pt(x + w * 0.2, y - h * 0.64)} ${pt(x, y - h * 0.72)}` +
			`Q${pt(x - w * 0.2, y - h * 0.64)} ${pt(x - w * 0.42, y - h * 0.7)}Z`,
		trunk: `M${pt(x - 3, y - h * 0.12)}L${pt(x + 3, y - h * 0.12)}L${pt(x + 3, y)}L${pt(x - 3, y)}Z`
	};
}

export const SNOW_NIGHT = {
	moon: crescentShape(404, 52, 22),
	stars: [
		twinkleShape(66, 86, 6),
		twinkleShape(196, 26, 5),
		twinkleShape(330, 30, 5.4),
		twinkleShape(486, 108, 5)
	].join(''),
	dots: [
		dotPath(32, 112, 1.8),
		dotPath(140, 64, 1.6),
		dotPath(272, 24, 1.6),
		dotPath(366, 104, 1.8),
		dotPath(454, 26, 1.6)
	].join(''),
	flakes: [
		flakePath(112, 104, 6),
		flakePath(156, 134, 5),
		flakePath(364, 66, 6),
		flakePath(446, 118, 5)
	].join(''),
	hillFar: hills([
		[LEFT, 178],
		[120, 158],
		[270, 184],
		[420, 156],
		[RIGHT, 172]
	]),
	hillNear: hills([
		[LEFT, 218],
		[140, 206],
		[300, 218],
		[430, 206],
		[RIGHT, 214]
	]),
	firs: [fir(38, 216, 88), fir(94, 212, 62), fir(480, 210, 72), fir(400, 208, 48)]
} as const;
