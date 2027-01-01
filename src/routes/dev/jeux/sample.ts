import { parseQuestionBank } from '$lib/engine/progression/banks';
import type { Exercise, QuestionEntry } from '$lib/engine/progression/types';
import sampleData from '../../../../content/common/dev/games-sample.json';
import questionData from '../../../../content/fr/questions/floup.json';

function fail(message: string): never {
	throw new Error(`gamesSample: ${message}`);
}

/** The exercise the test page gives to a game: a few fixed groups. */
export function parseSample(data: unknown): Exercise {
	if (typeof data !== 'object' || data === null) fail('expected an object');
	const record = data as Record<string, unknown>;
	if (record['schemaVersion'] !== 1) fail('schemaVersion must be 1');
	const lessonId = record['lessonId'];
	if (typeof lessonId !== 'string' || lessonId === '') fail('lessonId must be a text');
	const groups = record['groups'];
	if (
		!Array.isArray(groups) ||
		groups.length === 0 ||
		!groups.every((group) => typeof group === 'string' && group !== '')
	) {
		fail('groups must be a list of texts');
	}
	return { lessonId, groups: groups as string[] };
}

export const SAMPLE_EXERCISE: Exercise = parseSample(sampleData);

const { questions: QUESTIONS } = parseQuestionBank(questionData);

/** As many questions as groups, all their answers offered, the next ones at each play. */
export function askedGroups(count: number, plays: number): Pick<Exercise, 'groups' | 'prompts'> {
	const asked = Array.from(
		{ length: count },
		(_, index) => QUESTIONS[(plays * count + index) % QUESTIONS.length] as QuestionEntry
	);
	return {
		groups: asked.map(({ answers }) => answers[0]?.text ?? ''),
		prompts: asked.map(({ question, answers }) => ({ kind: 'choice', question, answers }))
	};
}
