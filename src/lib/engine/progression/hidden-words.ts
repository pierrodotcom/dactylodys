import { toGraphemes } from '../graphemes';
import { recentCharStats } from './progress';
import type {
	Exercise,
	ExerciseContext,
	GroupPrompt,
	HiddenWordRules,
	ProgressionDefinition,
	ProgressState,
	Rng
} from './types';

const SPACE = ' ';
const HIDE: GroupPrompt = { kind: 'hide' };

interface Place {
	readonly group: number;
	readonly word: number;
	/** The word as the banks write it. */
	readonly written: string;
}

function isWellKnown(word: string, progress: ProgressState, rules: HiddenWordRules): boolean {
	const graphemes = toGraphemes(word);
	if (graphemes.length < rules.minLength || graphemes.length > rules.maxLength) return false;
	return graphemes.every((char) => {
		const { attempts, errors } = recentCharStats(progress, char);
		return attempts >= rules.minAttempts && errors <= rules.maxErrorRate * attempts;
	});
}

function shuffled<T>(items: readonly T[], rng: Rng): T[] {
	const copy = [...items];
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.min(i, Math.floor(rng() * (i + 1)));
		[copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
	}
	return copy;
}

/** The lesson may hide words: far enough in the progression, played before, and not an aided play. */
function rulesFor(
	progression: ProgressionDefinition,
	lessonId: string,
	{ progress, aid }: ExerciseContext
): HiddenWordRules | undefined {
	const rules = progression.rules.hiddenWords;
	if (rules === undefined || aid !== undefined) return undefined;
	const world = progression.worlds.findIndex(({ lessons }) =>
		lessons.some((lesson) => lesson.id === lessonId)
	);
	if (world + 1 < rules.fromWorld) return undefined;
	return (progress?.lessons[lessonId]?.attempts ?? 0) >= rules.minPlays ? rules : undefined;
}

/**
 * « Le mot qui se cache »: a few words of an exercise already made are typed from memory
 * (`HiddenWordRules`), drawn with `rng` among the short words whose every letter this child types
 * right lately. A hidden word is alone in its group: words side by side are parted, as long as the
 * games can draw one more group. A suite, a phrase, a text, a question and a group that arrives begun
 * are left as they are. Without a word that can hide, the exercise is given back unchanged.
 */
export function withHiddenWords(
	progression: ProgressionDefinition,
	exercise: Exercise,
	rng: Rng,
	context: ExerciseContext
): Exercise {
	const { progress } = context;
	const rules = rulesFor(progression, exercise.lessonId, context);
	if (rules === undefined || progress === undefined || exercise.starts !== undefined) {
		return exercise;
	}
	const known = new Set([
		...(context.words?.words ?? []).map((entry) => entry.text),
		...progression.worlds.flatMap(({ lessons }) => lessons.flatMap((lesson) => lesson.words))
	]);
	const groups = exercise.groups.map((group) => group.split(SPACE));
	const promptOf = (group: number): GroupPrompt | null => exercise.prompts?.[group] ?? null;
	const places = groups.flatMap((words, group): Place[] =>
		promptOf(group) === null && words.every((word) => known.has(word.toLocaleLowerCase()))
			? words.flatMap((word, index) =>
					isWellKnown(word, progress, rules)
						? [{ group, word: index, written: word.toLocaleLowerCase() }]
						: []
				)
			: []
	);

	let room = Math.max(0, (progression.rules.maxGroupCount ?? 0) - groups.length);
	const hidden = new Map<number, Place>();
	for (const place of shuffled(places, rng)) {
		if (hidden.size >= rules.maxPerPlay) break;
		const added = (groups[place.group] as string[]).length - 1;
		const taken = [...hidden.values()].some(({ written }) => written === place.written);
		if (hidden.has(place.group) || taken || added > room) continue;
		hidden.set(place.group, place);
		room -= added;
	}
	if (hidden.size === 0) return exercise;

	const parted = exercise.groups.flatMap((text, group) => {
		const place = hidden.get(group);
		if (place === undefined) return [{ text, prompt: promptOf(group) }];
		return (groups[group] as string[]).map((word, index) => ({
			text: word,
			prompt: index === place.word ? HIDE : null
		}));
	});
	return {
		...exercise,
		groups: parted.map(({ text }) => text),
		prompts: parted.map(({ prompt }) => prompt)
	};
}
