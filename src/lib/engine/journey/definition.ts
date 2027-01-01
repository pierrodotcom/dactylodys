import { toGraphemes } from '../graphemes';
import { parsePhraseText, parseQuestionBank } from '../progression/banks';
import type { AgeBand, ReviewStatus } from '../progression/types';
import type {
	AnswersPart,
	CopyPart,
	JourneyDefinition,
	JourneyRules,
	JourneySeries,
	JourneyText,
	QuestionSet,
	RecallPart,
	StopDefinition,
	StopParts,
	WritingForm,
	WritingPart,
	WritingPrompt
} from './types';

const SLUG = '[a-z0-9]+(?:-[a-z0-9]+)*';
const MIN_TEXT_LINES = 3;
const MAX_TEXT_LINES = 8;
/** What a child remembers at once without effort: a few words. */
const MAX_GROUP_WORDS = 4;
/** Another text, series or prompt for the second visit: nothing comes back at once. */
const MIN_VARIANTS = 2;
const IDEA_COUNT = 3;
const WRITING_FORMS: readonly WritingForm[] = ['letter', 'sentences', 'list'];
const AGE_BANDS: readonly AgeBand[] = ['8-9', '10-12'];
const REVIEWS: readonly ReviewStatus[] = ['agent', 'human'];
const SEEN_KEYS = ['id', 'review', 'ages'];

type Raw = Readonly<Record<string, unknown>>;

function fail(path: string, message: string): never {
	throw new Error(`${path}: ${message}`);
}

function record(value: unknown, names: readonly string[], path: string): Raw {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		fail(path, 'expected an object');
	}
	for (const name of Object.keys(value)) {
		if (!names.includes(name)) fail(`${path}.${name}`, 'unknown property');
	}
	return value as Raw;
}

function list<T>(
	value: unknown,
	path: string,
	min: number,
	parse: (item: unknown, path: string) => T
): T[] {
	if (!Array.isArray(value)) fail(path, 'expected an array');
	if (value.length < min) fail(path, `expected at least ${min}`);
	return value.map((item: unknown, i) => parse(item, `${path}[${i}]`));
}

function shownText(value: unknown, path: string): string {
	if (typeof value !== 'string' || value === '' || value !== value.trim()) {
		fail(path, 'expected a text without spaces around it');
	}
	if (value !== value.normalize('NFC')) fail(path, 'expected a text in NFC');
	return value;
}

function slug(value: unknown, path: string): string {
	const text = shownText(value, path);
	if (!new RegExp(`^${SLUG}$`).test(text)) fail(path, 'expected lowercase words and hyphens');
	return text;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], path: string): T {
	const found = allowed.find((one) => one === value);
	if (found === undefined) fail(path, `expected one of: ${allowed.join(', ')}`);
	return found;
}

function positive(value: unknown, path: string): number {
	if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
		fail(path, 'expected an integer of at least 1');
	}
	return value;
}

function unique(values: readonly string[], path: string) {
	values.forEach((value, i) => {
		if (values.indexOf(value) !== i) fail(path, `duplicate "${value}"`);
	});
}

export function parseJourney(data: unknown): JourneyDefinition {
	const root = record(
		data,
		['schemaVersion', 'id', 'locale', 'progressionId', 'rules', 'stops'],
		'journey'
	);
	if (root['schemaVersion'] !== 1) fail('journey.schemaVersion', 'expected 1');
	const locale = shownText(root['locale'], 'journey.locale');
	const { language } = new Intl.Locale(locale);

	const id = (value: unknown, type: string, path: string): string => {
		const text = shownText(value, path);
		if (!new RegExp(`^${language}\\.${type}\\.${SLUG}$`).test(text)) {
			fail(path, `expected ${language}.${type}.<slug>`);
		}
		return text;
	};
	const seen = (raw: Raw, type: string, path: string) => ({
		id: id(raw['id'], type, `${path}.id`),
		review: oneOf(raw['review'], REVIEWS, `${path}.review`),
		...(raw['ages'] === undefined
			? {}
			: {
					ages: list(raw['ages'], `${path}.ages`, 1, (age, agePath) =>
						oneOf(age, AGE_BANDS, agePath)
					)
				})
	});
	const gameIds = (value: unknown, path: string) => {
		const ids = list(value, path, 1, slug);
		unique(ids, path);
		return ids;
	};

	const parseText = (value: unknown, path: string): JourneyText => {
		const raw = record(value, [...SEEN_KEYS, 'lines', 'ends'], path);
		const lines = list(raw['lines'], `${path}.lines`, MIN_TEXT_LINES, parsePhraseText);
		if (lines.length > MAX_TEXT_LINES) fail(`${path}.lines`, `expected at most ${MAX_TEXT_LINES}`);
		const ends = list(raw['ends'], `${path}.ends`, 1, positive);
		if (
			ends.at(-1) !== lines.length ||
			(ends[0] as number) < MIN_TEXT_LINES ||
			ends.some((end, i) => i > 0 && end <= (ends[i - 1] as number))
		) {
			fail(`${path}.ends`, `expected ascending line counts, from ${MIN_TEXT_LINES} to all of them`);
		}
		return { ...seen(raw, 'journey-text', path), lines, ends };
	};
	const parseCopy = (value: unknown, path: string): CopyPart => {
		const raw = record(value, ['title', 'gameIds', 'texts'], path);
		return {
			title: shownText(raw['title'], `${path}.title`),
			gameIds: gameIds(raw['gameIds'], `${path}.gameIds`),
			texts: list(raw['texts'], `${path}.texts`, MIN_VARIANTS, parseText)
		};
	};

	const rawRules = record(
		root['rules'],
		['copyMinutes', 'recallWords', 'recallGroups', 'keptCopies', 'paceCopies', 'freshAfterCopies'],
		'journey.rules'
	);
	const rules: JourneyRules = {
		copyMinutes: positive(rawRules['copyMinutes'], 'journey.rules.copyMinutes'),
		recallWords: positive(rawRules['recallWords'], 'journey.rules.recallWords'),
		recallGroups: positive(rawRules['recallGroups'], 'journey.rules.recallGroups'),
		keptCopies: positive(rawRules['keptCopies'], 'journey.rules.keptCopies'),
		paceCopies: positive(rawRules['paceCopies'], 'journey.rules.paceCopies'),
		freshAfterCopies: positive(rawRules['freshAfterCopies'], 'journey.rules.freshAfterCopies')
	};

	const parseSeries = (value: unknown, path: string): JourneySeries => {
		const raw = record(value, [...SEEN_KEYS, 'words', 'groups'], path);
		const words = list(raw['words'], `${path}.words`, rules.recallWords, parsePhraseText);
		const groups = list(raw['groups'], `${path}.groups`, rules.recallGroups, parsePhraseText);
		unique([...words, ...groups], path);
		words.forEach((word, i) => {
			if (word.includes(' ')) fail(`${path}.words[${i}]`, 'expected one word');
		});
		groups.forEach((group, i) => {
			const count = group.split(' ').length;
			if (count < 2 || count > MAX_GROUP_WORDS) {
				fail(`${path}.groups[${i}]`, `expected 2 to ${MAX_GROUP_WORDS} words`);
			}
		});
		return { ...seen(raw, 'journey-series', path), words, groups };
	};
	const parseRecall = (value: unknown, path: string): RecallPart => {
		const raw = record(value, ['title', 'gameIds', 'series'], path);
		return {
			title: shownText(raw['title'], `${path}.title`),
			gameIds: gameIds(raw['gameIds'], `${path}.gameIds`),
			series: list(raw['series'], `${path}.series`, MIN_VARIANTS, parseSeries)
		};
	};

	const parseSet = (value: unknown, path: string): QuestionSet => {
		const raw = record(value, [...SEEN_KEYS, 'questions'], path);
		const { questions } = parseQuestionBank({
			schemaVersion: 1,
			id: `${language}.questions.journey`,
			locale,
			questions: raw['questions']
		});
		if (questions.length === 0) fail(`${path}.questions`, 'expected at least 1');
		return { ...seen(raw, 'journey-prompt', path), questions };
	};
	const parseWrite = (value: unknown, path: string): WritingPart | AnswersPart => {
		if ((value as Raw | null)?.['form'] === 'answers') {
			const raw = record(value, ['title', 'form', 'gameIds', 'sets'], path);
			return {
				title: shownText(raw['title'], `${path}.title`),
				form: 'answers',
				gameIds: gameIds(raw['gameIds'], `${path}.gameIds`),
				sets: list(raw['sets'], `${path}.sets`, MIN_VARIANTS, parseSet)
			};
		}
		const raw = record(value, ['title', 'form', 'prompts'], path);
		const form = oneOf(raw['form'], WRITING_FORMS, `${path}.form`);
		const parsePrompt = (item: unknown, itemPath: string): WritingPrompt => {
			const fields = record(item, [...SEEN_KEYS, 'starts', 'ideas'], itemPath);
			const starts = list(fields['starts'], `${itemPath}.starts`, 1, shownText);
			if (form === 'sentences' ? starts.length !== IDEA_COUNT : starts.length !== 1) {
				fail(`${itemPath}.starts`, form === 'sentences' ? `expected ${IDEA_COUNT}` : 'expected 1');
			}
			const ideas = list(fields['ideas'], `${itemPath}.ideas`, IDEA_COUNT, shownText);
			if (ideas.length !== IDEA_COUNT) fail(`${itemPath}.ideas`, `expected ${IDEA_COUNT}`);
			return { ...seen(fields, 'journey-prompt', itemPath), starts, ideas };
		};
		return {
			title: shownText(raw['title'], `${path}.title`),
			form,
			prompts: list(raw['prompts'], `${path}.prompts`, MIN_VARIANTS, parsePrompt)
		};
	};

	const parseParts = (value: unknown, path: string): StopParts => {
		const raw = record(value, ['copy', 'recall', 'write'], path);
		return {
			copy: parseCopy(raw['copy'], `${path}.copy`),
			recall: parseRecall(raw['recall'], `${path}.recall`),
			write: parseWrite(raw['write'], `${path}.write`)
		};
	};
	const stops = list(root['stops'], 'journey.stops', 1, (value, path): StopDefinition => {
		const raw = record(
			value,
			['id', 'title', 'place', 'themeId', 'artId', 'souvenirId', 'opening', 'ending', 'parts'],
			path
		);
		return {
			id: id(raw['id'], 'stop', `${path}.id`),
			title: shownText(raw['title'], `${path}.title`),
			place: shownText(raw['place'], `${path}.place`),
			themeId: slug(raw['themeId'], `${path}.themeId`),
			artId: slug(raw['artId'], `${path}.artId`),
			souvenirId: id(raw['souvenirId'], 'reward', `${path}.souvenirId`),
			opening: shownText(raw['opening'], `${path}.opening`),
			ending: shownText(raw['ending'], `${path}.ending`),
			parts: parseParts(raw['parts'], `${path}.parts`)
		};
	});
	unique(
		stops.map((stop) => stop.id),
		'journey.stops'
	);
	unique(
		stops.map((stop) => stop.artId),
		'journey.stops'
	);
	unique(stops.flatMap(seenIdsOf), 'journey.stops');
	return {
		schemaVersion: 1,
		id: id(root['id'], 'journey', 'journey.id'),
		locale,
		progressionId: id(root['progressionId'], 'progression', 'journey.progressionId'),
		rules,
		stops
	};
}

/** Everything a stop can show that is met once before anything comes back. */
export function seenIdsOf({ parts: { copy, recall, write } }: StopDefinition): string[] {
	const written = write.form === 'answers' ? write.sets : write.prompts;
	return [...copy.texts, ...recall.series, ...written].map((entry) => entry.id);
}

/** Everything the child types as it is written, answers included: for the checks of the content. */
export function typedTexts({ parts: { copy, recall, write } }: StopDefinition): string[] {
	return [
		...copy.texts.flatMap((text) => text.lines),
		...recall.series.flatMap((series) => [...series.words, ...series.groups]),
		...(write.form === 'answers'
			? write.sets.flatMap((set) =>
					set.questions.flatMap(({ answers }) => answers.map(({ text }) => text))
				)
			: [])
	];
}

export function findStop(
	journey: Pick<JourneyDefinition, 'stops'>,
	stopId: string
): StopDefinition | undefined {
	return journey.stops.find((stop) => stop.id === stopId);
}

export function lengthOf(lines: readonly string[]): number {
	return toGraphemes(lines.join('\n')).length;
}
