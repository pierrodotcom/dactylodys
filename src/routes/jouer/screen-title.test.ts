import { describe, expect, it } from 'vitest';
import { m } from '$lib/paraglide/messages.js';
import type { Screen } from './flow';
import { screenTitle, type ScreenNames } from './screen-title';

const NAMES: ScreenNames = {
	lesson: (id) => (id === 'l1' ? 'Les mots du raptor' : undefined),
	world: (id) => (id === 'w1' ? 'Le monde des dinosaures' : undefined),
	game: 'Le dessin magique'
};

const titleOf = (screen: Screen) => screenTitle(screen, NAMES);

describe('screenTitle', () => {
	it('names the screen first, then the app', () => {
		expect(titleOf({ name: 'map' })).toBe(
			m.play_screen_page_title({ screen: m.play_map_title(), appName: m.app_name() })
		);
		expect(titleOf({ name: 'map' }).startsWith(m.play_map_title())).toBe(true);
	});

	it('gives each screen a title of its own', () => {
		const moment = { worldId: 'w1' } as Extract<Screen, { name: 'story' }>['moments'][number];
		const screens: Screen[] = [
			{ name: 'loading' },
			{ name: 'players' },
			{ name: 'new-player' },
			{ name: 'keyboard-check' },
			{ name: 'map' },
			{ name: 'settings', back: { name: 'map' } },
			{ name: 'companion', back: { name: 'map' } },
			{ name: 'hideout' },
			{ name: 'intro', lessonId: 'l1' },
			{ name: 'game', lessonId: 'l1' },
			{ name: 'result', lessonId: 'l1' },
			{ name: 'break' },
			{ name: 'help-done' },
			{ name: 'story', moments: [moment], index: 0, then: { name: 'map' } },
			{ name: 'story-so-far' },
			{ name: 'free-intro' },
			{ name: 'free-note' },
			{ name: 'free-done' },
			{ name: 'journey' },
			{ name: 'journey-notebook' },
			{ name: 'journey-pace' },
			{ name: 'journey-stop', stop: { id: 'fr.stop.one', title: 'Une escale', themeId: 'espace' } }
		];
		expect(new Set(screens.map(titleOf)).size).toBe(screens.length);
	});

	it('names the lesson, the world and the game on screen', () => {
		expect(titleOf({ name: 'intro', lessonId: 'l1' })).toContain('Les mots du raptor');
		expect(titleOf({ name: 'free-game' })).toContain('Le dessin magique');
	});

	it('falls back to the title of the page for a lesson it does not know', () => {
		expect(titleOf({ name: 'intro', lessonId: 'gone' })).toBe(
			m.play_page_title({ appName: m.app_name() })
		);
	});
});
