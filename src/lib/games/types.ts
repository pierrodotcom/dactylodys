import type { SoundPlayer } from '../audio';
import type { VoicePlayer } from '../audio/voice-types';
import type { RaceWinner } from '../engine/ghost/race';
import type { GhostRun, PacePoint } from '../engine/ghost/types';
import type { AgeBand, Exercise, GuideMode } from '../engine/progression/types';
import type { RewardRhythm } from '../engine/rewards/rhythm';
import type { ErrorPolicy, SessionMetrics } from '../engine/types';
import type {
	CharIndex,
	FingeringProfile,
	KeyboardGeometryDefinition,
	KeyCode,
	LayoutDefinition
} from '../keyboard/types';
import type { HandDrawing, KeyboardColors } from '../state/types';

/** What the hand drawn on the keyboard shows during the exercise, decided by the lesson. */
export interface GameGuide {
	readonly mode: GuideMode;
	/** The characters the lesson brings, shown in the `new-keys` mode. */
	readonly freshChars: readonly string[];
	/**
	 * Milliseconds without a key after which the expected key shows again: the hand in the new-keys
	 * mode, the light and the finger hint of a faded key. The delay of this child (`hesitationFor`:
	 * at least `hesitationMs` of the rules, more for a child who is slow on every key); 0: never.
	 */
	readonly hesitationMs: number;
}

/**
 * When the child is reminded to look at the screen, between two groups (audit P-20): once
 * `firstAfterChars` characters are typed, then every `everyChars` more (integers of at least 1).
 */
export interface LookReminderRule {
	readonly firstAfterChars: number;
	readonly everyChars: number;
}

/** The sounds are switched on and off by the `SoundPlayer` given to the game (`GameProps.sounds`), not here. */
export interface GameSettings {
	readonly reducedMotion: boolean;
	readonly showKeyboard: boolean;
	readonly errorPolicy: ErrorPolicy;
	readonly guide: GameGuide;
	/** When the child is reminded to look at the screen; absent: never. */
	readonly lookReminder?: LookReminderRule;
	/** Which groups end with a whole scene, the others with a short reward; absent: every group. */
	readonly rewardRhythm?: RewardRhythm;
	/** Milliseconds without a key after which the game pauses by itself; absent: never. */
	readonly idlePauseMs?: number;
	/** `false`: the words of the exercise no longer hide (`Exercise.prompts`), even in the middle of a game. */
	readonly hiddenWords?: boolean;
	/** The surprise scenes of this game the child has unlocked, in order (ADR-032). */
	readonly scenes: readonly string[];
	/**
	 * The keys the child knows well, decided by the route (ADR-057): their letter fades on the
	 * keyboard drawn, and comes back for the rest of the game after a mistake on them. Absent: none.
	 */
	readonly fadedKeys?: readonly KeyCode[];
	/**
	 * Age group of the child (ADR-057, proposal 15): a few bubbles have a variant for the older
	 * children (`withOlderVariant`). Absent: the usual bubbles.
	 */
	readonly ageBand?: AgeBand;
	/**
	 * The colours of the keyboard drawn (ADR-075, choice 14): `finger`, only the keys of the finger
	 * that types keep their colour. Absent: every key.
	 */
	readonly keyboardColors?: KeyboardColors;
	/** How the hand drawn rests (version 20): filled, or as a contour. Absent: filled. */
	readonly handDrawing?: HandDrawing;
}

export interface GameOutcome {
	/** Metrics combined over all the groups of the exercise. */
	readonly metrics: SessionMetrics;
	/** How far the exercise was at the end of each group, filled in by the shell shared by the games. */
	readonly pace: readonly PacePoint[];
	/** Who was done first, when the child raced the ghost to the end; absent otherwise. */
	readonly race?: RaceWinner;
}

/**
 * Props of every mini-game component. A mini-game holds no pedagogy: it types the
 * exercise it is given and reports what happened.
 */
export interface GameProps {
	readonly exercise: Exercise;
	readonly layout: LayoutDefinition;
	readonly charIndex: CharIndex;
	readonly geometry: KeyboardGeometryDefinition;
	readonly fingering: FingeringProfile;
	readonly settings: GameSettings;
	/** Shared by the whole play route and already bound to the sound setting of the profile. */
	readonly sounds: SoundPlayer;
	/**
	 * An earlier play of the same lesson to race against, already slowed down by the route; the
	 * shell shared by the games shows the race above the game.
	 */
	readonly ghost?: GhostRun;
	/** Which greeting the ghost makes when the child arrives; they follow one another. */
	readonly ghostGreeting?: number;
	/** Plays of this game the child has finished: a game may change its picture from one to the next. */
	readonly playCount?: number;
	/**
	 * Told once, as soon as the last group is typed, before its reward: the route keeps the play
	 * then, whatever becomes of the page. Called by the shell shared by the games.
	 */
	readonly onTyped?: (outcome: GameOutcome) => void;
	/** The last reward, and the final picture of the games that have one, are over. */
	readonly onComplete: (outcome: GameOutcome) => void;
	readonly onQuit: () => void;
	/** Says the reminders of the game aloud; absent: they are only shown. */
	readonly voice?: VoicePlayer;
	/** Leaves the game for the settings, from the pause; absent where there are none. */
	readonly onSettings?: () => void;
	/**
	 * The game is hidden behind the settings, paused, and comes back as it was: it ignores the keys
	 * and clicks of the page meanwhile.
	 */
	readonly suspended?: boolean;
	/**
	 * Told each time the child pauses the game or takes it up again (ADR-057): the route stops
	 * the background sound during the pause. Called by the shell shared by the games.
	 */
	readonly onPauseChange?: (paused: boolean) => void;
}

/** A mini-game as the play flow sees it. Its title and description live in the messages, keyed by `id`. */
export interface GameDefinition {
	readonly id: string;
	/** Its groups may be questions the child answers as they like (`GroupPrompt` of kind `choice`). */
	readonly asksQuestions?: true;
	readonly load: () => Promise<{ default: import('svelte').Component<GameProps> }>;
}
