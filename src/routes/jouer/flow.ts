import type { StoryMoment } from '$lib/engine/story';

/** Where the child goes once the story told between two exercises is over. */
export type StoryDestination =
	| { readonly name: 'intro'; readonly lessonId: string }
	| { readonly name: 'map' }
	| { readonly name: 'break' };

/** What the screens around a stop say of it, without the texts it holds. */
export interface StopFace {
	readonly id: string;
	readonly title: string;
	readonly themeId: string;
}

export type Screen =
	| { readonly name: 'loading' }
	| { readonly name: 'players' }
	| { readonly name: 'new-player' }
	| { readonly name: 'keyboard-check' }
	| { readonly name: 'map' }
	| { readonly name: 'settings'; readonly back: SettingsOrigin }
	| { readonly name: 'intro'; readonly lessonId: string }
	| { readonly name: 'game'; readonly lessonId: string }
	| { readonly name: 'result'; readonly lessonId: string }
	| { readonly name: 'break' }
	| { readonly name: 'companion'; readonly back: SettingsOrigin }
	/** The hideout the child decorates, opened from the map only (ADR-057, proposal 18). */
	| { readonly name: 'hideout' }
	/** The short game of a help quest: no lesson, no stars. */
	| { readonly name: 'help-game' }
	/** The companion says thank you after a help quest. */
	| { readonly name: 'help-done' }
	/** One moment of the story, said and drawn, between two exercises (ADR-042). */
	| {
			readonly name: 'story';
			readonly moments: readonly StoryMoment[];
			readonly index: number;
			readonly then: StoryDestination;
	  }
	/** The travel notebook: every moment already won (ADR-027). */
	| { readonly name: 'story-so-far' }
	/** The free practice of the words of the adult: the choice of the game. */
	| { readonly name: 'free-intro' }
	/** « Le petit mot libre »: nothing to type, nothing kept; only the map and some results lead there. */
	| { readonly name: 'free-note' }
	/** Its game: no lesson, no stars. */
	| { readonly name: 'free-game' }
	/** Its end: the child is told well done, then goes back to the map. */
	| { readonly name: 'free-done' }
	/** « Le grand voyage »: its stops, then one of them, a part played there, a part written there. */
	| { readonly name: 'journey' }
	| { readonly name: 'journey-stop'; readonly stop: StopFace }
	/** `again`: a text of the notebook copied once more; its end leads back there. */
	| { readonly name: 'journey-game'; readonly stop: StopFace; readonly again?: true }
	| { readonly name: 'journey-write'; readonly stop: StopFace }
	/** The texts already copied there, and the child's hand beside its keyboard, when it asks. */
	| { readonly name: 'journey-notebook' }
	| { readonly name: 'journey-pace' };

/**
 * Screens that the settings and the companion open from and come back to. A game paused for the
 * settings is kept as it was and given back (the companion does not open during a game).
 */
export type SettingsOrigin =
	| { readonly name: 'game'; readonly lessonId: string }
	| { readonly name: 'help-game' }
	| { readonly name: 'free-game' }
	| { readonly name: 'map' }
	| { readonly name: 'intro'; readonly lessonId: string }
	| { readonly name: 'result'; readonly lessonId: string }
	| { readonly name: 'break' }
	| { readonly name: 'help-done' }
	| { readonly name: 'free-intro' }
	| { readonly name: 'free-done' }
	| { readonly name: 'journey' }
	| { readonly name: 'journey-stop'; readonly stop: StopFace }
	| { readonly name: 'journey-game'; readonly stop: StopFace; readonly again?: true }
	| { readonly name: 'journey-notebook' }
	| { readonly name: 'journey-pace' };

export type FlowEvent =
	| { readonly type: 'profiles-loaded' }
	| { readonly type: 'new-player' }
	| { readonly type: 'cancel-new-player' }
	| { readonly type: 'player-chosen'; readonly calibrated: boolean }
	| { readonly type: 'keyboard-checked' }
	| { readonly type: 'open-settings' }
	| { readonly type: 'close-settings' }
	| { readonly type: 'open-companion' }
	| { readonly type: 'close-companion' }
	| { readonly type: 'open-hideout' }
	| { readonly type: 'close-hideout' }
	| { readonly type: 'start-help' }
	| { readonly type: 'open-free' }
	| { readonly type: 'open-note' }
	| { readonly type: 'open-journey' }
	| { readonly type: 'open-stop'; readonly stop: StopFace }
	| { readonly type: 'open-writing' }
	| { readonly type: 'back-to-journey' }
	| { readonly type: 'back-to-stop' }
	| { readonly type: 'open-notebook' }
	| { readonly type: 'copy-again'; readonly stop: StopFace }
	| { readonly type: 'open-pace' }
	| { readonly type: 'back-to-notebook' }
	| { readonly type: 'change-player' }
	/** The profile on screen was deleted from the adult space, in another page of the app. */
	| { readonly type: 'player-removed' }
	| { readonly type: 'open-lesson'; readonly lessonId: string; readonly unlocked: boolean }
	| { readonly type: 'start' }
	| { readonly type: 'quit' }
	| { readonly type: 'completed' }
	| { readonly type: 'next-lesson'; readonly lessonId: string }
	| { readonly type: 'replay' }
	| { readonly type: 'back-to-map' }
	| { readonly type: 'take-break' }
	| {
			readonly type: 'tell';
			readonly moments: readonly StoryMoment[];
			readonly then: StoryDestination;
	  }
	| { readonly type: 'story-next' }
	| { readonly type: 'open-story-so-far' };

export const INITIAL_SCREEN: Screen = { name: 'loading' };

/** Screens where leaving for the player list is allowed: never in the middle of a game. */
const CAN_CHANGE_PLAYER: ReadonlySet<Screen['name']> = new Set([
	'map',
	'settings',
	'intro',
	'result',
	'break',
	'keyboard-check',
	'companion',
	'hideout',
	'help-done',
	'story-so-far',
	'free-intro',
	'free-note',
	'free-done',
	'journey',
	'journey-stop',
	'journey-write',
	'journey-notebook',
	'journey-pace'
]);

/** Screens no player is on yet. */
const WITHOUT_PLAYER: ReadonlySet<Screen['name']> = new Set(['loading', 'players', 'new-player']);

function originOf(screen: Screen): SettingsOrigin | null {
	switch (screen.name) {
		case 'map':
		case 'intro':
		case 'result':
		case 'break':
		case 'help-done':
		case 'free-intro':
		case 'free-done':
		case 'journey':
		case 'journey-stop':
		case 'journey-notebook':
		case 'journey-pace':
			return screen;
		default:
			return null;
	}
}

function openSettings(screen: Screen): Screen {
	if (
		screen.name === 'game' ||
		screen.name === 'help-game' ||
		screen.name === 'free-game' ||
		screen.name === 'journey-game'
	) {
		return { name: 'settings', back: screen };
	}
	const back = originOf(screen);
	return back === null ? screen : { name: 'settings', back };
}

/**
 * The story screen, or the destination at once. The story is told only on the way to a lesson,
 * the adventure going on (ADR-051): the map and the break are reached straight away, and what was
 * won waits in the notebook (`storySoFar`).
 */
function tell(moments: readonly StoryMoment[], then: StoryDestination): Screen {
	return moments.length === 0 || then.name !== 'intro'
		? then
		: { name: 'story', moments, index: 0, then };
}

function openCompanion(screen: Screen): Screen {
	const back = originOf(screen);
	return back === null ? screen : { name: 'companion', back };
}

/** Pure screen automaton. An event that makes no sense on the current screen changes nothing. */
export function transition(screen: Screen, event: FlowEvent): Screen {
	if (event.type === 'change-player') {
		return CAN_CHANGE_PLAYER.has(screen.name) ? { name: 'players' } : screen;
	}

	// Nothing is left to play with: every screen of that player, a game included, gives way.
	if (event.type === 'player-removed') {
		return WITHOUT_PLAYER.has(screen.name) ? screen : { name: 'players' };
	}

	if (event.type === 'open-settings') return openSettings(screen);
	if (event.type === 'open-companion') return openCompanion(screen);

	switch (screen.name) {
		case 'loading':
			if (event.type === 'profiles-loaded') return { name: 'players' };
			if (event.type === 'player-chosen') {
				return { name: event.calibrated ? 'map' : 'keyboard-check' };
			}
			return screen;
		case 'players':
			if (event.type === 'new-player') return { name: 'new-player' };
			if (event.type === 'player-chosen') {
				return { name: event.calibrated ? 'map' : 'keyboard-check' };
			}
			return screen;
		case 'new-player':
			if (event.type === 'cancel-new-player') return { name: 'players' };
			if (event.type === 'player-chosen') {
				return { name: event.calibrated ? 'map' : 'keyboard-check' };
			}
			return screen;
		case 'keyboard-check':
			// A new child goes straight on to the first lesson, its story first (audit V-13).
			if (event.type === 'tell') return tell(event.moments, event.then);
			return event.type === 'keyboard-checked' ? { name: 'map' } : screen;
		case 'map':
			if (event.type === 'open-lesson' && event.unlocked) {
				return { name: 'intro', lessonId: event.lessonId };
			}
			if (event.type === 'start-help') return { name: 'help-game' };
			if (event.type === 'tell' && event.then.name === 'intro') {
				return tell(event.moments, event.then);
			}
			if (event.type === 'open-story-so-far') return { name: 'story-so-far' };
			if (event.type === 'open-free') return { name: 'free-intro' };
			if (event.type === 'open-note') return { name: 'free-note' };
			if (event.type === 'open-journey') return { name: 'journey' };
			if (event.type === 'open-hideout') return { name: 'hideout' };
			return screen;
		case 'hideout':
			return event.type === 'close-hideout' ? { name: 'map' } : screen;
		case 'settings':
			return event.type === 'close-settings' ? screen.back : screen;
		case 'companion':
			return event.type === 'close-companion' ? screen.back : screen;
		case 'intro':
			if (event.type === 'start') return { name: 'game', lessonId: screen.lessonId };
			if (event.type === 'back-to-map') return { name: 'map' };
			return screen;
		case 'game':
			if (event.type === 'quit') return { name: 'map' };
			if (event.type === 'completed') return { name: 'result', lessonId: screen.lessonId };
			return screen;
		case 'result':
			if (event.type === 'next-lesson') return { name: 'intro', lessonId: event.lessonId };
			if (event.type === 'replay') return { name: 'game', lessonId: screen.lessonId };
			if (event.type === 'back-to-map') return { name: 'map' };
			if (event.type === 'take-break') return { name: 'break' };
			if (event.type === 'open-note') return { name: 'free-note' };
			if (event.type === 'tell') return tell(event.moments, event.then);
			return screen;
		case 'break':
			return event.type === 'back-to-map' ? { name: 'map' } : screen;
		case 'help-game':
			if (event.type === 'quit') return { name: 'map' };
			if (event.type === 'completed') return { name: 'help-done' };
			return screen;
		case 'help-done':
			return event.type === 'back-to-map' ? { name: 'map' } : screen;
		case 'story':
			if (event.type === 'story-next') {
				return screen.index + 1 < screen.moments.length
					? { ...screen, index: screen.index + 1 }
					: screen.then;
			}
			// No button leads there: the Back button of the browser does (`history.ts`).
			if (event.type === 'back-to-map') return { name: 'map' };
			return screen;
		case 'story-so-far':
			return event.type === 'back-to-map' ? { name: 'map' } : screen;
		case 'free-note':
			return event.type === 'back-to-map' ? { name: 'map' } : screen;
		case 'free-intro':
			if (event.type === 'start') return { name: 'free-game' };
			if (event.type === 'back-to-map') return { name: 'map' };
			return screen;
		case 'free-game':
			if (event.type === 'quit') return { name: 'map' };
			if (event.type === 'completed') return { name: 'free-done' };
			return screen;
		case 'free-done':
			return event.type === 'back-to-map' ? { name: 'map' } : screen;
		case 'journey':
			if (event.type === 'open-stop') return { name: 'journey-stop', stop: event.stop };
			if (event.type === 'open-notebook') return { name: 'journey-notebook' };
			return event.type === 'back-to-map' ? { name: 'map' } : screen;
		case 'journey-stop':
			if (event.type === 'start') return { name: 'journey-game', stop: screen.stop };
			if (event.type === 'open-writing') return { name: 'journey-write', stop: screen.stop };
			return event.type === 'back-to-journey' ? { name: 'journey' } : screen;
		case 'journey-game':
			if (event.type !== 'quit' && event.type !== 'completed') return screen;
			return screen.again
				? { name: 'journey-notebook' }
				: { name: 'journey-stop', stop: screen.stop };
		case 'journey-notebook':
			if (event.type === 'copy-again') {
				return { name: 'journey-game', stop: event.stop, again: true };
			}
			if (event.type === 'open-pace') return { name: 'journey-pace' };
			return event.type === 'back-to-journey' ? { name: 'journey' } : screen;
		case 'journey-pace':
			return event.type === 'back-to-notebook' ? { name: 'journey-notebook' } : screen;
		case 'journey-write':
			return event.type === 'back-to-stop' ? { name: 'journey-stop', stop: screen.stop } : screen;
	}
}
