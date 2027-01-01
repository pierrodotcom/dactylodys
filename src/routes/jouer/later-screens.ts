import { lazy, type Lazy } from '$lib/ui/lazy';
import type { Screen } from './flow';

/**
 * The screens the child does not see first: the page opens without them, then fetches them while the
 * child looks at the players or at the map (audit N-05). In the order they are met.
 */
const HelpThanks = lazy(() => import('./HelpThanks.svelte'));

export const LATER_SCREENS = {
	'new-player': lazy(() => import('./NewPlayer.svelte')),
	'keyboard-check': lazy(() => import('./KeyboardCheck.svelte')),
	story: lazy(() => import('./StoryScreen.svelte')),
	settings: lazy(() => import('./SettingsPanel.svelte')),
	result: lazy(() => import('./LessonResult.svelte')),
	companion: lazy(() => import('./CompanionPanel.svelte')),
	hideout: lazy(() => import('./HideoutPanel.svelte')),
	'story-so-far': lazy(() => import('./StorySoFar.svelte')),
	break: lazy(() => import('./BreakScreen.svelte')),
	'free-intro': lazy(() => import('./FreeIntro.svelte')),
	'free-note': lazy(() => import('./FreeNote.svelte')),
	journey: lazy(() => import('./Journey.svelte')),
	'journey-stop': lazy(() => import('./JourneyStop.svelte')),
	'journey-write': lazy(() => import('./JourneyWrite.svelte')),
	'journey-notebook': lazy(() => import('./JourneyNotebook.svelte')),
	'journey-pace': lazy(() => import('./JourneyPace.svelte')),
	'help-done': HelpThanks,
	'free-done': HelpThanks
} as const satisfies Partial<Record<Screen['name'], Lazy<unknown>>>;

/** What the screen shows is fetched apart; `undefined` for a screen the page opens with. */
export function laterScreen(screen: Screen): Lazy<unknown> | undefined {
	return (LATER_SCREENS as Partial<Record<Screen['name'], Lazy<unknown>>>)[screen.name];
}
