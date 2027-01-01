import { m } from '$lib/paraglide/messages.js';
import type { Screen } from './flow';

/** What the titles of some screens take from the content. */
export interface ScreenNames {
	readonly lesson: (lessonId: string) => string | undefined;
	readonly world: (worldId: string) => string | undefined;
	/** The game on screen. */
	readonly game: string | undefined;
}

/** The name of the screen, as its heading says it; `null` for a screen without one. */
function nameOf(screen: Screen, names: ScreenNames): string | null {
	switch (screen.name) {
		case 'loading':
			return null;
		case 'players':
			return m.play_players_title();
		case 'new-player':
			return m.play_new_title();
		case 'keyboard-check':
			return m.play_check_title();
		case 'map':
			return m.play_map_title();
		case 'settings':
			return m.settings_title();
		case 'companion':
			return m.play_companion_title();
		case 'hideout':
			return m.play_hideout_title();
		case 'intro':
			return names.lesson(screen.lessonId) ?? null;
		case 'game':
		case 'help-game':
		case 'free-game':
		case 'journey-game':
			return names.game ?? null;
		case 'result':
			return m.play_result_page_title();
		case 'break':
			return m.play_break_title();
		case 'help-done':
			return m.play_help_thanks();
		case 'story':
			return names.world(screen.moments[screen.index]?.worldId ?? '') ?? null;
		case 'story-so-far':
			return m.play_story_so_far_title();
		case 'free-intro':
			return m.play_free_title();
		case 'free-note':
			return m.play_note_title();
		case 'free-done':
			return m.play_free_done();
		case 'journey':
			return m.play_journey_title();
		case 'journey-notebook':
			return m.play_notebook_title();
		case 'journey-pace':
			return m.play_pace_title();
		case 'journey-stop':
		case 'journey-write':
			return screen.stop.title;
	}
}

/**
 * The title of the page: the screen first, then the app. A screen reader says it when the child
 * comes back to the page, and it names the page among the tabs.
 */
export function screenTitle(screen: Screen, names: ScreenNames): string {
	const appName = m.app_name();
	const name = nameOf(screen, names);
	return name === null
		? m.play_page_title({ appName })
		: m.play_screen_page_title({ screen: name, appName });
}
