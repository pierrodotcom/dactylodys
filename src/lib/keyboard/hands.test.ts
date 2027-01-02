import fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseFingeringProfile } from './fingering';
import { parseGeometry } from './geometry';
import {
	HAND_STROKES,
	fingerAngle,
	fingerMoves,
	fingerPoses,
	keyBoxes,
	keyboardSize,
	restingHands,
	tipAt,
	type FingerShape,
	type Point
} from './hands';
import { FINGERING_PROFILE_IDS } from './layout-ids';
import type { FingeringProfile, ModifierLevel } from './types';

const geometry = parseGeometry(
	JSON.parse(readFileSync('layouts/geometry/iso-105.json', 'utf8')) as unknown
);

function readFingering(id: string): FingeringProfile {
	return parseFingeringProfile(
		JSON.parse(readFileSync(`layouts/fingering/${id}.json`, 'utf8')) as unknown
	);
}

const PROFILES = FINGERING_PROFILE_IDS.map(readFingering);
const PROFILE_CASES = PROFILES.map((profile) => [profile.id, profile] as const);
const fingering = readFingering('ten-fingers-iso');
const twoIndex = readFingering('two-index-iso');
const sixFingers = readFingering('six-fingers-iso');
const boxes = keyBoxes(geometry);
const LEVELS: readonly ModifierLevel[] = ['base', 'shift', 'altgr', 'shiftAltgr'];
const FOUR_FINGERS = ['pinky', 'ring', 'middle', 'index'] as const;

const length = (shape: FingerShape) =>
	Math.hypot(shape.tip.x - shape.base.x, shape.tip.y - shape.base.y);

describe('keyBoxes and keyboardSize', () => {
	it('places the keys of a row one after the other, in key pitches', () => {
		expect(boxes.get('CapsLock')).toEqual({ left: 0, right: 1.75, center: { x: 0.875, y: 2.5 } });
		expect(boxes.get('KeyA')).toEqual({ left: 1.75, right: 2.75, center: { x: 2.25, y: 2.5 } });
		expect(boxes.get('Space')?.center).toEqual({ x: 7.5, y: 4.5 });
	});

	it('measures the widest row and counts the rows', () => {
		expect(keyboardSize(geometry)).toEqual({ width: 15, height: 5 });
	});

	it('starts a row after its offset', () => {
		const shifted = { ...geometry, rows: [{ offset: 0.5, keys: [{ code: 'KeyQ', width: 1 }] }] };
		expect(keyBoxes(shifted).get('KeyQ')?.left).toBe(0.5);
		expect(keyboardSize(shifted).width).toBe(1.5);
	});
});

describe('restingHands', () => {
	const hands = restingHands(geometry, fingering);

	it('draws two hands, the left one first', () => {
		expect(hands.map((hand) => hand.hand)).toEqual(['left', 'right']);
	});

	it('puts every fingertip on its home key and every knuckle below it', () => {
		for (const hand of hands) {
			for (const shape of hand.fingers) {
				const home = fingering.homeKeys[shape.finger];
				if (home !== undefined && !shape.finger.endsWith('thumb')) {
					expect(shape.tip).toEqual(boxes.get(home)?.center);
				}
				expect(shape.base.y).toBeGreaterThan(shape.tip.y);
				expect(shape.folded).toBe(false);
			}
		}
	});

	it('rests on the space bar only the thumb the fingering gives it to', () => {
		const space = boxes.get('Space');
		const thumbs = hands.flatMap((hand) =>
			hand.fingers.filter((shape) => shape.finger.endsWith('thumb'))
		);
		expect(thumbs.map((shape) => shape.finger)).toEqual(['right-thumb']);
		const tip = thumbs[0]?.tip;
		expect(tip?.y).toBe(space?.center.y);
		expect(tip?.x).toBeGreaterThan(space?.left ?? Infinity);
		expect(tip?.x).toBeLessThan(space?.right ?? -Infinity);
	});

	it('draws the left thumb instead when the fingering gives it the space bar', () => {
		const data = JSON.parse(readFileSync('layouts/fingering/ten-fingers-iso.json', 'utf8'));
		const homeKeys = Object.fromEntries(
			Object.entries(fingering.homeKeys).filter(([finger]) => finger !== 'right-thumb')
		);
		const leftThumb = parseFingeringProfile({
			...data,
			fingers: { ...data.fingers, Space: 'left-thumb' },
			homeKeys: { ...homeKeys, 'left-thumb': 'Space' }
		});
		const thumbs = restingHands(geometry, leftThumb).flatMap((hand) =>
			hand.fingers.filter((shape) => shape.finger.endsWith('thumb'))
		);
		expect(thumbs.map((shape) => shape.finger)).toEqual(['left-thumb']);
	});

	it.each(PROFILE_CASES)(
		'leaves the bottom row readable at rest in %s: no finger on the middle of a letter, the palm below',
		(_id, profile) => {
			// A letter is drawn in the middle of its key: measured on the screen, about 0.12 key pitch
			// above and below its centre, with a margin.
			const glyphHeight = 0.16;
			const halfStroke = HAND_STROKES.finger / 2 + HAND_STROKES.outline;
			const bottomRow = geometry.rows[3]?.keys ?? [];
			const letters = bottomRow
				.map((key) => boxes.get(key.code))
				.filter((box) => box !== undefined && box.right - box.left === 1)
				.map((box) => box?.center as Point);
			expect(letters.length).toBeGreaterThanOrEqual(10);

			const distance = (point: Point, from: Point, to: Point) => {
				const dx = to.x - from.x;
				const dy = to.y - from.y;
				const length = dx * dx + dy * dy;
				const along =
					length === 0 ? 0 : ((point.x - from.x) * dx + (point.y - from.y) * dy) / length;
				const t = Math.max(0, Math.min(1, along));
				return Math.hypot(point.x - (from.x + t * dx), point.y - (from.y + t * dy));
			};
			for (const hand of restingHands(geometry, profile)) {
				for (const letter of letters) {
					const middle = [-1, 0, 1].map((sy) => ({ x: letter.x, y: letter.y + sy * glyphHeight }));
					for (const shape of hand.fingers) {
						for (const point of middle) {
							expect(distance(point, shape.base, shape.tip)).toBeGreaterThan(halfStroke);
						}
					}
				}
				const palmTop = Math.min(...hand.palm.map((point) => point.y)) - halfStroke;
				expect(palmTop).toBeGreaterThan((letters[0]?.y ?? 0) + glyphHeight);
			}
		}
	);

	it('gives each hand a palm of four corners under its knuckles', () => {
		for (const hand of hands) {
			expect(hand.palm).toHaveLength(4);
			const knuckles = Math.max(...hand.fingers.map((shape) => shape.base.y));
			expect(Math.max(...hand.palm.map((point) => point.y))).toBeGreaterThan(knuckles);
		}
	});

	it('leaves out a hand whose index has no home key', () => {
		const homeKeys = { ...fingering.homeKeys };
		delete homeKeys['left-index'];
		expect(restingHands(geometry, { ...fingering, homeKeys }).map((hand) => hand.hand)).toEqual([
			'right'
		]);
	});
});

describe('restingHands with a reduced fingering (ADR-075, choice 6)', () => {
	const tenHands = restingHands(geometry, fingering);

	it.each(PROFILE_CASES)(
		'draws the four fingers of each hand in %s, never a hand of two',
		(_id, profile) => {
			const hands = restingHands(geometry, profile);
			expect(hands.map((hand) => hand.hand)).toEqual(['left', 'right']);
			for (const hand of hands) {
				const fingers = hand.fingers
					.filter((shape) => !shape.finger.endsWith('thumb'))
					.map((shape) => shape.finger);
				expect(fingers).toEqual(FOUR_FINGERS.map((name) => `${hand.hand}-${name}`));
			}
		}
	);

	it.each(PROFILE_CASES)('folds exactly the fingers that have no key in %s', (_id, profile) => {
		const used = new Set(Object.values(profile.fingers));
		for (const hand of restingHands(geometry, profile)) {
			for (const shape of hand.fingers)
				expect(shape.folded, shape.finger).toBe(!used.has(shape.finger));
		}
	});

	it.each(PROFILE_CASES)(
		'keeps the knuckles and the palms of ten fingers in %s',
		(_id, profile) => {
			const hands = restingHands(geometry, profile);
			expect(hands.map((hand) => hand.palm)).toEqual(tenHands.map((hand) => hand.palm));
			for (const [index, hand] of hands.entries()) {
				for (const shape of hand.fingers) {
					const ten = tenHands[index]?.fingers.find((other) => other.finger === shape.finger);
					if (ten !== undefined) expect(shape.base, shape.finger).toEqual(ten.base);
				}
			}
		}
	);

	it('draws a folded finger short: its tip stays under the home row, towards the knuckle', () => {
		const homeRow = boxes.get('KeyF')?.center.y ?? Infinity;
		const [left, right] = restingHands(geometry, twoIndex);
		for (const hand of [left, right]) {
			const index = hand?.fingers.find((shape) => shape.finger.endsWith('index'));
			const folded = hand?.fingers.filter((shape) => shape.folded) ?? [];
			expect(folded.map((shape) => shape.finger.split('-')[1])).toEqual([
				'pinky',
				'ring',
				'middle'
			]);
			for (const shape of folded) {
				expect(shape.tip.y, shape.finger).toBeGreaterThan(homeRow);
				expect(shape.tip.y, shape.finger).toBeLessThan(shape.base.y);
				expect(length(shape), shape.finger).toBeLessThan((index ? length(index) : 0) / 2);
			}
		}
	});

	it('rests the index fingers on F and J and the ring fingers on S and L with six fingers', () => {
		const tips = new Map(
			restingHands(geometry, sixFingers).flatMap((hand) =>
				hand.fingers.filter((shape) => !shape.folded).map((shape) => [shape.finger, shape.tip])
			)
		);
		expect(tips.get('left-index')).toEqual(boxes.get('KeyF')?.center);
		expect(tips.get('right-index')).toEqual(boxes.get('KeyJ')?.center);
		expect(tips.get('left-ring')).toEqual(boxes.get('KeyS')?.center);
		expect(tips.get('right-ring')).toEqual(boxes.get('KeyL')?.center);
		expect(tips.has('left-pinky')).toBe(false);
		expect(tips.has('right-pinky')).toBe(false);
	});
});

describe('fingerMoves', () => {
	it('moves the left middle finger from D up to E', () => {
		expect(fingerMoves(geometry, fingering, { code: 'KeyE', level: 'base' })).toEqual([
			{
				finger: 'left-middle',
				code: 'KeyE',
				from: boxes.get('KeyD')?.center,
				to: boxes.get('KeyE')?.center
			}
		]);
	});

	it('shows a key the finger rests on by a little press downwards', () => {
		const [move] = fingerMoves(geometry, fingering, { code: 'KeyF', level: 'base' });
		expect(move?.to.x).toBe(move?.from.x);
		expect(move?.to.y).toBeGreaterThan(move?.from.y ?? Infinity);
	});

	it('adds the little finger of the other hand on Shift for a capital', () => {
		const moves = fingerMoves(geometry, fingering, { code: 'KeyF', level: 'shift' });
		expect(moves.map((move) => [move.finger, move.code])).toEqual([
			['left-index', 'KeyF'],
			['right-pinky', 'ShiftRight']
		]);
	});

	it('goes to the near end of a wide key rather than to its middle', () => {
		const [, shift] = fingerMoves(geometry, fingering, { code: 'KeyF', level: 'shift' });
		const box = boxes.get('ShiftRight');
		expect(shift?.finger).toBe('right-pinky');
		expect(shift?.to.x).toBeLessThan(box?.center.x ?? -Infinity);
		expect(shift?.to.x).toBeGreaterThanOrEqual(box?.left ?? Infinity);
	});

	it('adds the right thumb on AltGr', () => {
		const moves = fingerMoves(geometry, fingering, { code: 'Digit2', level: 'altgr' });
		expect(moves.map((move) => move.code)).toEqual(['Digit2', 'AltRight']);
		expect(moves[1]?.finger).toBe('right-thumb');
	});

	it('shows nothing for a key that is not drawn or has no finger', () => {
		expect(fingerMoves(geometry, fingering, { code: 'Unknown', level: 'base' })).toEqual([]);
		expect(fingerMoves(geometry, fingering, { code: 'Escape', level: 'base' })).toEqual([]);
	});

	it('moves the left index from F up to E with two index fingers, and the other index on Shift', () => {
		const from = boxes.get('KeyF')?.center;
		expect(fingerMoves(geometry, twoIndex, { code: 'KeyE', level: 'base' })).toEqual([
			{ finger: 'left-index', code: 'KeyE', from, to: boxes.get('KeyE')?.center }
		]);
		const capital = fingerMoves(geometry, twoIndex, { code: 'KeyE', level: 'shift' });
		expect(capital.map((move) => [move.finger, move.code])).toEqual([
			['left-index', 'KeyE'],
			['right-index', 'ShiftRight']
		]);
	});

	it('moves the left ring finger from S to the key of the little finger with six fingers', () => {
		const [move] = fingerMoves(geometry, sixFingers, { code: 'KeyA', level: 'base' });
		expect(move?.finger).toBe('left-ring');
		expect(move?.from).toEqual(boxes.get('KeyS')?.center);
		expect(move?.to).toEqual(boxes.get('KeyA')?.center);
	});

	it.each(PROFILE_CASES)(
		'always lands on the key it shows in %s, starting from where an unfolded finger rests',
		(_id, profile) => {
			const codes = Object.keys(profile.fingers).filter((code) => boxes.has(code));
			const folded = new Set(
				restingHands(geometry, profile).flatMap((hand) =>
					hand.fingers.filter((shape) => shape.folded).map((shape) => shape.finger)
				)
			);
			fc.assert(
				fc.property(fc.constantFrom(...codes), fc.constantFrom(...LEVELS), (code, level) => {
					const moves = fingerMoves(geometry, profile, { code, level });
					expect(moves[0]?.code).toBe(code);
					for (const move of moves) {
						const box = boxes.get(move.code);
						expect(move.finger).toBe(profile.fingers[move.code]);
						expect(folded.has(move.finger)).toBe(false);
						expect(move.to.x).toBeGreaterThanOrEqual(box?.left ?? Infinity);
						expect(move.to.x).toBeLessThanOrEqual(box?.right ?? -Infinity);
						expect(Math.abs(move.to.y - (box?.center.y ?? Infinity))).toBeLessThan(0.5);
						expect(move.to).not.toEqual(move.from);
					}
				})
			);
		}
	);
});

describe('tipAt', () => {
	const move = {
		finger: 'left-middle' as const,
		code: 'KeyE',
		from: { x: 4, y: 2.5 },
		to: { x: 3.5, y: 1.5 }
	};

	it('rests at 0, lands on the key at 1, and is halfway at 0.5', () => {
		expect(tipAt(move, 0)).toEqual(move.from);
		expect(tipAt(move, 1)).toEqual(move.to);
		expect(tipAt(move, 0.5)).toEqual({ x: 3.75, y: 2 });
	});
});

describe('fingerPoses', () => {
	/** Further than this from its straight way, in key pitches, a finger would be seen to swerve. */
	const MOST_ASIDE = 0.08;

	it.each(PROFILE_CASES)(
		'leads every finger from its rest to its key along the straight way, in %s',
		(_id, profile) => {
			const bases = new Map(
				restingHands(geometry, profile).flatMap((hand) =>
					hand.fingers.map((shape) => [shape.finger, shape.base] as const)
				)
			);
			for (const code of Object.keys(profile.fingers)) {
				for (const level of LEVELS) {
					for (const move of fingerMoves(geometry, profile, { code, level })) {
						const base = bases.get(move.finger) as Point;
						const poses = fingerPoses(base, move);
						const angle = fingerAngle({ base, tip: move.from });
						const tipOf = (turn: number, reached: number): Point => ({
							x: base.x + Math.cos(((angle + turn) * Math.PI) / 180) * reached,
							y: base.y + Math.sin(((angle + turn) * Math.PI) / 180) * reached
						});
						const last = poses.length - 1;
						expect(poses[0]?.turn).toBe(0);
						poses.forEach((pose, step) => {
							const straight = tipAt(move, step / last);
							const tip = tipOf(pose.turn, pose.length);
							expect(tip.x).toBeCloseTo(straight.x, 9);
							expect(tip.y).toBeCloseTo(straight.y, 9);
							// Half way to the next pose, where the browser turns and stretches evenly.
							const next = poses[step + 1];
							if (next === undefined) return;
							const between = tipOf((pose.turn + next.turn) / 2, (pose.length + next.length) / 2);
							const middle = tipAt(move, (step + 0.5) / last);
							const aside = Math.hypot(between.x - middle.x, between.y - middle.y);
							expect(aside, `${code} ${level} ${move.finger}`).toBeLessThan(MOST_ASIDE);
						});
					}
				}
			}
		}
	);

	it('turns the short way round when the finger crosses the left of its knuckle', () => {
		const move = {
			finger: 'left-thumb' as const,
			code: 'KeyE',
			from: { x: -1, y: 0.1 },
			to: { x: -1, y: -0.1 }
		};
		for (const { turn } of fingerPoses({ x: 0, y: 0 }, move)) {
			expect(Math.abs(turn)).toBeLessThan(20);
		}
	});
});
