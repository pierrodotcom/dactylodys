import type { AmbienceId } from '../audio/ambience';
import type { GhostRun } from '../engine/ghost/types';
import type { KeyboardSample } from '../engine/minute-copy';
import type { ErrorPolicy } from '../engine/types';
import type {
	AgeBand,
	ErrorPolicyPreference,
	HandGuidePreference,
	ProgressState,
	StarCount
} from '../engine/progression/types';
import type { JourneyState } from '../engine/journey/types';
import type { CompanionChoice, HelpQuestRecord } from '../engine/rewards/types';
import type { FingeringProfileId, LayoutId } from '../keyboard/layout-ids';

export type ThemePreference = 'system' | 'light' | 'dark';
export type MotionPreference = 'system' | 'reduced' | 'full';
export type TextScale = 'md' | 'lg' | 'xl';
export type TextSpacing = 'normal' | 'wide' | 'wider';
/** A soft background sound during the games (version 11), or none. */
export type AmbiencePreference = 'none' | AmbienceId;
/** How long a session lasts before a break is proposed (version 16). */
export type SessionLength = 'short' | 'normal' | 'long';
/**
 * The colours of the keyboard drawn in the games (version 17, choice 14 of ADR-075): `all`, every
 * key in the colour of its finger; `finger`, only the keys of the finger that types (and of the one
 * on a modifier), the others plain.
 */
export type KeyboardColors = 'all' | 'finger';
/**
 * How the hand drawn on the keyboard rests (version 20): `filled`, filled and pale, as it was
 * first drawn; `outline`, only its contour, so that the letters under it stay as legible as the
 * others (E-11). The finger that shows a key is filled either way.
 */
export type HandDrawing = 'filled' | 'outline';

export interface Settings {
	readonly layoutId: LayoutId;
	/**
	 * Which finger types each key. Chosen by the adult only, with the occupational therapist (version
	 * 19, ADR-075, choice 6): ten fingers by default, or a reduced fingering. Progress does not depend
	 * on it: changing it keeps everything.
	 */
	readonly fingeringProfileId: FingeringProfileId;
	readonly soundEnabled: boolean;
	/** Spoken instructions, apart from the sounds of the game. */
	readonly voiceEnabled: boolean;
	readonly theme: ThemePreference;
	readonly motion: MotionPreference;
	readonly textScale: TextScale;
	/** Letter and word spacing of the text to type. */
	readonly textSpacing: TextSpacing;
	/** Show the on-screen keyboard and the expected finger. */
	readonly showKeyboard: boolean;
	/** The hand drawn on the keyboard: as the lessons go, always, never. */
	readonly handGuide: HandGuidePreference;
	/** Chosen by the child (version 20): the hand drawn filled, the default, or as a contour. */
	readonly handDrawing: HandDrawing;
	/** Chosen by the child (version 17): which keys of the keyboard drawn keep their colour. */
	readonly keyboardColors: KeyboardColors;
	/**
	 * Chosen by the adult only (version 9, three choices since version 16): `world`, each world
	 * says whether a mistake is erased (`errorPolicyFor`); `backspace`, a wrong key is always written
	 * and the child erases it with Backspace before going on; `retry`, the game always waits for the
	 * right key.
	 */
	readonly errorPolicy: ErrorPolicyPreference;
	/**
	 * Chosen by the adult only (version 16): how long the child plays before the game proposes to
	 * stop for today, among the lengths of the rules of play. `normal` by default.
	 */
	readonly sessionLength: SessionLength;
	/**
	 * Chosen by the adult only (version 10): the keys the child knows well lose their letter on
	 * the keyboard drawn in the games, so that the eyes stay on the text. On by default.
	 */
	readonly keyboardFade: boolean;
	/**
	 * Chosen by the child (version 22): a few short words the child knows hide while they are typed.
	 * On by default.
	 */
	readonly hiddenWords: boolean;
	/**
	 * Light effects (version 11): sparkles, halos, confetti and surprise scenes. Apart from the
	 * motion, which `motion` governs; what tells the child something is never cut. On by default.
	 */
	readonly effects: boolean;
	/** A soft background sound during the games and between them (version 11); none by default. */
	readonly ambience: AmbiencePreference;
	/**
	 * Age group of the child (version 12), never an age nor a birth date: it only changes which
	 * words, phrases and texts are offered. `8-9` by default and for older profiles.
	 */
	readonly ageBand: AgeBand;
}

export type {
	AgeBand,
	CompanionChoice,
	ErrorPolicy,
	ErrorPolicyPreference,
	HandGuidePreference,
	HelpQuestRecord,
	KeyboardSample
};

/**
 * One finished play of a lesson, passed or not (version 7): what the adult space follows from one
 * play to the next. Not the detail of each key, which `progress.chars` keeps.
 */
export interface SessionRecord {
	readonly lessonId: string;
	readonly gameId: string;
	/** When the play was finished, in milliseconds since the epoch. */
	readonly finishedAt: number;
	/**
	 * Minutes to add to `finishedAt` to get the local time of the device then (positive east of
	 * UTC): the local day of the play stays the same whatever the time zone it is read in.
	 */
	readonly utcOffsetMinutes: number;
	/** Time spent typing, in whole milliseconds. */
	readonly durationMs: number;
	readonly totalKeystrokes: number;
	readonly correctKeystrokes: number;
	readonly errorCount: number;
	/** 0 to 100. */
	readonly accuracy: number;
	readonly correctCharsPerMinute: number;
	readonly stars: StarCount;
	/** The play opened the next lesson. */
	readonly passed: boolean;
	/**
	 * 2 (version 14) when the time and the speed count each group from the moment it could be
	 * typed, pauses left out (`SessionMetrics.speedRule`). Absent for a play measured before, from
	 * the first to the last keystroke of each group: its speed is higher and does not compare.
	 */
	readonly speedRule?: 2;
}

/** A handwriting speed measured by the adult (one minute of copying). */
export interface HandwritingSample {
	readonly measuredAt: number;
	readonly wordsPerMinute: number;
}

/**
 * The keystrokes of one character on one day (version 18), for the adult: a key typed right on
 * three days is not one typed right three times in one evening. Integers, `attempts >= 1`,
 * `0 <= errors <= attempts`.
 */
export interface CharDay {
	/**
	 * The local day (`YYYY-MM-DD`) the keystrokes were stored on; `null` for those of the recent
	 * plays a profile of version 17 or older had kept, whose days are unknown: together, they count
	 * as one day.
	 */
	readonly day: string | null;
	readonly attempts: number;
	readonly errors: number;
}

/** One child on this device. Plain JSON, never leaves the device. */
export interface Profile {
	readonly schemaVersion: 26;
	readonly id: string;
	/** Nickname chosen by the child; shown only on this device. */
	readonly name: string;
	readonly createdAt: number;
	/** `true` once the keyboard check of the first launch has been done. */
	readonly calibrated: boolean;
	readonly settings: Settings;
	readonly progress: ProgressState;
	/** Only the choices of the child; what is worn is filtered by what is owned (`resolveCompanion`). */
	readonly companion: CompanionChoice;
	/**
	 * Rewards unlocked at least once, in the order they were earned (ADR-027): never removed, so a
	 * key that becomes hard again takes nothing back. Owned = this list ∪ what the progress unlocks.
	 */
	readonly earnedRewardIds: readonly string[];
	/** The last help quest finished, `null` before the first one. */
	readonly helpQuest: HelpQuestRecord | null;
	/**
	 * Mini-game played last in each world (key: the world identifier) and, for a lesson already
	 * started, the one it was played with (key: the lesson identifier).
	 */
	readonly lastGameByWorld: Readonly<Record<string, string>>;
	/** Pace of the last passed play of each lesson, by lesson identifier. */
	readonly ghosts: Readonly<Record<string, GhostRun>>;
	/**
	 * Plays finished with each mini-game, by game identifier (version 6): a game whose picture
	 * changes from one play to the next reads its count (ADR-049).
	 */
	readonly gamePlays: Readonly<Record<string, number>>;
	/**
	 * The finished plays of lessons, in the order they were played (version 7): only the most
	 * recent ones are kept (`JOURNAL_RULES.maxSessions`).
	 */
	readonly sessions: readonly SessionRecord[];
	/**
	 * Local days (`YYYY-MM-DD`) on which at least one play was finished, sorted, each once. Never
	 * shortened, so that the count of days played never goes down when old sessions are dropped.
	 */
	readonly practiceDays: readonly string[];
	/** Handwriting speeds entered by the adult, in the order they were entered. */
	readonly handwritingSamples: readonly HandwritingSample[];
	/**
	 * Minutes of copying at the keyboard started by the adult (version 26), in the order they were
	 * done: the same task as the one by hand, so the speed that compares with it once there is one.
	 */
	readonly keyboardSamples: readonly KeyboardSample[];
	/** Words given by the adult, to type in free practice. */
	readonly adultWords: readonly string[];
	/** Worlds the adult opened ahead of the progress, each once. */
	readonly openedWorldIds: readonly string[];
	/**
	 * Lessons that stay open whatever the order of the lessons (version 15, ADR-075): those that
	 * were open and not passed yet when the order changed, each once. Nothing the child could play
	 * is ever closed again. Since version 21, also the lesson after one set aside.
	 */
	readonly keptOpenLessonIds: readonly string[];
	/**
	 * Lessons set aside after several aided plays (version 21, audit D-08), each once: the lesson
	 * after them was opened (`keptOpenLessonIds`), without a star. One passed since stays here.
	 */
	readonly setAsideLessonIds: readonly string[];
	/**
	 * What the child put in its hideout (version 25: rooms, free positions). Read through the
	 * catalogue: what is unknown, not owned or not allowed there is left out, never deleted.
	 */
	readonly hideout: HideoutState;
	/**
	 * The most recent days on which each character was typed, oldest first, each day once (version
	 * 18), keyed like `progress.chars`. Read by the adult space only, to tell an acquired key from
	 * one typed right (P-17); nothing the child sees reads it. The store keeps it: each keystroke a
	 * change adds to the results of a character counts on the day it is stored (`withNewCharDays`).
	 */
	readonly charDays: Readonly<Record<string, readonly CharDay[]>>;
	/**
	 * « Le grand voyage » (version 23): the stops visited, what was met there and the pace of the texts
	 * copied. Never what the child wrote, nor anything that tells how long ago it came.
	 */
	readonly journey: JourneyState;
}

/** The moods of the hideout; none chosen: it follows the theme of the screen. */
export type HideoutAmbience = 'day' | 'evening' | 'party';

/** How large an object is drawn, from the smallest to the largest. */
export type PlacedSize = 'small' | 'normal' | 'large' | 'huge';

/** On one of the marked places of a room, or anywhere, in units of the drawing of the room. */
export type PlacedAt = { readonly spotId: string } | { readonly x: number; readonly y: number };

/** An object set down in a room of the hideout. */
export interface PlacedObject {
	readonly objectId: string;
	readonly roomId: string;
	readonly at: PlacedAt;
	/** Turned to look the other way. */
	readonly flipped: boolean;
	readonly size: PlacedSize;
}

export interface HideoutState {
	readonly ambience: HideoutAmbience | null;
	/** From the back to the front: the last one set down is drawn over the others. */
	readonly objects: readonly PlacedObject[];
}

/**
 * A stored record the app cannot open. `newer-version`: written by a more recent version of the
 * app; `invalid`: damaged, or of no known format. `id` and `name` are read as well as possible
 * and are not validated.
 */
export interface UnreadableProfile {
	readonly id: string | null;
	readonly name: string | null;
	readonly reason: 'newer-version' | 'invalid';
}

/** Persistence boundary: local today, optionally synchronised later (ADR-001). */
export interface ProfileStore {
	/** The profiles the app can open, brought to the current version in memory only. */
	list(): Promise<readonly Profile[]>;
	get(id: string): Promise<Profile | null>;
	/**
	 * Stores a whole profile: a new one, or one read from a file. A profile already on the device is
	 * changed with `update`, never saved again from a copy kept in memory. Rejects rather than
	 * replace a record the app cannot open.
	 */
	save(profile: Profile): Promise<void>;
	/**
	 * Reads the profile and stores what `change` makes of it, in one step: whatever this page or
	 * another one stored in between is kept. The keystrokes the change adds to the results of the
	 * keys count on the day it is stored (`Profile.charDays`, version 18): the store dates them.
	 * Resolves with the profile as it is now stored, `null` when there is none under this id
	 * (nothing is created: a deleted profile does not come back).
	 * Rejects, nothing stored, when `change` throws, gives an invalid profile or another id, or when
	 * the record cannot be opened.
	 */
	update(id: string, change: (current: Profile) => Profile): Promise<Profile | null>;
	/** Stores all these profiles or none of them: the first refusal leaves the device as it was. */
	saveAll(profiles: readonly Profile[]): Promise<void>;
	/** Rejects rather than delete a record the app cannot open. */
	remove(id: string): Promise<void>;
	/** The records left out of `list`; the store never deletes nor replaces them on its own. */
	listUnreadable(): Promise<readonly UnreadableProfile[]>;
	/**
	 * Deletes, at the explicit request of the person, a record the app cannot open. Rejects with a
	 * `RangeError` for a profile it can open (that one goes through `remove`); nothing to do for an
	 * unknown id.
	 */
	removeUnreadable(id: string): Promise<void>;
}
