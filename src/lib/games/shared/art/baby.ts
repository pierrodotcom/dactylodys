/* The baby dino of the egg game as parts, for the scenes that dress it, move it or hide it. */
import {
	BELLY,
	BELLY_BANDS,
	BELLY_SHADE,
	BODY,
	BODY_LIGHT,
	BODY_SHADE,
	BROWS,
	CHEEKS,
	CHIN_SHADE,
	EYES,
	FEET,
	HEAD,
	HEAD_LIGHTS,
	HEAD_OFFSET,
	HEAD_PLATES,
	HEAD_SHADE,
	MOUTH,
	NOSTRILS,
	RAISED_ARMS,
	REST_ARMS,
	SIDES,
	SNOUT_RIDGE,
	TONGUE,
	type Side
} from '../../hatching/shapes';
import { eye, form, joined, mark, part, shut, stroke, type Form, type Node } from './art';
import type { XY } from '$lib/ui/companion/geometry';

/** The feet are drawn under the shell it walks in: standing free, the baby has them under its body. */
const FEET_LIFT = -17;

const LEFT_EYE: XY = [47.4, 45.4];
const RIGHT_EYE: XY = [72.6, 45.4];

function shaded(d: string, tone: Form['tone'], shade: string, more: Partial<Form> = {}): Form {
	return { ...form(d, tone, { shade: 0 }), shade, ...more };
}

interface BodyOptions {
	readonly arms?: 'rest' | 'up' | 'none';
	readonly left?: 'rest' | 'up' | 'none';
	readonly right?: 'rest' | 'up' | 'none';
	readonly feet?: boolean;
}

export function babyBody(options: BodyOptions = {}): Node[] {
	const pose = (side: Side) => options[side] ?? options.arms ?? 'rest';
	const limbs = SIDES.flatMap((side) =>
		pose(side) === 'none' ? [] : [(pose(side) === 'up' ? RAISED_ARMS : REST_ARMS)[side]]
	);
	return [
		...(options.feet
			? [
					part(
						FEET.flatMap((foot) => [
							shaded(foot.fill, 'baby', foot.shade),
							stroke(foot.toes, 'thin'),
							form(foot.claws, 'white', { edge: 'thin', shade: 0 })
						]),
						undefined,
						undefined,
						`translate(0 ${FEET_LIFT})`
					)
				]
			: []),
		joined(
			...limbs.map((limb) => shaded(limb.fill, 'baby', limb.shade)),
			shaded(BODY, 'baby', BODY_SHADE, { lights: [BODY_LIGHT] })
		),
		...limbs.flatMap((limb) => [
			shaded(limb.hand.fill, 'baby', limb.hand.shade, { edge: 'none' }),
			stroke(limb.hand.line),
			stroke(limb.hand.fingers, 'thin')
		]),
		shaded(BELLY, 'baby-belly', BELLY_SHADE, { edge: 'thin' }),
		stroke(BELLY_BANDS, 'thin'),
		{ ...mark(CHIN_SHADE, 'baby'), shade: CHIN_SHADE }
	];
}

interface FaceOptions {
	readonly eyes?: 'open' | 'happy' | 'asleep' | 'wide' | 'none';
	/** Where wide eyes look, from -1 to 1 on each axis. */
	readonly look?: XY;
	readonly mouth?: 'smile' | 'none';
	readonly plates?: boolean;
	/** Drawn on the head, in its own 120 x 150 space. */
	readonly worn?: readonly Node[];
}

function eyesOf(options: FaceOptions): Node[] {
	const eyes = options.eyes ?? 'open';
	if (eyes === 'none') return [];
	if (eyes === 'happy' || eyes === 'asleep') {
		return [LEFT_EYE, RIGHT_EYE].map(([x, y]) => shut(x, y + 3, 7, eyes === 'happy'));
	}
	if (eyes === 'wide') {
		return [LEFT_EYE, RIGHT_EYE].flatMap(([x, y]) =>
			eye(x, y, 9.4, { look: options.look ?? [0, 0], iris: 'baby-plate' })
		);
	}
	return SIDES.map((side) => {
		const { white, iris, pupil, glints, lid } = EYES[side];
		return shaded(white, 'white', '', {
			marks: [
				mark(iris, 'baby-plate'),
				mark(pupil, 'ink'),
				...glints.map((glint) => mark(glint, 'white')),
				{ ...mark(lid, 'white'), shade: lid }
			]
		});
	});
}

export function babyHead(options: FaceOptions = {}): Node {
	return part(
		[
			...(options.plates === false
				? []
				: HEAD_PLATES.map((plate) =>
						part(
							[shaded(plate.d, 'baby-plate', plate.shade), stroke(plate.vein, 'thin')],
							undefined,
							undefined,
							plate.transform
						)
					)),
			shaded(HEAD, 'baby', HEAD_SHADE, { lights: HEAD_LIGHTS }),
			stroke(SNOUT_RIDGE, 'thin'),
			...SIDES.map((side) => mark(CHEEKS[side], 'baby-cheek')),
			...eyesOf(options),
			...SIDES.flatMap((side) => [mark(BROWS[side], 'ink'), mark(NOSTRILS[side], 'ink')]),
			...(options.mouth === 'none'
				? []
				: [form(MOUTH, 'ink', { shade: 0, marks: [mark(TONGUE, 'coral')] })]),
			...(options.worn ?? [])
		],
		undefined,
		undefined,
		`translate(0 ${HEAD_OFFSET})`
	);
}

/** The whole baby, from its feet to its plates. */
export function baby(options: BodyOptions & FaceOptions = {}): Node[] {
	return [...babyBody(options), babyHead(options)];
}
