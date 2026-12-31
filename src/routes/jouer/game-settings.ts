import { findLesson, learnedChars } from '$lib/engine/progression/definition';
import { hesitationDelayMs } from '$lib/engine/progression/hesitation';
import { fadedKeys } from '$lib/engine/progression/keyboard-fade';
import type { ProgressionDefinition, ProgressState } from '$lib/engine/progression/types';
import type { RewardRhythm } from '$lib/engine/rewards/rhythm';
import type { ErrorPolicy } from '$lib/engine/types';
import type { GameGuide, GameSettings, LookReminderRule } from '$lib/games/types';
import type { CharIndex, KeyCode } from '$lib/keyboard/types';
import type { PlayRules } from './play-rules';
import type { Settings } from '$lib/state/types';

/** Whether movement is reduced: by the setting, or by the operating system when it is followed. */
export function isMotionReduced(settings: Settings, systemPrefersReduced: boolean): boolean {
	return settings.motion === 'reduced' || (settings.motion === 'system' && systemPrefersReduced);
}

/**
 * The keys whose letter fades in a game of this lesson (ADR-057): those whose characters learned
 * so far are all acquired, unless the adult turned it off or the progression fades nothing.
 */
export function fadedKeysFor(
	settings: Settings,
	progression: ProgressionDefinition,
	progress: ProgressState,
	lessonId: string,
	charIndex: CharIndex
): KeyCode[] {
	const rules = progression.rules.keyboardFade;
	if (!settings.keyboardFade || rules === undefined) return [];
	if (findLesson(progression, lessonId) === undefined) return [];
	return fadedKeys(progress, learnedChars(progression, lessonId), charIndex, rules);
}

/**
 * How long a game of this child waits, without a key, before it helps (audit P-07): the hand shows
 * the key, a key that faded lights again. It follows the time this child takes lately; before the
 * keys of the layout are loaded, the shortest wait of the progression.
 */
export function hesitationFor(
	progression: ProgressionDefinition,
	progress: ProgressState,
	charIndex: CharIndex | undefined
): number {
	const rules = progression.rules.handGuide;
	if (charIndex === undefined) return rules?.hesitationMs ?? 0;
	return hesitationDelayMs(rules, progress, charIndex);
}

/** The rhythm of the rewards in the world of this lesson; none in the first worlds (audit D-11). */
export function rewardRhythmFor(
	rules: Pick<PlayRules, 'rewardRhythm'>,
	progression: ProgressionDefinition,
	lessonId: string
): RewardRhythm | undefined {
	const { fromWorld, scenes } = rules.rewardRhythm;
	const world = progression.worlds.findIndex(({ lessons }) =>
		lessons.some((lesson) => lesson.id === lessonId)
	);
	return world + 1 >= fromWorld ? { scenes } : undefined;
}

/**
 * `motion: 'system'` follows the operating system preference, `systemPrefersReduced`.
 * `errorPolicy` is what `errorPolicyFor` gives for the lesson played; without it, what the adult
 * chose for every world, else the game waits for the right key.
 */
export function toGameSettings(
	settings: Settings,
	systemPrefersReduced: boolean,
	guide: GameGuide,
	lookReminder: LookReminderRule | undefined = undefined,
	scenes: readonly string[] = [],
	fadedKeys: readonly KeyCode[] = [],
	errorPolicy: ErrorPolicy = settings.errorPolicy === 'backspace' ? 'backspace' : 'retry'
): GameSettings {
	return {
		reducedMotion: isMotionReduced(settings, systemPrefersReduced),
		showKeyboard: settings.showKeyboard,
		errorPolicy,
		guide,
		...(lookReminder === undefined ? {} : { lookReminder }),
		// A surprise scene is a light effect (ADR-057): without effects, the plain entrance shows.
		scenes: settings.effects ? scenes : [],
		fadedKeys,
		hiddenWords: settings.hiddenWords,
		ageBand: settings.ageBand,
		keyboardColors: settings.keyboardColors,
		handDrawing: settings.handDrawing
	};
}
