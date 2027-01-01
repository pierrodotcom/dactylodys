import { toGraphemes } from '../graphemes';
import { fitsAgeBand, lessonTexts, textGroups } from './banks';
import { freshChars, learnedChars } from './definition';
import { detourChars, emptyProgress } from './progress';
import { between, isWhole } from './exercise';
import { tourKeys } from './tour';
import type {
	AgeBand,
	AnswerEntry,
	Exercise,
	ExerciseContext,
	GroupPrompt,
	ProgressionDefinition,
	QuestionBank,
	QuestionEntry,
	Rng
} from './types';
import { weakCharsOf } from './word-practice';

/** Who reads the fewest answers: the age group of a child who gave none. */
const YOUNGEST: AgeBand = '8-9';

/** A question with the answers this child can type. */
export interface AskableQuestion {
	readonly question: string;
	readonly answers: readonly AnswerEntry[];
}

/**
 * The questions that have at least `count` answers written with the characters learned, each with
 * all of those, in the order of the bank.
 */
export function askableQuestions(
	bank: Pick<QuestionBank, 'questions'>,
	learned: Iterable<string>,
	count: number,
	ageBand?: AgeBand
): AskableQuestion[] {
	const known = new Set(learned);
	return bank.questions.flatMap((entry: QuestionEntry): AskableQuestion[] => {
		if (!fitsAgeBand(entry, ageBand)) return [];
		const answers = entry.answers.filter(({ text }) =>
			toGraphemes(text).every((char) => known.has(char))
		);
		return answers.length < count ? [] : [{ question: entry.question, answers }];
	});
}

/** Groups at the end of an exercise that make one of the texts of its lesson. */
function textLength(
	progression: ProgressionDefinition,
	{ lessonId, groups }: Exercise,
	{ texts }: ExerciseContext
): number {
	if (texts === undefined) return 0;
	const found = lessonTexts(texts, lessonId)
		.map((entry) => textGroups(entry, progression.rules.textGroupLength))
		.find((lines) => lines.every((line, i) => groups.at(i - lines.length) === line));
	return found?.length ?? 0;
}

/**
 * How often each character this exercise works on must stay asked by the groups that are given: the
 * new ones of its lesson, those this child gets wrong lately, those of the world of a grand tour.
 */
function minCounts(
	progression: ProgressionDefinition,
	lessonId: string,
	learned: readonly string[],
	{ progress }: ExerciseContext
): Map<string, number> {
	const { rules } = progression;
	const counts = new Map<string, number>();
	const keep = (chars: readonly string[], count: number) => {
		for (const char of chars) counts.set(char, Math.max(counts.get(char) ?? 0, count));
	};
	keep(freshChars(progression, lessonId), rules.newCharMinCount);
	if (rules.weakChars !== undefined && progress !== undefined) {
		keep(weakCharsOf(progress, learned, rules.weakChars), rules.weakChars.minCount);
	}
	if (rules.tour !== undefined) {
		keep(
			tourKeys(progression, progress ?? emptyProgress(), lessonId),
			rules.tour.minWorldKeystrokes
		);
	}
	return counts;
}

/**
 * « Réponds à Floup »: a few groups, drawn with `rng`, give their place to questions whose answer
 * the child picks (`AnswerChoiceRules`); where too few can, a question is added. The questions
 * follow one another from one play to the next (`playCount`, the plays of the game finished so far),
 * and so do the answers offered once every question was asked: nothing of them is drawn. The
 * exercise still asks the characters it works on as often as it must, whatever the child answers,
 * and keeps a whole phrase when it has one; a text, the last group and a lesson of repairs are left
 * as they are, and so is an aided play, which asks for less reading.
 */
export function withAnswerChoices(
	progression: ProgressionDefinition,
	exercise: Exercise,
	rng: Rng,
	context: ExerciseContext,
	playCount = 0
): Exercise {
	const rules = progression.rules.answerChoices;
	const { questions: bank, progress, ageBand, aid } = context;
	const { lessonId } = exercise;
	if (rules === undefined || bank === undefined || aid !== undefined) return exercise;
	if (exercise.starts !== undefined || exercise.prompts !== undefined) return exercise;
	const learned = [
		...learnedChars(progression, lessonId),
		...(progress === undefined ? [] : detourChars(progression, progress, lessonId))
	];
	const count = rules.answers[ageBand ?? YOUNGEST];
	const askable = askableQuestions(bank, learned, count, ageBand);
	if (askable.length === 0) return exercise;

	const groups = exercise.groups.map(toGraphemes);
	const asked = new Map<string, number>();
	for (const char of groups.flat()) asked.set(char, (asked.get(char) ?? 0) + 1);
	const needed = minCounts(progression, lessonId, learned, context);
	let wholePhrases = groups.filter(isWhole).length;
	/** Takes the group out of what is asked, unless the exercise would then ask too little. */
	const spare = (group: readonly string[]): boolean => {
		if (isWhole(group) && wholePhrases === 1) return false;
		const after = new Map(asked);
		for (const char of group) after.set(char, (after.get(char) ?? 0) - 1);
		if (group.some((char) => (after.get(char) ?? 0) < (needed.get(char) ?? 0))) return false;
		for (const [char, left] of after) asked.set(char, left);
		if (isWhole(group)) wholePhrases -= 1;
		return true;
	};

	/** The groups in order, `null` where a question is asked. */
	const places: (string | null)[] = [...exercise.groups];
	const end = places.length - Math.max(1, textLength(progression, exercise, context));
	const most = Math.min(rules.maxPerPlay, askable.length);
	const candidates = Array.from({ length: Math.max(0, end) }, (_, index) => index);
	let asking = 0;
	while (candidates.length > 0 && asking < most) {
		const [index] = candidates.splice(between(0, candidates.length - 1, rng), 1) as [number];
		if (!spare(groups[index] ?? [])) continue;
		places[index] = null;
		asking += 1;
	}
	const room = Math.max(0, (progression.rules.maxGroupCount ?? 0) - places.length);
	for (let added = 0; added < room && asking < Math.min(rules.minPerPlay, most); added++) {
		places.splice(between(Math.min(1, end), Math.max(0, end), rng), 0, null);
		asking += 1;
	}
	if (asking === 0) return exercise;

	let rank = playCount * rules.maxPerPlay;
	const made = places.map((text): { text: string; prompt: GroupPrompt | null } => {
		if (text !== null) return { text, prompt: null };
		const { question, answers } = askable[rank % askable.length] as AskableQuestion;
		const round = Math.floor(rank / askable.length);
		rank += 1;
		const offered = Array.from(
			{ length: count },
			(_, i) => answers[(round + i) % answers.length] as AnswerEntry
		);
		return {
			text: (offered[0] as AnswerEntry).text,
			prompt: { kind: 'choice', question, answers: offered }
		};
	});
	return {
		...exercise,
		groups: made.map(({ text }) => text),
		prompts: made.map(({ prompt }) => prompt)
	};
}
