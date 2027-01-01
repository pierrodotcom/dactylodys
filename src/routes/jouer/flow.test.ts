import { describe, expect, it } from 'vitest';
import type { StoryMoment } from '$lib/engine/story';
import {
	INITIAL_SCREEN,
	transition,
	type FlowEvent,
	type Screen,
	type SettingsOrigin
} from './flow';

const LESSON = 'fr.lesson.one';
const NEXT = 'fr.lesson.two';
const LINE: StoryMoment = {
	kind: 'line',
	text: 'Line.',
	art: 'line',
	worldId: 'fr.world.one',
	lessonId: LESSON
};
const ENDING: StoryMoment = {
	kind: 'ending',
	text: 'End.',
	art: 'end',
	worldId: 'fr.world.one',
	lessonId: null
};
const OPENING: StoryMoment = {
	kind: 'opening',
	text: 'Open.',
	art: 'open',
	worldId: 'fr.world.two',
	lessonId: null
};
const RESULT: Screen = { name: 'result', lessonId: LESSON };

function run(events: readonly FlowEvent[], from: Screen = INITIAL_SCREEN): Screen {
	return events.reduce(transition, from);
}

describe('screen automaton', () => {
	it('starts on the loading screen, then shows the players', () => {
		expect(INITIAL_SCREEN).toEqual({ name: 'loading' });
		expect(run([{ type: 'profiles-loaded' }])).toEqual({ name: 'players' });
	});

	it('sends a new player to the keyboard check, then to the map', () => {
		const screen = run([
			{ type: 'profiles-loaded' },
			{ type: 'new-player' },
			{ type: 'player-chosen', calibrated: false }
		]);
		expect(screen).toEqual({ name: 'keyboard-check' });
		expect(transition(screen, { type: 'keyboard-checked' })).toEqual({ name: 'map' });
	});

	it('skips the keyboard check for a player who has already done it', () => {
		const screen = run([{ type: 'profiles-loaded' }, { type: 'player-chosen', calibrated: true }]);
		expect(screen).toEqual({ name: 'map' });
	});

	it('resumes the last player straight from the loading screen', () => {
		expect(run([{ type: 'player-chosen', calibrated: true }])).toEqual({ name: 'map' });
		expect(run([{ type: 'player-chosen', calibrated: false }])).toEqual({
			name: 'keyboard-check'
		});
	});

	it('goes back from the new player form to the list', () => {
		const screen = run([
			{ type: 'profiles-loaded' },
			{ type: 'new-player' },
			{ type: 'cancel-new-player' }
		]);
		expect(screen).toEqual({ name: 'players' });
	});

	it('opens an unlocked lesson and refuses a locked one', () => {
		const map: Screen = { name: 'map' };

		expect(transition(map, { type: 'open-lesson', lessonId: LESSON, unlocked: true })).toEqual({
			name: 'intro',
			lessonId: LESSON
		});
		expect(transition(map, { type: 'open-lesson', lessonId: LESSON, unlocked: false })).toBe(map);
	});

	it('plays a lesson from the intro to the result', () => {
		const screen = run(
			[
				{ type: 'open-lesson', lessonId: LESSON, unlocked: true },
				{ type: 'start' },
				{ type: 'completed' }
			],
			{ name: 'map' }
		);
		expect(screen).toEqual({ name: 'result', lessonId: LESSON });
	});

	it('goes back to the map when the child quits the game', () => {
		const screen = run([{ type: 'quit' }], { name: 'game', lessonId: LESSON });
		expect(screen).toEqual({ name: 'map' });
	});

	it('offers the next lesson, a replay, the map and a break from the result', () => {
		const result: Screen = { name: 'result', lessonId: LESSON };

		expect(transition(result, { type: 'next-lesson', lessonId: 'fr.lesson.two' })).toEqual({
			name: 'intro',
			lessonId: 'fr.lesson.two'
		});
		expect(transition(result, { type: 'replay' })).toEqual({ name: 'game', lessonId: LESSON });
		expect(transition(result, { type: 'back-to-map' })).toEqual({ name: 'map' });
		expect(transition(result, { type: 'take-break' })).toEqual({ name: 'break' });
	});

	it('comes back from the break to the map', () => {
		expect(transition({ name: 'break' }, { type: 'back-to-map' })).toEqual({ name: 'map' });
	});

	it('opens the settings from the map, a lesson, a result and the break, and comes back there', () => {
		const origins: SettingsOrigin[] = [
			{ name: 'map' },
			{ name: 'intro', lessonId: LESSON },
			{ name: 'result', lessonId: LESSON },
			{ name: 'break' },
			{ name: 'help-done' }
		];
		for (const origin of origins) {
			const screen = transition(origin, { type: 'open-settings' });
			expect(screen).toEqual({ name: 'settings', back: origin });
			expect(transition(screen, { type: 'close-settings' })).toEqual(origin);
		}
	});

	it('leaves a paused game for the settings, and comes back to the game', () => {
		const screen = transition({ name: 'game', lessonId: LESSON }, { type: 'open-settings' });
		expect(screen).toEqual({ name: 'settings', back: { name: 'game', lessonId: LESSON } });
		expect(transition(screen, { type: 'close-settings' })).toEqual({
			name: 'game',
			lessonId: LESSON
		});
	});

	it('does not open the settings before a player is chosen', () => {
		for (const screen of [
			INITIAL_SCREEN,
			{ name: 'players' },
			{ name: 'new-player' }
		] as Screen[]) {
			expect(transition(screen, { type: 'open-settings' })).toBe(screen);
		}
	});

	it('changes player from every screen except the game', () => {
		const allowed: Screen[] = [
			{ name: 'map' },
			{ name: 'settings', back: { name: 'map' } },
			{ name: 'intro', lessonId: LESSON },
			{ name: 'result', lessonId: LESSON },
			{ name: 'break' },
			{ name: 'keyboard-check' },
			{ name: 'companion', back: { name: 'map' } },
			{ name: 'help-done' }
		];
		for (const screen of allowed) {
			expect(transition(screen, { type: 'change-player' })).toEqual({ name: 'players' });
		}
		for (const game of [{ name: 'game', lessonId: LESSON }, { name: 'help-game' }] as Screen[]) {
			expect(transition(game, { type: 'change-player' })).toBe(game);
		}
	});

	it('gives every screen of a player back to the player list once the player is removed', () => {
		const withPlayer: Screen[] = [
			{ name: 'map' },
			{ name: 'keyboard-check' },
			{ name: 'settings', back: { name: 'game', lessonId: LESSON } },
			{ name: 'intro', lessonId: LESSON },
			{ name: 'game', lessonId: LESSON },
			{ name: 'help-game' },
			{ name: 'free-game' },
			{ name: 'result', lessonId: LESSON },
			{ name: 'story', moments: [LINE], index: 0, then: { name: 'intro', lessonId: LESSON } },
			{ name: 'story-so-far' },
			{ name: 'companion', back: { name: 'map' } },
			{ name: 'hideout' },
			{ name: 'break' }
		];
		for (const screen of withPlayer) {
			expect(transition(screen, { type: 'player-removed' })).toEqual({ name: 'players' });
		}
	});

	it('changes nothing for a removed player on the screens no player is on', () => {
		for (const screen of [
			INITIAL_SCREEN,
			{ name: 'players' },
			{ name: 'new-player' }
		] as Screen[]) {
			expect(transition(screen, { type: 'player-removed' })).toBe(screen);
		}
	});

	it('opens the companion from every screen with the bar at the top, and comes back there', () => {
		const origins: SettingsOrigin[] = [
			{ name: 'map' },
			{ name: 'intro', lessonId: LESSON },
			{ name: 'result', lessonId: LESSON },
			{ name: 'break' },
			{ name: 'help-done' }
		];
		for (const origin of origins) {
			const screen = transition(origin, { type: 'open-companion' });
			expect(screen).toEqual({ name: 'companion', back: origin });
			expect(transition(screen, { type: 'close-companion' })).toEqual(origin);
		}
	});

	it('does not open the companion during a game, before a player is chosen, or from the settings', () => {
		for (const screen of [
			INITIAL_SCREEN,
			{ name: 'players' },
			{ name: 'new-player' },
			{ name: 'keyboard-check' },
			{ name: 'game', lessonId: LESSON },
			{ name: 'help-game' },
			{ name: 'settings', back: { name: 'map' } }
		] as Screen[]) {
			expect(transition(screen, { type: 'open-companion' })).toBe(screen);
		}
	});

	it('plays a help quest from the map up to the thanks, then goes back to the map', () => {
		const game = transition({ name: 'map' }, { type: 'start-help' });
		expect(game).toEqual({ name: 'help-game' });
		const thanks = transition(game, { type: 'completed' });
		expect(thanks).toEqual({ name: 'help-done' });
		expect(transition(thanks, { type: 'back-to-map' })).toEqual({ name: 'map' });
	});

	it('leaves a help quest for the map when the child quits it', () => {
		expect(transition({ name: 'help-game' }, { type: 'quit' })).toEqual({ name: 'map' });
	});

	it('leaves a paused help quest for the settings, and comes back to it', () => {
		const screen = transition({ name: 'help-game' }, { type: 'open-settings' });
		expect(screen).toEqual({ name: 'settings', back: { name: 'help-game' } });
		expect(transition(screen, { type: 'close-settings' })).toEqual({ name: 'help-game' });
	});

	it('opens the free note from the map and from a result, and only ever leaves it for the map', () => {
		const note = transition({ name: 'map' }, { type: 'open-note' });
		expect(note).toEqual({ name: 'free-note' });
		expect(transition({ name: 'result', lessonId: 'l1' }, { type: 'open-note' })).toEqual(note);
		expect(transition({ name: 'break' }, { type: 'open-note' })).toEqual({ name: 'break' });
		expect(transition(note, { type: 'completed' })).toBe(note);
		expect(transition(note, { type: 'back-to-map' })).toEqual({ name: 'map' });
	});

	it('opens the notebook of the journey, and a text copied again leads back to it', () => {
		const stop = { id: 'fr.stop.one', title: 'Une escale', themeId: 'espace' };
		const notebook = transition({ name: 'journey' }, { type: 'open-notebook' });
		expect(notebook).toEqual({ name: 'journey-notebook' });
		const game = transition(notebook, { type: 'copy-again', stop });
		expect(game).toEqual({ name: 'journey-game', stop, again: true });
		const settings = transition(game, { type: 'open-settings' });
		expect(transition(settings, { type: 'close-settings' })).toEqual(game);
		for (const type of ['completed', 'quit'] as const) {
			expect(transition(game, { type })).toEqual(notebook);
		}
		const pace = transition(notebook, { type: 'open-pace' });
		expect(pace).toEqual({ name: 'journey-pace' });
		expect(transition(pace, { type: 'back-to-notebook' })).toEqual(notebook);
		expect(transition(notebook, { type: 'back-to-journey' })).toEqual({ name: 'journey' });
		expect(transition({ name: 'map' }, { type: 'open-pace' })).toEqual({ name: 'map' });
	});

	it('visits a stop of the journey: a part played or written leads back to the stop', () => {
		const stop = { id: 'fr.stop.one', title: 'Une escale', themeId: 'espace' };
		const at = { name: 'journey-stop', stop } as const;
		expect(run([{ type: 'open-journey' }, { type: 'open-stop', stop }], { name: 'map' })).toEqual(
			at
		);
		const game = transition(at, { type: 'start' });
		expect(game).toEqual({ name: 'journey-game', stop });
		expect(transition(game, { type: 'quit' })).toEqual(at);
		expect(transition(game, { type: 'completed' })).toEqual(at);
		const settings = transition(game, { type: 'open-settings' });
		expect(transition(settings, { type: 'close-settings' })).toEqual(game);
		const writing = transition(at, { type: 'open-writing' });
		expect(writing).toEqual({ name: 'journey-write', stop });
		expect(transition(writing, { type: 'open-settings' })).toBe(writing);
		expect(transition(writing, { type: 'back-to-stop' })).toEqual(at);
		const list = transition(at, { type: 'back-to-journey' });
		expect(list).toEqual({ name: 'journey' });
		expect(transition(list, { type: 'back-to-map' })).toEqual({ name: 'map' });
		expect(transition({ name: 'break' }, { type: 'open-journey' })).toEqual({ name: 'break' });
	});

	it('plays the free practice from the map, through the choice of a game, up to its end', () => {
		const choice = transition({ name: 'map' }, { type: 'open-free' });
		expect(choice).toEqual({ name: 'free-intro' });
		expect(transition(choice, { type: 'back-to-map' })).toEqual({ name: 'map' });
		const game = transition(choice, { type: 'start' });
		expect(game).toEqual({ name: 'free-game' });
		expect(transition(game, { type: 'quit' })).toEqual({ name: 'map' });
		const done = transition(game, { type: 'completed' });
		expect(done).toEqual({ name: 'free-done' });
		expect(transition(done, { type: 'back-to-map' })).toEqual({ name: 'map' });
	});

	it('pauses the free practice for the settings and gives it back', () => {
		const screen = transition({ name: 'free-game' }, { type: 'open-settings' });
		expect(screen).toEqual({ name: 'settings', back: { name: 'free-game' } });
		expect(transition(screen, { type: 'close-settings' })).toEqual({ name: 'free-game' });
		expect(transition({ name: 'free-game' }, { type: 'change-player' })).toEqual({
			name: 'free-game'
		});
		expect(transition({ name: 'free-done' }, { type: 'change-player' })).toEqual({
			name: 'players'
		});
	});

	it('opens the free practice from the map only', () => {
		for (const screen of [
			{ name: 'intro', lessonId: LESSON },
			{ name: 'help-done' },
			{ name: 'free-done' }
		] as Screen[]) {
			expect(transition(screen, { type: 'open-free' })).toBe(screen);
		}
	});

	it('starts a help quest from the map only', () => {
		for (const screen of [
			{ name: 'intro', lessonId: LESSON },
			{ name: 'result', lessonId: LESSON },
			{ name: 'break' },
			{ name: 'help-done' },
			{ name: 'companion', back: { name: 'map' } }
		] as Screen[]) {
			expect(transition(screen, { type: 'start-help' })).toBe(screen);
		}
	});

	it('ignores an event that makes no sense on the current screen', () => {
		const players: Screen = { name: 'players' };
		const map: Screen = { name: 'map' };

		expect(transition(players, { type: 'start' })).toBe(players);
		expect(transition(map, { type: 'completed' })).toBe(map);
		expect(transition(INITIAL_SCREEN, { type: 'start' })).toBe(INITIAL_SCREEN);
	});

	describe('story between two exercises', () => {
		it('leads a new child from the keyboard check to the opening, the first lesson, then the map', () => {
			const told = transition(
				{ name: 'keyboard-check' },
				{ type: 'tell', moments: [OPENING], then: { name: 'intro', lessonId: LESSON } }
			);
			expect(told).toMatchObject({ name: 'story', index: 0 });
			expect(run([{ type: 'story-next' }], told)).toEqual({ name: 'intro', lessonId: LESSON });
			expect(run([{ type: 'story-next' }, { type: 'back-to-map' }], told)).toEqual({ name: 'map' });
			expect(run([{ type: 'back-to-map' }], told)).toEqual({ name: 'map' });
		});

		it('tells the opening of a world before the lesson screen', () => {
			const screen = transition(
				{ name: 'map' },
				{
					type: 'tell',
					moments: [OPENING],
					then: { name: 'intro', lessonId: NEXT }
				}
			);
			expect(screen).toEqual({
				name: 'story',
				moments: [OPENING],
				index: 0,
				then: { name: 'intro', lessonId: NEXT }
			});
			expect(transition(screen, { type: 'story-next' })).toEqual({ name: 'intro', lessonId: NEXT });
		});

		it('goes straight to the lesson when there is nothing to tell', () => {
			expect(
				transition(
					{ name: 'map' },
					{ type: 'tell', moments: [], then: { name: 'intro', lessonId: LESSON } }
				)
			).toEqual({ name: 'intro', lessonId: LESSON });
		});

		it('tells each moment in turn after the result, then goes where the child chose', () => {
			const told = run(
				[
					{
						type: 'tell',
						moments: [LINE, ENDING, OPENING],
						then: { name: 'intro', lessonId: NEXT }
					},
					{ type: 'story-next' }
				],
				RESULT
			);
			expect(told).toMatchObject({ name: 'story', index: 1 });
			expect(run([{ type: 'story-next' }, { type: 'story-next' }], told)).toEqual({
				name: 'intro',
				lessonId: NEXT
			});
		});

		it('goes straight to the map: the line won waits in the notebook (ADR-051)', () => {
			expect(transition(RESULT, { type: 'tell', moments: [LINE], then: { name: 'map' } })).toEqual({
				name: 'map'
			});
		});

		it('goes straight to the break: a child who asked for a break is not told the story first', () => {
			expect(
				transition(RESULT, { type: 'tell', moments: [LINE], then: { name: 'break' } })
			).toEqual({ name: 'break' });
		});

		it('ignores a replay while the story is told', () => {
			const story = run(
				[{ type: 'tell', moments: [LINE], then: { name: 'intro', lessonId: NEXT } }],
				RESULT
			);
			expect(transition(story, { type: 'replay' })).toEqual(story);
		});

		it('leaves the story for the map when the child goes back', () => {
			const story = run(
				[{ type: 'tell', moments: [LINE, ENDING], then: { name: 'intro', lessonId: NEXT } }],
				RESULT
			);
			expect(transition(story, { type: 'back-to-map' })).toEqual({ name: 'map' });
		});

		it('does not tell from the map what leads anywhere but a lesson', () => {
			const map: Screen = { name: 'map' };
			expect(transition(map, { type: 'tell', moments: [LINE], then: { name: 'break' } })).toEqual(
				map
			);
		});

		it('opens the story so far from the map and comes back to it', () => {
			const notebook = transition({ name: 'map' }, { type: 'open-story-so-far' });
			expect(notebook).toEqual({ name: 'story-so-far' });
			expect(transition(notebook, { type: 'back-to-map' })).toEqual({ name: 'map' });
			expect(transition(notebook, { type: 'change-player' })).toEqual({ name: 'players' });
		});

		it('opens the hideout from the map only, and goes back to the map', () => {
			const hideout = transition({ name: 'map' }, { type: 'open-hideout' });
			expect(hideout).toEqual({ name: 'hideout' });
			expect(transition(hideout, { type: 'close-hideout' })).toEqual({ name: 'map' });
			expect(transition(hideout, { type: 'change-player' })).toEqual({ name: 'players' });
			expect(transition(hideout, { type: 'open-settings' })).toEqual(hideout);
			const result: Screen = { name: 'result', lessonId: NEXT };
			expect(transition(result, { type: 'open-hideout' })).toEqual(result);
		});

		it('opens neither settings nor the companion over the story', () => {
			const story = run(
				[{ type: 'tell', moments: [LINE], then: { name: 'intro', lessonId: NEXT } }],
				RESULT
			);
			expect(story).toMatchObject({ name: 'story' });
			expect(transition(story, { type: 'open-settings' })).toEqual(story);
			expect(transition(story, { type: 'open-companion' })).toEqual(story);
			expect(transition(story, { type: 'change-player' })).toEqual(story);
		});
	});
});
