import type { AgeBand, QuestionEntry, ReviewStatus } from '../progression/types';

/*
 * « Le grand voyage »: what a child does for months once every lesson is done. A journey is a list
 * of stops; a stop is a place with its own story, three parts of a different nature the child takes
 * in any order, and a keepsake announced beforehand. No end, no speed to reach, no days counted:
 * nothing here knows when the child last came. A stop added = data added.
 */

/** `copy`: a text that teaches something; `recall`: from memory; `write`: one's own words, never judged. */
export type PartKind = 'copy' | 'recall' | 'write';

/** What can be met again later: the journey remembers which ones the child has seen, by `id`. */
interface SeenOnce {
	readonly id: string;
	readonly review: ReviewStatus;
	/** Age groups it is offered to; absent: every one. */
	readonly ages?: readonly AgeBand[];
}

/** `<language>.journey-text.<slug>`: a true text of 3 to 8 lines. */
export interface JourneyText extends SeenOnce {
	readonly lines: readonly string[];
	/**
	 * Numbers of lines after which the text may stop and still be whole, ascending; the last one is the
	 * whole text. A child at ease gets more lines, never another demand.
	 */
	readonly ends: readonly number[];
}

/** `<language>.journey-series.<slug>`: words, then short groups of words, typed from memory. */
export interface JourneySeries extends SeenOnce {
	/** More than one play asks: those with the keys this child is slow on come first. */
	readonly words: readonly string[];
	readonly groups: readonly string[];
}

/** `<language>.journey-prompt.<slug>`: the beginnings of what the child writes. */
export interface WritingPrompt extends SeenOnce {
	/** One for a letter or a list; several sentences to finish for `sentences`. */
	readonly starts: readonly string[];
	/** Shown only when the child asks; for `sentences`, one for each beginning. */
	readonly ideas: readonly string[];
}

export interface QuestionSet extends SeenOnce {
	readonly questions: readonly QuestionEntry[];
}

interface GamePart {
	readonly title: string;
	/** Games that can play this part, by preference: the first one the stop before did not use. */
	readonly gameIds: readonly string[];
}

export interface CopyPart extends GamePart {
	readonly texts: readonly JourneyText[];
}

export interface RecallPart extends GamePart {
	readonly series: readonly JourneySeries[];
}

/** `letter`: one text that goes on; `sentences`: several to finish; `list`: one thing a line. */
export type WritingForm = 'letter' | 'sentences' | 'list';

export interface WritingPart {
	readonly title: string;
	readonly form: WritingForm;
	readonly prompts: readonly WritingPrompt[];
}

/** The child answers questions as it likes, in the game that asks them. */
export interface AnswersPart extends GamePart {
	readonly form: 'answers';
	readonly sets: readonly QuestionSet[];
}

export interface StopParts {
	readonly copy: CopyPart;
	readonly recall: RecallPart;
	readonly write: WritingPart | AnswersPart;
}

export interface StopDefinition {
	/** `<language>.stop.<slug>`. */
	readonly id: string;
	readonly title: string;
	/** The place in a word or two, under its picture among all the stops. */
	readonly place: string;
	/** Ground of its screens, one of the themes of the worlds. */
	readonly themeId: string;
	/** Its picture (`JOURNEY_ARTS`). */
	readonly artId: string;
	/** The reward it gives, in the catalogue of the progression. */
	readonly souvenirId: string;
	readonly opening: string;
	readonly ending: string;
	readonly parts: StopParts;
}

/** Data, never constants in the code. */
export interface JourneyRules {
	/** Minutes of copying a text aims at, at the pace of the child. */
	readonly copyMinutes: number;
	/** Words, then groups of words, asked from memory in one part. */
	readonly recallWords: number;
	readonly recallGroups: number;
	/** Most recent copies the profile keeps; the first and the last one of each text stay besides. */
	readonly keptCopies: number;
	/** The pace at the keyboard is the median of these most recent copies of a text that is new. */
	readonly paceCopies: number;
	/** Copies of other texts after which a text met before counts as new again. */
	readonly freshAfterCopies: number;
}

export interface JourneyDefinition {
	readonly schemaVersion: 1;
	/** `<language>.journey.<slug>`. */
	readonly id: string;
	readonly locale: string;
	readonly progressionId: string;
	readonly rules: JourneyRules;
	readonly stops: readonly StopDefinition[];
}

/** What a child did of one stop; kept whatever the time that goes by. */
export interface StopVisit {
	readonly stopId: string;
	/** Parts of the visit under way already done; the three of them once the visit is over. */
	readonly done: readonly PartKind[];
	/** Games played during that visit. */
	readonly gameIds: readonly string[];
	/** Visits finished, this one included. */
	readonly timesFinished: number;
}

/** A text copied: its pace, for the length of the next ones, and its page in the notebook. */
export interface JourneyCopy {
	readonly textId: string;
	readonly finishedAt: number;
	readonly correctCharsPerMinute: number;
	/** 0 to 100. */
	readonly accuracy: number;
	/** Lines copied, from the first one; `null` for a copy made before version 24 of the profile. */
	readonly lineCount: number | null;
}

/** The journey in the profile: plain JSON. What the child writes is never in it. */
export interface JourneyState {
	/** One entry per stop, the one where a part was done last at the end. */
	readonly visits: readonly StopVisit[];
	/** Texts, series and prompts already met, each once, the one met last at the end. */
	readonly seenIds: readonly string[];
	/** Oldest first. */
	readonly copies: readonly JourneyCopy[];
}
