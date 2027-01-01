import type { ProgressionDefinition } from '$lib/engine/progression/types';
import type { Screen } from './flow';
import { worldOfLesson } from './map';

/**
 * The theme of the world the child is in, on the screens that belong to one: before a lesson, during
 * its game, its result, a moment of its story, and a help quest, played with the keys of a lesson.
 * A stop of the journey has its own ground. The other screens (the map, the settings, the companion…) keep the ground of the page (V-03).
 */
export function worldThemeOf(
	screen: Screen,
	progression: ProgressionDefinition,
	helpLessonId?: string
): string | undefined {
	const ofLesson = (lessonId: string) => worldOfLesson(progression, lessonId)?.themeId;
	switch (screen.name) {
		case 'intro':
		case 'game':
		case 'result':
			return ofLesson(screen.lessonId);
		case 'help-game':
		case 'help-done':
			return helpLessonId === undefined ? undefined : ofLesson(helpLessonId);
		case 'story': {
			const moment = screen.moments[screen.index];
			return progression.worlds.find((world) => world.id === moment?.worldId)?.themeId;
		}
		case 'journey-stop':
		case 'journey-game':
		case 'journey-write':
			return screen.stop.themeId;
		default:
			return undefined;
	}
}
