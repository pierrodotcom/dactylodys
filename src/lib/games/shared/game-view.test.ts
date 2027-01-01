import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { NormalizedKeystroke } from '../../keyboard/types';
import { createGame, reduce, type GameState } from './game-state';
import { isOver, isRewarded, pickCyclic, viewOf } from './game-view';

function type(state: GameState, text: string): GameState {
	return [...text].reduce((current, value, index) => {
		const keystroke: NormalizedKeystroke = {
			kind: 'char',
			char: value,
			code: `Key${value.toUpperCase()}`,
			timestamp: (index + 1) * 100,
			composed: false
		};
		return reduce(current, { type: 'keystroke', keystroke }).state;
	}, state);
}

describe('viewOf', () => {
	it('gives the group, the progress in the group, the finished groups, the mood and the error', () => {
		let state = createGame(['fj', 'jf', 'dd'], 'retry');
		state = type(state, 'fj');
		state = reduce(state, { type: 'advance' }).state;
		state = type(state, 'xj');

		const view = viewOf(state, false);

		expect(view).toMatchObject({
			groupIndex: 1,
			group: ['j', 'f'],
			position: 1,
			completed: 1,
			total: 3,
			phase: 'typing',
			mood: 'idle',
			errorIndex: null
		});
	});

	it('reports the error in progress', () => {
		const charIndex = new Map([['x', [[{ code: 'KeyX', level: 'base' as const }]]]]);
		const state = type(createGame(['fj'], 'retry', { charIndex }), 'x');

		expect(viewOf(state, false)).toMatchObject({ errorIndex: 0, mood: 'oops', wrongCode: 'KeyX' });
	});

	it('has nothing waiting to be erased with the retry policy', () => {
		const state = type(createGame(['fj'], 'retry'), 'xk');

		expect(viewOf(state, false).pending).toEqual([]);
	});

	it('shows the wrong characters written after the good ones, until they are erased', () => {
		const backspace: NormalizedKeystroke = {
			kind: 'backspace',
			char: null,
			code: 'Backspace',
			timestamp: 1000,
			composed: false
		};
		const wrong = type(createGame(['fjd'], 'backspace'), 'fxk');
		expect(viewOf(wrong, false)).toMatchObject({
			position: 1,
			pending: ['x', 'k'],
			errorIndex: 1,
			mood: 'oops'
		});

		const once = reduce(wrong, { type: 'keystroke', keystroke: backspace }).state;
		expect(viewOf(once, false).pending).toEqual(['x']);

		const erased = reduce(once, {
			type: 'keystroke',
			keystroke: { ...backspace, timestamp: 1100 }
		}).state;
		expect(viewOf(erased, false)).toMatchObject({ position: 1, pending: [], errorIndex: 1 });

		const resumed = type(erased, 'j');
		expect(viewOf(resumed, false)).toMatchObject({ position: 2, pending: [], errorIndex: null });
	});

	it('counts the group whose reward is on screen as finished', () => {
		const state = type(createGame(['fj', 'jf'], 'retry'), 'fj');

		const view = viewOf(state, true);

		expect(view).toMatchObject({ completed: 1, phase: 'celebrating', reducedMotion: true });
		expect(isRewarded(view)).toBe(true);
	});

	it('goes on counting the groups from one play of the game to the next', () => {
		const state = type(createGame(['fj', 'jf', 'dd'], 'retry'), 'fj');

		expect(viewOf(state, false)).toMatchObject({ rewardIndex: 0, playOffset: 0 });
		expect(viewOf(state, false, [], 2)).toMatchObject({ rewardIndex: 6, playOffset: 6 });
	});

	it('shows a replayed game the scenes that come next, not the first ones again', () => {
		const groups = ['fj', 'jf', 'dd'];
		const scenes = ['a', 'b'];
		const firstPlay = viewOf(createGame(groups, 'retry'), false, scenes, 0).scene;
		const secondPlay = viewOf(createGame(groups, 'retry'), false, scenes, 1).scene;

		expect(firstPlay).toEqual({ kind: 'scene', id: 'a' });
		expect(secondPlay).toEqual({ kind: 'variant', index: 1 });
	});

	it('ignores a play count that is not a natural number', () => {
		const state = createGame(['fj'], 'retry');

		for (const playCount of [-1, 1.5, Number.NaN]) {
			expect(viewOf(state, false, [], playCount).rewardIndex).toBe(0);
		}
	});

	it('is not rewarded while typing', () => {
		expect(isRewarded(viewOf(createGame(['fj'], 'retry'), false))).toBe(false);
	});

	it('starts two neighbouring lessons of a game on different rewards', () => {
		const groups = ['fj', 'jf', 'dd', 'kk', 'll', 'ss', 'jj', 'ff'];
		const state = createGame(groups, 'retry');
		fc.assert(
			fc.property(
				fc.nat(40),
				fc.nat(20),
				fc.nat(12),
				fc.constantFrom('dinos', 'cuisine'),
				(rank, plays, unlocked, themeId) => {
					const scenes = Array.from({ length: unlocked }, (_, index) => `scene-${index}`);
					const first = viewOf(state, false, scenes, plays, { rank, themeId }).scene;
					const next = { rank: rank + 1, themeId };
					expect(viewOf(state, false, scenes, plays, next).scene).not.toEqual(first);
					expect(viewOf(state, false, scenes, plays + 1, next).scene).not.toEqual(first);
				}
			)
		);
	});

	it('keeps the order of the list outside a lesson and for the first lesson', () => {
		const state = createGame(['fj', 'jf'], 'retry');
		const outside = viewOf(state, false, ['a', 'b'], 0);
		const first = viewOf(state, false, ['a', 'b'], 0, { rank: 0, themeId: 'dinos' });

		expect(outside.scene).toEqual({ kind: 'scene', id: 'a' });
		expect(first.scene).toEqual({ kind: 'scene', id: 'a' });
	});

	it('sends the guest of the world once a play, never in calm motion nor outside a lesson', () => {
		const groups = ['fj', 'jf', 'dd', 'kk'];
		const flavor = { rank: 4, themeId: 'espace' };
		const guests = groups.map((_, index) => {
			let state = createGame(groups, 'retry');
			for (let group = 0; group < index; group += 1) {
				state = type(state, groups[group] ?? '');
				state = reduce(state, { type: 'advance' }).state;
			}
			return viewOf(state, false, [], 0, flavor).guest;
		});
		expect(guests.filter((guest) => guest !== null)).toEqual(['espace']);
		expect(guests[0]).toBeNull();

		const calm = createGame(groups, 'retry');
		const guestIndex = guests.indexOf('espace');
		let state = calm;
		for (let group = 0; group < guestIndex; group += 1) {
			state = type(state, groups[group] ?? '');
			state = reduce(state, { type: 'advance' }).state;
		}
		expect(viewOf(state, true, [], 0, flavor).guest).toBeNull();
		expect(viewOf(state, false, [], 0).guest).toBeNull();
	});

	it('shows no scene and only the four calm entrances in calm motion', () => {
		const groups = Array.from({ length: 12 }, () => 'fj');
		fc.assert(
			fc.property(fc.nat(40), fc.nat(20), fc.nat(11), (rank, plays, group) => {
				let state = createGame(groups, 'retry');
				for (let done = 0; done < group; done += 1) {
					state = type(state, 'fj');
					state = reduce(state, { type: 'advance' }).state;
				}
				const view = viewOf(state, true, ['a', 'b', 'c'], plays, { rank, themeId: 'dinos' });
				expect(view.scene.kind).toBe('variant');
				if (view.scene.kind === 'variant') expect(view.scene.index).toBeLessThan(4);
				expect(view.guest).toBeNull();
			})
		);
	});
});

describe('viewOf with a rhythm (D-11)', () => {
	const RHYTHM = { scenes: 3 };
	const GROUPS = Array.from({ length: 8 }, () => 'fj');
	const FLAVOR = { rank: 20, themeId: 'espace' };
	const SCENES = ['a', 'b', 'c', 'd', 'e'];

	/** What each group of a play shows once typed, then while the next one is typed. */
	function playThrough(plays: number, calm = false) {
		let state = createGame(GROUPS, 'retry');
		return GROUPS.map((group) => {
			state = type(state, group);
			const rewarded = viewOf(state, calm, SCENES, plays, FLAVOR, RHYTHM);
			state = reduce(state, { type: 'advance' }).state;
			return { rewarded, after: viewOf(state, calm, SCENES, plays, FLAVOR, RHYTHM) };
		});
	}

	it('keeps a whole scene for the third, two thirds and the end, a short reward elsewhere', () => {
		const shown = playThrough(0);
		const full = shown.map(({ rewarded }) => !rewarded.shortReward);
		expect(full).toEqual([false, false, true, false, false, true, false, true]);
		expect(shown.map(({ rewarded }) => rewarded.scene.kind === 'scene')).toEqual(full);
		// What has moved keeps its pace while the next group is typed: nothing starts again.
		for (const { rewarded, after } of shown) expect(after.shortReward).toBe(rewarded.shortReward);
		// The guest comes by with a whole scene, never with a short reward.
		const guests = shown.filter(({ rewarded }) => rewarded.guest !== null);
		expect(guests).toHaveLength(1);
		expect(guests[0]?.rewarded.shortReward).toBe(false);
	});

	it('goes through the scenes in order, from one play to the next', () => {
		const ids = [0, 1, 2, 3, 4].flatMap((plays) =>
			playThrough(plays).flatMap(({ rewarded }) =>
				rewarded.scene.kind === 'scene' ? [rewarded.scene.id] : []
			)
		);
		expect(ids).toHaveLength(15);
		ids.forEach((id, index) => {
			const next = ids[index + 1];
			if (next === undefined) return;
			expect(SCENES.indexOf(next)).toBe((SCENES.indexOf(id) + 1) % SCENES.length);
		});
	});

	it('keeps the same rhythm in calm motion, without a scene', () => {
		const shown = playThrough(0, true);
		expect(shown.map(({ rewarded }) => !rewarded.shortReward)).toEqual(
			playThrough(0).map(({ rewarded }) => !rewarded.shortReward)
		);
		expect(shown.every(({ rewarded }) => rewarded.scene.kind === 'variant')).toBe(true);
	});

	it('gives every group its whole reward without a rhythm', () => {
		const state = type(createGame(GROUPS, 'retry'), 'fj');
		expect(viewOf(state, false, SCENES, 0, FLAVOR).shortReward).toBe(false);
	});
});

describe('pickCyclic', () => {
	it('takes the items in order, then starts over', () => {
		const list = ['a', 'b', 'c'];

		expect([0, 1, 2, 3, 4, 5, 6].map((index) => pickCyclic(list, index))).toEqual([
			'a',
			'b',
			'c',
			'a',
			'b',
			'c',
			'a'
		]);
	});

	it('gives nothing for an empty list', () => {
		expect(pickCyclic([], 3)).toBeUndefined();
	});

	it('handles a negative index', () => {
		expect(pickCyclic(['a', 'b', 'c'], -1)).toBe('c');
	});
});

describe('isOver', () => {
	it('is true once the last reward is over, whether the game shows a final picture or not', () => {
		const view = viewOf(createGame(['a'], 'retry'), false);
		const phases = (['typing', 'celebrating', 'finale', 'complete'] as const).map((phase) =>
			isOver({ ...view, phase })
		);
		expect(phases).toEqual([false, false, true, true]);
	});
});
