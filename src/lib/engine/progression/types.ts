import type { LayoutPlatform } from '../../keyboard/types';
import type { ErrorPolicy, SessionMetrics, SessionStart } from '../types';

/** Returns a number in [0, 1). Injected so that exercise generation is reproducible. */
export type Rng = () => number;

export type StarCount = 0 | 1 | 2 | 3;

/** Pedagogical thresholds: data, never constants in the code. */
export interface ProgressionRules {
	/** Minimum accuracy (0 to 100) that unlocks the next lesson. */
	readonly unlockAccuracy: number;
	/** Minimum accuracy for one, two and three stars, in ascending order. */
	readonly starThresholds: readonly [number, number, number];
	/** Share (0 to 1) of the characters of a generated group taken from the lesson's new characters. */
	readonly newCharWeight: number;
	/** How much more often a character the child gets wrong is practised; 0 disables it. */
	readonly weakCharBoost: number;
	/** How much more often a word of the current world's theme is picked; 0 disables it. */
	readonly themeBoost: number;
	/**
	 * Times each new character of a lesson is asked at least in one exercise, by the warm-up that
	 * opens it (words that hold it, else suites); 0 disables it. A warm-up written by hand follows
	 * `writtenWarmUpMinCount` when the rules have one.
	 */
	readonly newCharMinCount: number;
	/**
	 * Keystrokes of a character that its recent results cover, at least 1: plays older than those
	 * that reach this number no longer count.
	 */
	readonly recentCharWindow: number;
	/**
	 * Characters by which an exercise may run past its lesson's `targetLength` : a word or phrase
	 * that would go beyond it is replaced by a suite. Absent: no limit.
	 */
	readonly lengthSlack?: number;
	/** When the hand drawn on the keyboard shows the fingers; absent: never on its own. */
	readonly handGuide?: HandGuideRules;
	/**
	 * Points of accuracy below the next star within which the result says the child is nearly there
	 * and draws that star half full; absent: never.
	 */
	readonly starAlmostMargin?: number;
	/**
	 * Plays of a lesson between two exercises that end with one of its story phrases
	 * (`PhraseEntry.lessonId`), at least 1: the exercise has one when the plays already made are a
	 * multiple of it, so the first exercise always does. Absent: story phrases are never asked.
	 */
	readonly storyPhraseEvery?: number;
	/**
	 * When a key of the keyboard drawn in the games loses its letter: once every character the
	 * progression has brought on it so far is acquired (`charMastery`). Absent: no key fades.
	 */
	readonly keyboardFade?: MasteryRules;
	/**
	 * Most graphemes in one group of a text (`TextEntry`), its line breaks counted: the lines of a
	 * text are put together in a group as long as they fit, a longer line is a group on its own.
	 * Absent: one line per group.
	 */
	readonly textGroupLength?: number;
	/**
	 * When the warm-up of a new character is made of words that hold it instead of suites. Absent:
	 * always suites.
	 */
	readonly wordWarmUp?: WordWarmUpRules;
	/**
	 * Times a warm-up written by hand (`LessonDefinition.warmUp`) asks each new character at least,
	 * 1 or more: a mark shown in its place (`oui, non.`) takes more room than in a suite, so fewer
	 * of them keep the exercise short. Absent: `newCharMinCount`.
	 */
	readonly writtenWarmUpMinCount?: number;
	/**
	 * Characters by which the warm-up drawn from a reserve (`LessonDefinition.warmUpReserve`) may
	 * be longer or shorter than the warm-up as written: an exercise keeps its length whatever the
	 * draw (checked). Absent: no limit.
	 */
	readonly warmUpReserveSlack?: number;
	/**
	 * How a suite is built when one is needed: regular shapes that can be said aloud, instead of
	 * characters drawn at random. Absent: drawn at random.
	 */
	readonly drillPatterns?: DrillPatternRules;
	/**
	 * Words a lesson can use (its own and those of the bank) from which its mixed groups are never
	 * suites, whatever `mix.drills`: a suite only stays where no word can do. Absent: `mix` decides.
	 */
	readonly suiteFreeMinWords?: number;
	/**
	 * Capitals an exercise of a lesson that unlocks them holds at least: words are then drawn with
	 * a capital first letter. Absent or 0: no minimum.
	 */
	readonly uppercaseMinCount?: number;
	/**
	 * Review of the characters the child gets wrong lately, by words that hold them. Absent: only
	 * `weakCharBoost` brings them back.
	 */
	readonly weakChars?: WeakCharRules;
	/** Phrases of the first worlds drawn less often further on. Absent: as often as the others. */
	readonly earlyPhrases?: EarlyPhraseRules;
	/** Keys hardly typed since they were learned, brought back once a day. Absent: none. */
	readonly rareChars?: RareCharRules;
	/** Words typed from memory (`Exercise.prompts`). Absent: every word is copied. */
	readonly hiddenWords?: HiddenWordRules;
	/** Questions the child answers as they like (`Exercise.prompts`). Absent: none. */
	readonly answerChoices?: AnswerChoiceRules;
	/** Where « Le petit mot libre » can be opened from. Absent: nowhere. */
	readonly freeNote?: FreeNoteRules;
	/**
	 * Mark that ends a sentence: once it and the capitals are learned, a phrase of the bank written
	 * without them gets its capital first letter (when the capital is learned) and this mark at its
	 * end. Absent: phrases are typed as written.
	 */
	readonly phraseEnd?: string;
	/**
	 * Whole phrases (a capital first, a mark that ends a sentence last) an exercise holds at least,
	 * from the lesson where they can be written (`phraseEnd` and the capitals learned), when the mix
	 * of the lesson has phrases: one is added at the end of an exercise that lacks it. An exercise
	 * that ends with a text is left as it is. Absent or 0: none is added.
	 */
	readonly wholePhraseMinCount?: number;
	/**
	 * Minutes of typing an exercise aims at, for a child whose pace is known (`ExerciseContext.paces`):
	 * the exercise grows by whole groups of words and phrases, never by suites, up to the median pace
	 * times this. Never under the length of the lesson, and unchanged for a child with fewer plays
	 * than `paceMinPlays`. With it, `maxTargetLength`, `paceRecentPlays`, `paceMinPlays`,
	 * `maxGroupCount` and `extraWordsPerGroup` are required. Absent: every exercise keeps the length
	 * of its lesson.
	 */
	readonly targetMinutes?: number;
	/** Most graphemes an exercise that grows aims at; with `lengthSlack` more, none goes beyond. */
	readonly maxTargetLength?: number;
	/** Latest plays whose median pace is the pace of the child, at least 1. */
	readonly paceRecentPlays?: number;
	/** Plays with a known pace, at least, before an exercise grows: a beginner keeps today's length. */
	readonly paceMinPlays?: number;
	/**
	 * Most groups of an exercise that grows, never under the `groupCount` of a lesson: the games
	 * draw one thing per group, and stay readable up to this number.
	 */
	readonly maxGroupCount?: number;
	/** Words put side by side in a group added to an exercise that grows, at least 1. */
	readonly extraWordsPerGroup?: number;
	/**
	 * How a grand tour is made (`LessonDefinition.tour`). Required by a progression that has one,
	 * with `keyboardFade`, which says how well each key is mastered. Absent: no tour.
	 */
	readonly tour?: TourRules;
}

/**
 * How the exercise of a grand tour is made: words and phrases only, those that hold the keys of
 * its world first, the keys this child masters least more often. Data, never constants.
 */
export interface TourRules {
	/** Keystrokes of the keys of its world an exercise of a tour holds at least (checked). */
	readonly minWorldKeystrokes: number;
	/**
	 * How often a key of the world is asked, by how well this child masters it lately
	 * (`charMastery` with `keyboardFade`; a key never typed is `learning`): in each round of the
	 * tour, a key is asked this many times, at least 1. Equal weights give the same share to
	 * every key of the world, whatever its frequency in the language.
	 */
	readonly keyWeights: Readonly<Record<TourKeyMastery, number>>;
	/**
	 * Share (above 0, up to 1) of the best score an entry must reach to be drawn, as for a warm-up
	 * (`WordWarmUpRules.scoreShare`): under 1, two tours seldom hold the same entries.
	 */
	readonly scoreShare: number;
}

/** How a key of the world stands for the weights of a tour: `charMastery` without `new`. */
export type TourKeyMastery = 'acquired' | 'learning' | 'fragile';

/**
 * The grand tour of a world (ADR-075, choice 3): an optional lesson (`optional`) that ends its
 * world and brings no key, played and rewarded like a detour. Its exercise is made of words and
 * phrases of what the child knows there, those that hold the keys of its world first, and the
 * keys this child masters least more often (`ProgressionRules.tour`). It opens once the last
 * lesson on the way of its world is passed; nothing waits for it.
 */
export interface LessonTour {
	/** The world whose keys the tour goes over: the world it ends (checked by the parser). */
	readonly worldId: string;
}

/** A warm-up made of words: data, never constants in the code. */
export interface WordWarmUpRules {
	/** Words that hold a new character, at least, for its warm-up to be made of them. */
	readonly minWords: number;
	/** Most graphemes of a word taken for a warm-up or for the review of a weak character. */
	readonly maxWordLength: number;
	/**
	 * Share (above 0, up to 1) of the best score a word must reach to be drawn for a warm-up: the
	 * score is what the word brings of the keystrokes still lacking, for its length. Under 1, two
	 * exercises seldom open with the same words. Absent or 1: only the best words.
	 */
	readonly scoreShare?: number;
}

/**
 * How the warm-up written by hand varies from one exercise to the next (same number of groups,
 * same guarantees): data, never constants in the code.
 */
export interface WarmUpReserve {
	/**
	 * For each group of `warmUp`, in the same order, the groups that can take its place: an
	 * exercise draws one group for each place, the written one or one of these. An empty list
	 * leaves a group as written. Absent: every group is typed as written.
	 */
	readonly alternatives?: readonly (readonly string[])[];
	/**
	 * The first place always opens the exercise; the other ones come in a drawn order. Absent or
	 * false: every place comes in a drawn order.
	 */
	readonly keepFirst?: boolean;
}

/**
 * Shapes of a suite. In a shape, `C` and `D` stand for two different consonants, `V` and `W` for
 * two different vowels, a space for itself; the new characters of the lesson take the places of
 * their kind first, known characters the others. A group never mixes more than two new characters
 * with more than two known ones.
 */
export interface DrillPatternRules {
	/** The vowels of the language, accented ones included; every other letter is a consonant. */
	readonly vowels: readonly string[];
	/** A shape with a vowel is preferred as soon as one is known: it can be said aloud. */
	readonly shapes: readonly string[];
}

/** Which characters are reviewed in every exercise, and how much: data, never constants. */
export interface WeakCharRules {
	/** Keystrokes of each weak character an exercise holds at least. */
	readonly minCount: number;
	/** Weak characters reviewed in one exercise at most: those with the highest recent error rate. */
	readonly maxChars: number;
	/** Recent keystrokes of a character, at least, before it can count as weak. */
	readonly minAttempts: number;
	/** Recent error rate (0 to 1) above which a character is weak. */
	readonly minErrorRate: number;
	/**
	 * Share (above 0, up to 1) of the best score a word must reach to be drawn for a review, as for a
	 * warm-up (`WordWarmUpRules.scoreShare`): under 1, the shortest words do not always come back
	 * (audit D-02). Absent or 1: only the best words.
	 */
	readonly scoreShare?: number;
}

/**
 * Keys learned and hardly typed since: the first play of each day brings some of them back (audit
 * D-05). Nothing on the screen says so: no reminder, no lateness.
 */
export interface RareCharRules {
	/** Keystrokes of a key, over all its plays, under which it is rare. */
	readonly maxAttempts: number;
	/** Groups of the exercise that bring rare keys back, at most. */
	readonly maxGroups: number;
}

/**
 * « Le mot qui se cache »: a few short words of a play hide once the child starts typing them.
 * Data, never constants in the code.
 */
export interface HiddenWordRules {
	/** World, counted from 1, from which words hide. */
	readonly fromWorld: number;
	/** Plays of the lesson already finished, at least, before its words hide: never the first one. */
	readonly minPlays: number;
	/** Fewest and most graphemes of a word that hides. */
	readonly minLength: number;
	readonly maxLength: number;
	/** Words that hide in one play, at most. */
	readonly maxPerPlay: number;
	/** Recent keystrokes of each letter of the word, at least: the child knows where they are. */
	readonly minAttempts: number;
	/** Highest recent error rate (0 to 1) of each of them. */
	readonly maxErrorRate: number;
}

/**
 * « Réponds à Floup »: some groups of a play are questions whose answer the child picks by typing
 * its first letter. Data, never constants in the code.
 */
export interface AnswerChoiceRules {
	/**
	 * Questions in one play, at least: one is added where no group can give its place, as long as
	 * the games can draw one more group.
	 */
	readonly minPerPlay: number;
	/** Questions in one play, at most. */
	readonly maxPerPlay: number;
	/** Answers to read for each question, by age group: at least 2. */
	readonly answers: Readonly<Record<AgeBand, number>>;
}

/**
 * « Le petit mot libre »: the child writes what it likes, outside any exercise. Nothing of it is
 * kept nor measured. Data, never constants in the code.
 */
export interface FreeNoteRules {
	/** World, counted from 1, from which the map offers it: once its first lesson is open. */
	readonly fromWorld: number;
	/** Lessons of those worlds whose result offers it too. */
	readonly afterLessons: readonly string[];
}

/** Phrases of the first worlds, plain ones, drawn less often further on (audit D-12). */
export interface EarlyPhraseRules {
	/** First worlds whose phrases, typed with their keys alone, are the early ones. */
	readonly worlds: number;
	/** World, counted from 1, from which they are drawn less often. */
	readonly fromWorld: number;
	/** What their weight is multiplied by then: above 0, never above 1. */
	readonly weight: number;
}

/** Thresholds of `charMastery`: data, never constants in the code. */
export interface MasteryRules {
	/** Recent keystrokes of the character, at least, before it can count as acquired. */
	readonly acquiredMinAttempts: number;
	/** Highest recent error rate (0 to 1) of an acquired character. */
	readonly acquiredMaxErrorRate: number;
	/** Recent keystrokes of the character, at least, before it can count as fragile. */
	readonly fragileMinAttempts: number;
	/** Recent error rate (0 to 1) above which a character is fragile. */
	readonly fragileMinErrorRate: number;
}

/**
 * Lessons are counted from 1 in the order of the progression. Up to `everyKeyUntil` the hand
 * shows every key; then, up to `newKeysUntil`, only the new keys of the lesson and the key after
 * a mistake; after that, nothing.
 */
export interface HandGuideRules {
	readonly everyKeyUntil: number;
	readonly newKeysUntil: number;
	/**
	 * Milliseconds without a key after which a child who hesitates is helped: in the new-keys mode
	 * the hand shows the expected key anyway, and a key that faded lights again, with or without
	 * the hand (audit P-07). The shortest wait when the three rules below follow the time of the
	 * child. Absent or 0: never.
	 */
	readonly hesitationMs?: number;
	/**
	 * The wait follows the child (audit P-07): `hesitationFactor` (at least 1) times the median time
	 * this child takes before a right keystroke on the keys measured lately (ADR-056), never under
	 * `hesitationMs`; a child who types slowly is not helped at every key. A key is measured once it
	 * has `hesitationMinCorrect` recent right keystrokes; below `hesitationMinKeys` measured keys,
	 * `hesitationMs` alone. The three go together, with `hesitationMs`. Absent: `hesitationMs` alone.
	 */
	readonly hesitationFactor?: number;
	readonly hesitationMinKeys?: number;
	readonly hesitationMinCorrect?: number;
}

/**
 * The choice of the adult for the mistakes (ADR-075, choice 5): `world`, each world says whether a
 * mistake is erased with Backspace (`WorldDefinition.errorPolicy`); `backspace`, always erased;
 * `retry`, never: the game waits for the right key.
 */
export type ErrorPolicyPreference = 'world' | ErrorPolicy;

/** The choice of the child or the adult: follow the lessons, always show, never show. */
export type HandGuidePreference = 'auto' | 'always' | 'off';

/** What the hand shows during one exercise. */
export type GuideMode = 'every-key' | 'new-keys' | 'none';

/** Relative weights of the three kinds of groups in an exercise; at least one is positive. */
export interface ExerciseMix {
	readonly drills: number;
	readonly words: number;
	readonly phrases: number;
}

/** `uppercase`: from this lesson on, the capital of every learned unaccented letter is known. */
export type LessonUnlock = 'uppercase';

export interface LessonDefinition {
	/** `<language>.lesson.<slug>`. */
	readonly id: string;
	readonly title: string;
	/** One short sentence said to the child before playing, e.g. where to put the fingers. */
	readonly intro: string;
	/**
	 * The sentence for a platform whose keys are not where `intro` puts them (audit P-09): on a
	 * Mac, « ! » is on the key 8 and « @ » has a key of its own. Read for the platform of the layout
	 * of the child (`lessonIntro`); for a platform it does not name: `intro`. Absent: `intro` for all.
	 */
	readonly introByPlatform?: Readonly<Partial<Record<LayoutPlatform, string>>>;
	/**
	 * The instruction said one short sentence at a time, each while the hand shows its key (audit
	 * P-13), on every platform: a sentence says where the key is or what gesture to make, never which
	 * finger, which the screen names from the fingering. `intro` stays the written instruction, and
	 * is said whole while a sentence has no recording. Absent: `intro` is said whole.
	 */
	readonly steps?: readonly LessonStep[];
	/** Graphemes introduced by this lesson; a space is `" "`. */
	readonly newChars: readonly string[];
	/** Hand-picked words typable with the characters learned so far; may be empty. */
	readonly words: readonly string[];
	readonly mix: ExerciseMix;
	readonly unlocks: readonly LessonUnlock[];
	/** Maximum number of groups in one exercise. */
	readonly groupCount: number;
	/** Approximate number of graphemes in one exercise; generation stops once it is reached. */
	readonly targetLength: number;
	/** Minimum and maximum number of graphemes in a generated group. */
	readonly groupLength: readonly [number, number];
	/**
	 * Warm-up written by hand, typed as it is, in this order, at the start of every exercise
	 * instead of a generated one: for keys whose clearest practice is a series (`1 2 3`) or a mark
	 * in its place (`oui, non.`), and for the capitals a lesson unlocks. It asks each new character
	 * at least `rules.writtenWarmUpMinCount` times, else `rules.newCharMinCount` (checked), and no
	 * warm-up is generated after it. Absent: generated.
	 */
	readonly warmUp?: readonly string[];
	/**
	 * A reserve for the warm-up written by hand: with it, an exercise no longer opens with the
	 * same groups in the same order each time. It still asks each new character as often as a
	 * written warm-up must, whatever the draw (checked). Absent: `warmUp` is typed as written.
	 */
	readonly warmUpReserve?: WarmUpReserve;
	/**
	 * A lesson of repairs (ADR-057, proposal 10): its groups arrive begun, with one or more wrong
	 * characters after the right ones, to erase with Backspace. Absent: every group starts empty.
	 */
	readonly repair?: RepairRules;
	/**
	 * A detour (ADR-075): the lesson is played and rewarded like any other, but nothing waits for
	 * it. The lesson on the way after it opens without it, its world ends without it, and what it
	 * brings is asked later only of a child who passed it. Never the first lesson of a world, and it
	 * unlocks nothing. Absent: the lesson is on the way.
	 */
	readonly optional?: true;
	/**
	 * A grand tour (`LessonTour`): the last lesson of its world, a detour without new keys nor
	 * suites, whose exercise goes over the keys of the world. Absent: an ordinary lesson.
	 */
	readonly tour?: LessonTour;
}

/**
 * One sentence of the instruction of a lesson, said while the hand shows the key of `char`: a
 * character the lesson brings, a capital it unlocks, or `ERASE_CHAR` in a lesson of repairs.
 */
export interface LessonStep {
	readonly char: string;
	readonly text: string;
}

/** How a lesson of repairs plants its mistakes: data, never constants in the code. */
export interface RepairRules {
	/**
	 * Share (0 to 1) of the groups of the text that ends the exercise which arrive with mistakes to
	 * erase (the first one among them when the text opens the exercise); every group before the
	 * text does, and so does every group of an exercise without text.
	 */
	readonly share: number;
	/** Most wrong characters written in one group, at least 1. */
	readonly maxPending: number;
}

/**
 * Characters of the keys next to the key of each character, at the same level, as the layout and
 * the shape of the keyboard place them: the likely slips of a finger.
 */
export type KeyNeighbors = ReadonlyMap<string, readonly string[]>;

export interface WorldDefinition {
	/** `<language>.world.<slug>`. */
	readonly id: string;
	readonly title: string;
	/** Theme of the world: visual identity and preferred vocabulary. */
	readonly themeId: string;
	/** Mini-games offered in this world; the first one is the default. */
	readonly gameIds: readonly string[];
	/**
	 * How a mistake is handled in the lessons of this world when the adult lets the world decide
	 * (`ErrorPolicyPreference`): `backspace` where erasing is part of what is learned. Absent: the
	 * game waits for the right key (`retry`).
	 */
	readonly errorPolicy?: ErrorPolicy;
	readonly lessons: readonly LessonDefinition[];
}

export interface ProgressionDefinition {
	readonly schemaVersion: 1;
	/** `<language>.progression.<slug>`. */
	readonly id: string;
	readonly locale: string;
	/** Layouts this key order was designed for. */
	readonly layoutIds: readonly string[];
	readonly rules: ProgressionRules;
	readonly worlds: readonly WorldDefinition[];
}

export type WordLevel = 1 | 2 | 3;

/**
 * Age group of the child (ADR-057, proposal 15): it only changes which words, phrases and texts are offered,
 * never the keys, the thresholds or the games.
 */
export type AgeBand = '8-9' | '10-12';

/** `agent`: screened automatically and by an AI reviewer; `human`: validated by a person. */
export type ReviewStatus = 'agent' | 'human';

export interface WordEntry {
	/** Lowercase NFC. */
	readonly text: string;
	readonly themes: readonly string[];
	/** 1: very common and short, for the youngest; 3: for the oldest. */
	readonly level: WordLevel;
	readonly review: ReviewStatus;
	/** Age groups the word is offered to; absent: every one. */
	readonly ages?: readonly AgeBand[];
}

export interface BankSource {
	readonly name: string;
	readonly url: string;
	readonly license: string;
}

export interface ThemeDefinition {
	readonly id: string;
	readonly title: string;
}

export interface WordBank {
	readonly schemaVersion: 1;
	/** `<language>.words.<slug>`. */
	readonly id: string;
	readonly locale: string;
	readonly sources: readonly BankSource[];
	readonly themes: readonly ThemeDefinition[];
	readonly words: readonly WordEntry[];
	/**
	 * Words of the language, of the bank or picked by hand for a lesson, that no word drawn beside
	 * them may follow: « les » before « fille » would show a mistake as a model (audit D-07). Side
	 * by side with others, such a word comes last, and only one of them is in a group. Absent: none.
	 */
	readonly lastInGroup?: readonly string[];
}

export interface PhraseEntry {
	/** A short sentence, NFC, with its capital letters and punctuation. */
	readonly text: string;
	readonly themes: readonly string[];
	readonly level: WordLevel;
	readonly review: ReviewStatus;
	/**
	 * A phrase that tells the story of this lesson's world: it is asked in this lesson only, as the
	 * last group of an exercise (`ProgressionRules.storyPhraseEvery`), and never mixed elsewhere.
	 */
	readonly lessonId?: string;
	/** Age groups the phrase is offered to; absent: every one. */
	readonly ages?: readonly AgeBand[];
}

export interface PhraseBank {
	readonly schemaVersion: 1;
	/** `<language>.phrases.<slug>`. */
	readonly id: string;
	readonly locale: string;
	readonly phrases: readonly PhraseEntry[];
}

/**
 * A short text of everyday life, typed line after line with Enter between two lines (a message, a
 * list, a recipe): it ends every exercise of its lesson, whole.
 */
export interface TextEntry {
	/** `<language>.text.<slug>`. */
	readonly id: string;
	/** The lesson whose exercises end with this text. */
	readonly lessonId: string;
	/** At least two lines, NFC, each without a line break; Enter is typed between two of them. */
	readonly lines: readonly string[];
	readonly level: WordLevel;
	readonly review: ReviewStatus;
	/** Age groups the text is offered to; absent: every one. */
	readonly ages?: readonly AgeBand[];
}

export interface TextBank {
	readonly schemaVersion: 1;
	/** `<language>.texts.<slug>`. */
	readonly id: string;
	readonly locale: string;
	readonly texts: readonly TextEntry[];
}

/** How the character who asks takes an answer: the face that goes with its words. */
export type AnswerMood = 'delighted' | 'puzzled' | 'laughing';

/** One of the answers to a question: none is better than another. */
export interface AnswerEntry {
	/** One to three words, as they are typed; their first character picks the answer. */
	readonly text: string;
	/** What is said back to this answer. */
	readonly reaction: string;
	readonly mood: AnswerMood;
}

export interface QuestionEntry {
	/** `<language>.question.<slug>`. */
	readonly id: string;
	readonly question: string;
	/** At least two, each with its own first character. */
	readonly answers: readonly AnswerEntry[];
	readonly review: ReviewStatus;
	/** Age groups the question is asked to; absent: every one. */
	readonly ages?: readonly AgeBand[];
}

export interface QuestionBank {
	readonly schemaVersion: 1;
	/** `<language>.questions.<slug>`. */
	readonly id: string;
	readonly locale: string;
	readonly questions: readonly QuestionEntry[];
}

/** Everything optional that shapes an exercise for one child at one moment. */
export interface ExerciseContext {
	readonly words?: WordBank;
	readonly phrases?: PhraseBank;
	/** Texts of the lessons that have some: such a lesson ends each exercise with one of them. */
	readonly texts?: TextBank;
	/** Questions the child answers as they like, for the game that asks some. */
	readonly questions?: QuestionBank;
	/** Enables practising weak characters more often. */
	readonly progress?: ProgressState;
	/** Highest word and phrase level allowed; defaults to 3. */
	readonly maxLevel?: WordLevel;
	/** Most graphemes of a word of the bank; absent: no limit. */
	readonly maxWordLength?: number;
	/** Theme of the current world. */
	readonly themeId?: string;
	/** Age group of the child: only the entries of the banks meant for it are used; absent: all. */
	readonly ageBand?: AgeBand;
	/**
	 * Neighbouring keys of the layout of the child (`keyNeighbors`): a lesson of repairs takes its
	 * mistakes among them. Absent: among the characters learned.
	 */
	readonly neighbors?: KeyNeighbors;
	/**
	 * Correct characters per minute of the latest plays of the child, the most recent last, measured
	 * on the active time (ADR-077): with `rules.targetMinutes`, the exercise grows with their
	 * median. Absent or too few: the length of the lesson.
	 */
	readonly paces?: readonly number[];
	/** The first play of a lesson of the day: it brings rare keys back (`rules.rareChars`). */
	readonly firstOfDay?: boolean;
	/** The play is aided (`aidedContext`): shorter and simpler than the lesson, never longer. */
	readonly aid?: ExerciseAid;
}

/**
 * What an aided play leaves out (audit D-03): it never ends with a story phrase, reviews fewer weak
 * keys, and never runs past the length of its lesson and `ProgressionRules.lengthSlack`.
 */
export interface ExerciseAid {
	/** Weak keys reviewed at most, whatever `WeakCharRules.maxChars` says; 0: none. */
	readonly reviewedChars: number;
}

/**
 * How a group is asked, when it is not simply shown to be copied; told apart by `kind`, so that other
 * forms (a clue, a sound) can join. `hide`: the child reads the group, it hides once the
 * first character is typed, and each right character shows again. `choice`: the group is the answer
 * the child picks among these by typing its first character; until then, it is the first of them.
 */
export type GroupPrompt =
	| { readonly kind: 'hide' }
	| {
			readonly kind: 'choice';
			readonly question: string;
			readonly answers: readonly AnswerEntry[];
	  };

/** What a mini-game receives: short targets typed one after the other. */
export interface Exercise {
	readonly lessonId: string;
	readonly groups: readonly string[];
	/**
	 * How each group starts, in the order of `groups` (a lesson of repairs only): `null` for a group
	 * that starts empty, else where it arrives begun with mistakes to erase. Absent: all start empty.
	 */
	readonly starts?: readonly (SessionStart | null)[];
	/**
	 * How each group is asked, in the order of `groups`; `null` for a group to copy. The shell of the
	 * games reads it; only the game that asks questions draws the question of a `choice`. Absent:
	 * every group is copied.
	 */
	readonly prompts?: readonly (GroupPrompt | null)[];
}

export interface LessonEvaluation {
	readonly stars: StarCount;
	readonly unlocksNext: boolean;
}

export interface LessonResult {
	readonly lessonId: string;
	readonly metrics: SessionMetrics;
	readonly evaluation: LessonEvaluation;
	readonly completedAt: number;
}

export interface LessonProgress {
	readonly bestAccuracy: number;
	readonly stars: StarCount;
	readonly attempts: number;
	readonly lastPlayedAt: number;
}

/** One play in which a character was asked: integers, `attempts >= 1`, `0 <= errors <= attempts`. */
export interface CharSample {
	readonly attempts: number;
	readonly errors: number;
	/**
	 * Mean milliseconds before the right keystrokes of the character in this play
	 * (`CharStats.meanLatencyMs`); `null` without any right keystroke, or for a sample of a profile
	 * older than version 8. Shown to the adult only, never a goal for the child.
	 */
	readonly latencyMs: number | null;
}

export interface CharProgress {
	/** Lifetime totals: a key that was hard for long keeps them, so nothing is decided on them. */
	readonly attempts: number;
	readonly errors: number;
	/**
	 * The most recent plays, oldest first, one sample per play in which the character was asked;
	 * older ones are dropped once these cover `ProgressionRules.recentCharWindow` keystrokes.
	 */
	readonly recent: readonly CharSample[];
}

/** Everything the game remembers about one child's learning. Plain JSON. */
export interface ProgressState {
	readonly lessons: Readonly<Record<string, LessonProgress>>;
	/** Keyed by expected grapheme. */
	readonly chars: Readonly<Record<string, CharProgress>>;
}
