import type { ProgressionDefinition, ReviewStatus } from './progression/types';

/** The beginning of a note the child finishes as it likes. */
export interface NoteStarter {
	/** `<language>.free-note.<slug>`. */
	readonly id: string;
	readonly start: string;
	/** Ways to go on, shown only when the child asks for them; never to copy. */
	readonly ideas: readonly string[];
	readonly review: ReviewStatus;
}

export interface NoteBank {
	readonly schemaVersion: 1;
	/** `<language>.free-notes.<slug>`. */
	readonly id: string;
	readonly locale: string;
	readonly starters: readonly NoteStarter[];
}

/** Ideas given with each beginning: enough to start, not enough to have to choose for long. */
const IDEA_COUNT = 3;

function fail(path: string, message: string): never {
	throw new Error(`${path}: ${message}`);
}

function expectRecord(
	value: unknown,
	names: readonly string[],
	path: string
): Record<string, unknown> {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		fail(path, 'expected an object');
	}
	for (const name of Object.keys(value)) {
		if (!names.includes(name)) fail(`${path}.${name}`, 'unknown property');
	}
	return value as Record<string, unknown>;
}

function expectText(value: unknown, path: string): string {
	if (typeof value !== 'string' || value === '' || value !== value.trim()) {
		fail(path, 'expected a text without spaces around it');
	}
	return value;
}

export function parseNoteBank(data: unknown): NoteBank {
	const root = expectRecord(data, ['schemaVersion', 'id', 'locale', 'starters'], 'freeNotes');
	if (root['schemaVersion'] !== 1) fail('freeNotes.schemaVersion', 'expected 1');
	const locale = expectText(root['locale'], 'freeNotes.locale');
	const { language } = new Intl.Locale(locale);
	const id = expectText(root['id'], 'freeNotes.id');
	if (!id.startsWith(`${language}.free-notes.`)) {
		fail('freeNotes.id', `expected ${language}.free-notes.<slug>`);
	}
	const raw = root['starters'];
	if (!Array.isArray(raw) || raw.length === 0) fail('freeNotes.starters', 'expected some');
	const seen = new Set<string>();
	const starters = raw.map((item: unknown, i): NoteStarter => {
		const path = `freeNotes.starters[${i}]`;
		const record = expectRecord(item, ['id', 'start', 'ideas', 'review'], path);
		const starterId = expectText(record['id'], `${path}.id`);
		if (!starterId.startsWith(`${language}.free-note.`)) {
			fail(`${path}.id`, `expected ${language}.free-note.<slug>`);
		}
		if (seen.has(starterId)) fail(`${path}.id`, `duplicate "${starterId}"`);
		seen.add(starterId);
		const ideas = record['ideas'];
		if (!Array.isArray(ideas) || ideas.length !== IDEA_COUNT) {
			fail(`${path}.ideas`, `expected ${IDEA_COUNT} ideas`);
		}
		const { review } = record;
		if (review !== 'agent' && review !== 'human') fail(`${path}.review`, 'expected agent or human');
		return {
			id: starterId,
			start: expectText(record['start'], `${path}.start`),
			ideas: ideas.map((idea: unknown, j) => expectText(idea, `${path}.ideas[${j}]`)),
			review
		};
	});
	return { schemaVersion: 1, id, locale, starters };
}

/** The map offers the note once the first lesson of its first world is open to the child. */
export function isNoteOpen(
	{ rules, worlds }: Pick<ProgressionDefinition, 'rules' | 'worlds'>,
	isLessonOpen: (lessonId: string) => boolean
): boolean {
	const first = rules.freeNote && worlds[rules.freeNote.fromWorld - 1]?.lessons[0];
	return first !== undefined && isLessonOpen(first.id);
}

/** The result of this lesson offers the note: after some lessons only, so that it stays a surprise. */
export function isNoteOfferedAfter(
	{ rules }: Pick<ProgressionDefinition, 'rules'>,
	lessonId: string
): boolean {
	return rules.freeNote?.afterLessons.includes(lessonId) ?? false;
}
