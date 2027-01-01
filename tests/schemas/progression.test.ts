import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toGraphemes } from '../../src/lib/engine/graphemes';
import {
	learnedChars,
	lessonIds,
	lessonNumber,
	parseProgression
} from '../../src/lib/engine/progression/definition';
import { listProgressionFiles } from '../../src/lib/engine/progression/test-support';
import { buildCharIndex, findUnproducible, parseLayout } from '../../src/lib/keyboard/layout';
import { LAYOUT_IDS } from '../../src/lib/keyboard/layout-ids';
import type { CharIndex, LayoutPlatform } from '../../src/lib/keyboard/types';
import { ADULT_RULES } from '../../src/routes/adulte/adult-rules';
import type {
	LessonDefinition,
	ProgressionDefinition
} from '../../src/lib/engine/progression/types';

const LAYOUTS_DIR = 'layouts';
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function typedText(progression: ProgressionDefinition, lesson: LessonDefinition): string[] {
	return [...learnedChars(progression, lesson.id), ...lesson.words];
}

/** Every group a warm-up written by hand can be made of: those written and their alternatives. */
function reserveOf(lesson: LessonDefinition): string[] {
	return [...(lesson.warmUp ?? []), ...(lesson.warmUpReserve?.alternatives ?? []).flat()];
}

const FILES = listProgressionFiles();

describe('progression files', () => {
	it('exist', () => {
		expect(FILES.length).toBeGreaterThan(0);
	});

	it.each(FILES.map((file) => [file.path, file] as const))('%s is valid', (_path, file) => {
		expect(() => parseProgression(file.data)).not.toThrow();
	});

	it.each(FILES.map((file) => [file.path, file] as const))(
		'%s is named after its content',
		(_path, file) => {
			const progression = parseProgression(file.data);
			expect(progression.id).toBe(`${file.language}.progression.${file.slug}`);
			expect(new Intl.Locale(progression.locale).language).toBe(file.language);
		}
	);

	it('use identifiers that are unique across all files', () => {
		const ids = FILES.flatMap((file) => {
			const progression = parseProgression(file.data);
			return [
				progression.id,
				...progression.worlds.map((world) => world.id),
				...lessonIds(progression)
			];
		});
		expect(new Set(ids).size).toBe(ids.length);
	});

	it.each(FILES.map((file) => [file.path, file] as const))(
		'%s gives each world a theme and games with a lowercase hyphenated identifier',
		(_path, file) => {
			for (const world of parseProgression(file.data).worlds) {
				expect(world.themeId).toMatch(SLUG_PATTERN);
				expect(world.gameIds.length).toBeGreaterThan(0);
				for (const gameId of world.gameIds) expect(gameId).toMatch(SLUG_PATTERN);
				expect(new Set(world.gameIds).size).toBe(world.gameIds.length);
			}
		}
	);

	it.each(FILES.map((file) => [file.path, file] as const))(
		'%s gives every lesson a mix, a target length and known unlocks',
		(_path, file) => {
			for (const world of parseProgression(file.data).worlds) {
				for (const lesson of world.lessons) {
					const { drills, words, phrases } = lesson.mix;
					expect(drills + words + phrases).toBeGreaterThan(0);
					expect(lesson.targetLength).toBeGreaterThanOrEqual(1);
					for (const unlock of lesson.unlocks) expect(['uppercase']).toContain(unlock);
				}
			}
		}
	);

	it.each(FILES.map((file) => [file.path, file] as const))(
		'%s introduces each lesson with one short sentence, on every platform',
		(_path, file) => {
			for (const world of parseProgression(file.data).worlds) {
				for (const lesson of world.lessons) {
					for (const intro of [lesson.intro, ...Object.values(lesson.introByPlatform ?? {})]) {
						expect(intro).toMatch(/[.!?]$/);
						expect(intro).not.toMatch(/[.!?]\s+\S/);
						expect(intro.length).toBeLessThanOrEqual(120);
						expect(intro.toLowerCase()).not.toContain('bébé');
					}
				}
			}
		}
	);
});

describe('instructions by platform (audit P-09)', () => {
	const layoutOf = (layoutId: string) =>
		parseLayout(JSON.parse(readFileSync(`${LAYOUTS_DIR}/${layoutId}.json`, 'utf8')));

	it.each(FILES.map((file) => [file.path, file] as const))(
		'%s writes an instruction only for the platform of one of its layouts',
		(_path, file) => {
			const progression = parseProgression(file.data);
			const platforms = new Set(progression.layoutIds.map((id) => layoutOf(id).platform));
			for (const lesson of progression.worlds.flatMap((world) => world.lessons)) {
				for (const platform of Object.keys(lesson.introByPlatform ?? {})) {
					expect(platforms.has(platform as LayoutPlatform), `${lesson.id} ${platform}`).toBe(true);
				}
			}
		}
	);

	it.each(FILES.map((file) => [file.path, file] as const))(
		'%s writes an instruction of its own where a new key is pressed otherwise on another layout',
		(_path, file) => {
			const progression = parseProgression(file.data);
			const indexes = progression.layoutIds.map((id) => buildCharIndex(layoutOf(id)));
			const pressed = (index: CharIndex, char: string) =>
				JSON.stringify(index.get(char)?.[0] ?? null);
			const differing = progression.worlds
				.flatMap((world) => world.lessons)
				.filter((lesson) =>
					lesson.newChars.some((char) =>
						indexes.some((index) => pressed(index, char) !== pressed(indexes[0] ?? index, char))
					)
				);
			expect(differing.length).toBeGreaterThan(0);
			for (const lesson of differing) {
				expect(Object.keys(lesson.introByPlatform ?? {}).length, lesson.id).toBeGreaterThan(0);
			}
		}
	);
});

describe('instructions said one short sentence at a time (audit P-13)', () => {
	/** A sentence said to a child who reads little and keeps one instruction at a time. */
	const MAX_STEP_WORDS = 8;
	/** A word holds a letter or a digit: « l'accent » is one, a colon alone none. */
	const WORD = /[\p{L}\p{N}]/u;
	const DIGIT = /^\p{N}$/u;
	const messages = JSON.parse(readFileSync('messages/fr.json', 'utf8')) as Record<string, string>;
	/**
	 * The names of the fingers, as the screen writes them (« auriculaire gauche », « doigt au
	 * choix »): the sentence says where the key is, the screen says the finger, from the fingering.
	 */
	const fingerNames = Object.entries(messages)
		.filter(([key]) => /^ui_finger_(left_|right_)?[a-z]+$/.test(key) && key !== 'ui_finger_hint')
		.map(([, name]) => name.split(' ')[0]?.toLowerCase() ?? '');
	const namesAFinger = new RegExp(`(?<!\\p{L})(${fingerNames.join('|')})s?(?!\\p{L})`, 'iu');

	const stepped = FILES.flatMap((file) =>
		parseProgression(file.data)
			.worlds.flatMap((world) => world.lessons)
			.map((lesson) => [`${file.path} ${lesson.id}`, lesson] as const)
	);

	it('read the names of the fingers from the messages', () => {
		expect(fingerNames).toEqual(
			expect.arrayContaining(['auriculaire', 'annulaire', 'majeur', 'index', 'pouce', 'doigt'])
		);
	});

	it.each(stepped)('%s says each sentence in a few words, never naming a finger', (_id, lesson) => {
		for (const step of lesson.steps ?? []) {
			const words = step.text.split(/\s+/u).filter((word) => WORD.test(word));
			expect(words.length, step.text).toBeLessThanOrEqual(MAX_STEP_WORDS);
			expect(step.text, step.text).not.toMatch(namesAFinger);
			expect(step.text).toMatch(/[.!?]$/);
			expect(step.text).not.toMatch(/[.!?]\s+\S/);
		}
	});

	it.each(stepped)(
		'%s gives every new key its own sentence, the digits of a row sharing their gesture',
		(_id, lesson) => {
			const named = new Set((lesson.steps ?? []).map((step) => step.char));
			for (const char of lesson.newChars.filter((item) => !DIGIT.test(item))) {
				expect(named.has(char), JSON.stringify(char)).toBe(true);
			}
			const worked =
				lesson.newChars.length > 0 ||
				lesson.unlocks.includes('uppercase') ||
				lesson.repair !== undefined;
			expect((lesson.steps?.length ?? 0) > 0, 'a lesson that shows keys says them').toBe(worked);
		}
	);

	it('never says the same sentence for two keys of the course', () => {
		const sentences = stepped.flatMap(([, lesson]) => (lesson.steps ?? []).map((s) => s.text));
		expect(sentences.length).toBeGreaterThan(0);
		expect(new Set(sentences).size).toBe(sentences.length);
	});
});

describe('progression layouts', () => {
	it.each(FILES.map((file) => [file.path, file] as const))(
		'%s only targets layouts that exist',
		(_path, file) => {
			for (const layoutId of parseProgression(file.data).layoutIds) {
				expect(LAYOUT_IDS as readonly string[]).toContain(layoutId);
			}
		}
	);

	const pairs = FILES.flatMap((file) =>
		parseProgression(file.data).layoutIds.map((layoutId) => [file.path, layoutId, file] as const)
	);

	it.each(pairs)('%s: every character is producible on %s', (_path, layoutId, file) => {
		const layout = parseLayout(JSON.parse(readFileSync(`${LAYOUTS_DIR}/${layoutId}.json`, 'utf8')));
		const index = buildCharIndex(layout);
		const progression = parseProgression(file.data);
		for (const lesson of progression.worlds.flatMap((world) => world.lessons)) {
			const text = typedText(progression, lesson).join('');
			expect(toGraphemes(text).length).toBeGreaterThan(0);
			expect(findUnproducible(index, text), lesson.id).toEqual([]);
		}
	});
});

describe('azerty-decouverte', () => {
	const file = FILES.find((candidate) => candidate.slug === 'azerty-decouverte');
	const progression = parseProgression(file?.data);
	const everyLesson = progression.worlds.flatMap((world) => world.lessons);
	// The lessons that teach: the grand tours (ADR-075, choice 3) only go over them.
	const lessons = everyLesson.filter((lesson) => lesson.tour === undefined);
	const tours = everyLesson.filter((lesson) => lesson.tour !== undefined);

	it('targets both French AZERTY layouts', () => {
		expect(progression.layoutIds).toEqual(['fr-fr-azerty-pc', 'fr-fr-azerty-mac']);
	});

	it('uses the agreed rules', () => {
		expect(progression.rules).toEqual({
			unlockAccuracy: 80,
			starThresholds: [80, 90, 95],
			newCharWeight: 0.6,
			weakCharBoost: 2,
			themeBoost: 2,
			newCharMinCount: 5,
			recentCharWindow: 30,
			lengthSlack: 12,
			// The hand waits twice the time the child takes lately, 3 s at least (audit P-07); a key
			// is measured, and the child with it, as the report of the adult space does (ADR-056).
			handGuide: {
				everyKeyUntil: 2,
				newKeysUntil: 39,
				hesitationMs: 3000,
				hesitationFactor: 2,
				hesitationMinKeys: ADULT_RULES.hesitation.minKeys,
				hesitationMinCorrect: ADULT_RULES.hesitation.minCorrect
			},
			starAlmostMargin: 3,
			storyPhraseEvery: 2,
			textGroupLength: 24,
			// A key fades once acquired as the report of the adult space says it.
			keyboardFade: ADULT_RULES.mastery,
			// Real words as early as possible (audit of pedagogy, P-04, P-05, P-08, P-22).
			// Words near the best ones: two exercises seldom open with the same words.
			wordWarmUp: { minWords: 1, maxWordLength: 7, scoreShare: 0.6 },
			// A mark in its place takes more room than in a suite (see the report of the lot).
			writtenWarmUpMinCount: 2,
			// A warm-up drawn from its reserve keeps the length of the one written.
			warmUpReserveSlack: 5,
			drillPatterns: progression.rules.drillPatterns,
			suiteFreeMinWords: 20,
			uppercaseMinCount: 10,
			weakChars: { minCount: 4, maxChars: 2, minAttempts: 5, minErrorRate: 0.2, scoreShare: 0.4 },
			// The keys hardly typed since they were learned, once a day (audit D-05).
			rareChars: { maxAttempts: 20, maxGroups: 2 },
			// The plain phrases of the first world, less often from the fourth on (audit D-12).
			earlyPhrases: { worlds: 1, fromWorld: 4, weight: 0.2 },
			// The free note: on the map from the third world on, and after a few lessons (form 3).
			freeNote: {
				fromWorld: 3,
				afterLessons: [
					'fr.lesson.virgule-point',
					'fr.lesson.zebre-z-w',
					'fr.lesson.chapeau-circonflexe',
					'fr.lesson.message-t-rex',
					'fr.lesson.invitation-fete'
				]
			},
			// Questions answered by typing one of the answers offered (audit D-01, form 2).
			answerChoices: { minPerPlay: 2, maxPerPlay: 4, answers: { '8-9': 2, '10-12': 3 } },
			// Short words typed from memory in a lesson played again (audit D-01, form 1).
			hiddenWords: {
				fromWorld: 2,
				minPlays: 1,
				minLength: 3,
				maxLength: 6,
				maxPerPlay: 3,
				minAttempts: 10,
				maxErrorRate: 0.1
			},
			phraseEnd: '.',
			// A whole phrase in every exercise from the lesson of the full stop (ADR-075, F1).
			wholePhraseMinCount: 1,
			// Plays that last: about two minutes of typing for a child whose pace is known.
			targetMinutes: 2,
			maxTargetLength: 150,
			paceRecentPlays: 5,
			paceMinPlays: 3,
			maxGroupCount: 12,
			extraWordsPerGroup: 2,
			// A grand tour asks a key the child types badly three times as often as an acquired one.
			tour: {
				minWorldKeystrokes: 4,
				keyWeights: { acquired: 1, learning: 2, fragile: 3 },
				scoreShare: 0.6
			}
		});
	});

	it('ends each world of keys with its grand tour, a detour without key nor number (ADR-075)', () => {
		const ended = progression.worlds.filter((world) =>
			world.lessons.some((lesson) => lesson.tour !== undefined)
		);
		expect(ended.map((world) => world.id)).toEqual(progression.worlds.slice(0, 5).map((w) => w.id));
		for (const world of ended) {
			const tour = world.lessons.at(-1);
			expect(tour?.tour).toEqual({ worldId: world.id });
			expect(tour?.optional).toBe(true);
			expect(tour?.newChars).toEqual([]);
			expect(tour?.mix.drills).toBe(0);
			expect(lessonNumber(progression, tour?.id ?? '')).toBeNull();
			// The words picked by hand for the keys of the world, gathered for its tour.
			const picked = world.lessons.filter((lesson) => lesson !== tour).flatMap((l) => l.words);
			expect([...(tour?.words ?? [])].sort()).toEqual([...new Set(picked)].sort());
		}
		// A sentence of its own for every tour: the voice records one text per lesson.
		expect(new Set(tours.map((tour) => tour.intro)).size).toBe(tours.length);
	});

	it('reviews a key as weak exactly where the report of the adult space calls it fragile', () => {
		expect(progression.rules.weakChars?.minAttempts).toBe(ADULT_RULES.mastery.fragileMinAttempts);
		expect(progression.rules.weakChars?.minErrorRate).toBe(ADULT_RULES.mastery.fragileMinErrorRate);
	});

	it('describes its suites as shapes of two consonants or of syllables, every vowel named', () => {
		const patterns = progression.rules.drillPatterns;
		expect(patterns?.shapes.length).toBeGreaterThan(10);
		// Before any vowel is learned, two keys alternate; then a consonant goes with a vowel.
		expect(patterns?.shapes).toEqual(expect.arrayContaining(['CDC', 'C D', 'CVCV', 'CV CW']));
		const learned = new Set(lessons.flatMap((lesson) => lesson.newChars));
		for (const vowel of patterns?.vowels ?? []) expect(learned.has(vowel), vowel).toBe(true);
		for (const vowel of 'aeiouyéèàùâêîôûëï') expect(patterns?.vowels).toContain(vowel);
		// Every lesson has a shape of the length of its groups.
		for (const lesson of lessons) {
			const [min, max] = lesson.groupLength;
			expect(
				patterns?.shapes.some((shape) => shape.length >= min && shape.length <= max),
				lesson.id
			).toBe(true);
		}
	});

	it('has six worlds with their theme and their games', () => {
		expect(
			progression.worlds.map((world) => [world.id, world.themeId, world.gameIds] as const)
		).toEqual([
			['fr.world.dinosaures', 'dinos', ['hatching', 'drawing', 'dialogue']],
			['fr.world.cuisine', 'cuisine', ['recipe', 'tower', 'river']],
			['fr.world.espace', 'espace', ['rocket', 'tower', 'river']],
			['fr.world.animaux', 'animaux', ['drawing', 'tower', 'dialogue']],
			['fr.world.vehicules', 'vehicules', ['train', 'rocket', 'dialogue']],
			['fr.world.poste', 'general', ['dialogue', 'drawing', 'train']]
		]);
	});

	it('introduces the keys in the agreed order', () => {
		expect(
			progression.worlds.map((world) =>
				world.lessons.filter((lesson) => lesson.tour === undefined).map((lesson) => lesson.newChars)
			)
		).toEqual([
			[['f', 'j'], [' '], ['d', 'k'], ['s', 'l'], ['e', 'i'], ['r', 'u']],
			[
				['t', 'n'],
				['a', 'o'],
				['q', 'm'],
				['c', 'p'],
				['é', "'"]
			],
			// Capitals, the comma and the full stop right after é and the apostrophe (ADR-075): real
			// sentences come before the last letters.
			[['è', 'à'], ['ç', 'ù'], [], [',', '.', ';']],
			[
				['g', 'h'],
				['v', 'b'],
				['y', 'x'],
				['z', 'w']
			],
			[
				['?', '!', '"'],
				['-', ':'],
				['ê', 'â'],
				['î', 'ô', 'û'],
				['ë', 'ï']
			],
			// Useful texts (ADR-057): Enter first, then the texts of everyday life, then the digits of
			// each hand and @ for the hours, dates, scores and addresses.
			[
				[String.fromCharCode(10)],
				[],
				[],
				[],
				[],
				[],
				['1', '2', '3', '4', '5'],
				['6', '7', '8', '9', '0'],
				['@'],
				// Then a lesson of repairs: Backspace is a key, not a character (ADR-057).
				[]
			]
		]);
	});

	it('teaches the circumflexes in two lessons, the first one under the identifier it always had', () => {
		const circumflexes = lessons.filter((lesson) =>
			lesson.newChars.some((char) => 'êâîôû'.includes(char))
		);
		expect(circumflexes.map((lesson) => lesson.newChars)).toEqual([
			['ê', 'â'],
			['î', 'ô', 'û']
		]);
		expect(circumflexes[0]?.id).toBe('fr.lesson.chapeau-circonflexe');
		expect(circumflexes[1]?.title).not.toBe(circumflexes[0]?.title);
		const ids = lessons.map((lesson) => lesson.id);
		expect(ids.indexOf('fr.lesson.trema')).toBe(ids.indexOf(circumflexes[1]?.id ?? '') + 1);
	});

	it('types a whole sentence, capital and full stop, from the fifteenth lesson on (ADR-075)', () => {
		const ids = lessons.map((lesson) => lesson.id);
		const first = ids.findIndex((id) => {
			const learned = learnedChars(progression, id);
			return learned.includes('.') && learned.includes(',') && learned.includes('L');
		});
		expect(first + 1).toBe(15);
		expect(ids[first]).toBe('fr.lesson.virgule-point');
		expect(ids[first - 1]).toBe('fr.lesson.grandes-majuscules');
		// The lessons that moved kept their identifier, their world and their title.
		const stars = progression.worlds.find((world) => world.id === 'fr.world.espace');
		const taughtThere = stars?.lessons.filter((lesson) => lesson.tour === undefined) ?? [];
		expect(taughtThere.map((lesson) => lesson.title)).toEqual([
			'Le café de la Lune',
			'La comète pressée',
			'Les géantes de la galaxie',
			'Pause sur la planète Virgule'
		]);
	});

	it('makes detours of the two lessons of rare accents, last of their world (ADR-075)', () => {
		const detours = lessons.filter((lesson) => lesson.optional === true);
		expect(detours.map((lesson) => lesson.newChars.join(''))).toEqual(['îôû', 'ëï']);
		const world = progression.worlds.find((candidate) => candidate.id === 'fr.world.vehicules');
		// Only the grand tour of the world comes after them.
		expect(world?.lessons.slice(-3, -1)).toEqual(detours);
		expect(world?.lessons.at(-1)?.tour).toEqual({ worldId: world?.id });
		// Nothing on the way counts on them: neither a key, nor a capital, nor the hand guide.
		for (const lesson of lessons.filter((candidate) => candidate.optional !== true)) {
			const learned = learnedChars(progression, lesson.id);
			for (const char of 'îôûëï') expect(learned, lesson.id).not.toContain(char);
		}
		expect(lessonNumber(progression, 'fr.lesson.liste-pique-nique')).toBe(23);
		expect(lessonNumber(progression, lessons.at(-1)?.id ?? '')).toBe(32);
	});

	it('introduces at most three characters in one lesson, or the five digits of one hand', () => {
		for (const lesson of lessons) {
			const digits = lesson.newChars.every((char) => /^[0-9]$/.test(char));
			expect(lesson.newChars.length).toBeLessThanOrEqual(digits ? 5 : 3);
		}
	});

	it('guides the hand up to the last lesson that brings a key, Backspace included (ADR-068)', () => {
		// The hand counts every lesson in order, the grand tours included (`lessonIds`).
		const last = everyLesson.findLastIndex(
			(lesson) => lesson.newChars.length > 0 || lesson.repair !== undefined
		);
		expect(progression.rules.handGuide?.newKeysUntil).toBe(last + 1);
	});

	it('warms the digits and @ up with short series written by hand', () => {
		const written = lessons.filter(
			(lesson) => lesson.warmUp !== undefined && lesson.newChars.some((char) => /[0-9@]/.test(char))
		);
		expect(written.map((lesson) => lesson.newChars.join(''))).toEqual(['12345', '67890', '@']);
		for (const lesson of written) {
			for (const group of lesson.warmUp ?? []) {
				expect(group, lesson.id).toMatch(/^[0-9@ a-z]+$/);
			}
		}
	});

	it('warms capitals, marks and dead keys up in their place, written by hand (audit P-04, P-05)', () => {
		const written = lessons.filter(
			(lesson) =>
				lesson.warmUp !== undefined && !lesson.newChars.some((char) => /[0-9@]/.test(char))
		);
		expect(written.map((lesson) => lesson.newChars.join(''))).toEqual([
			'',
			',.;',
			'?!"',
			'-:',
			'êâ',
			'îôû',
			'ëï'
		]);
		for (const lesson of written) {
			for (const group of reserveOf(lesson)) {
				// A mark or an accent always comes with a word: never a group of marks alone.
				expect(group, lesson.id).toMatch(/\p{L}{2}|\p{L} ?[,;]/u);
				// French typography: a space before ; : ? and !, none before a comma or a full stop.
				expect(group, lesson.id).not.toMatch(/[^ "][;:?!]| [,.]/u);
				expect(group, lesson.id).not.toMatch(/[;:?!,.][^ "]/u);
			}
		}
	});

	it('warms the capitals up with short words, one hand then the other', () => {
		const lesson = lessons.find((candidate) => candidate.unlocks.includes('uppercase'));
		const words = (lesson?.warmUp ?? []).flatMap((group) => group.split(' '));
		// The words of the bank, drawn with a capital, bring the rest up to `uppercaseMinCount`.
		expect(words.length).toBeGreaterThanOrEqual(6);
		expect(words.length).toBeLessThan(progression.rules.uppercaseMinCount ?? 0);
		for (const word of words) expect(word).toMatch(/^[A-Z][a-z]{1,2}$/);
		// On an AZERTY keyboard: capitals under the right hand first (Shift held by the left one),
		// then under the left hand.
		const rightHand = 'YUIOPHJKLMN';
		const hands = words.map((word) => (rightHand.includes(word.charAt(0)) ? 'right' : 'left'));
		const firstLeft = hands.indexOf('left');
		expect(firstLeft).toBeGreaterThan(0);
		expect(hands.slice(0, firstLeft).every((hand) => hand === 'right')).toBe(true);
		expect(hands.slice(firstLeft).every((hand) => hand === 'left')).toBe(true);
	});

	it('keeps a reserve for every warm-up written by hand, so that no exercise opens like the last', () => {
		const written = lessons.filter((lesson) => lesson.warmUp !== undefined);
		for (const lesson of written) {
			expect(lesson.warmUpReserve, lesson.id).toBeDefined();
			const digits = lesson.newChars.some((char) => /[0-9@]/.test(char));
			if (digits) {
				// The series already validated stay the same; only the order after the first changes.
				expect(lesson.warmUpReserve).toEqual({ keepFirst: true });
				continue;
			}
			expect(lesson.warmUpReserve?.keepFirst).toBeUndefined();
			const alternatives = lesson.warmUpReserve?.alternatives ?? [];
			expect(alternatives).toHaveLength(lesson.warmUp?.length ?? 0);
			for (const list of alternatives) expect(list.length, lesson.id).toBeGreaterThanOrEqual(2);
			const minimum = lesson.unlocks.includes('uppercase') ? 10 : 6;
			expect(reserveOf(lesson).length, lesson.id).toBeGreaterThanOrEqual(minimum);
			// No capital with an accent: it cannot be typed on every keyboard.
			for (const group of reserveOf(lesson)) expect(group).not.toMatch(/[À-ÖØ-Þ]/u);
		}
	});

	it('gives each pair of capitals alternatives under the same hand: any draw trains both hands', () => {
		const lesson = lessons.find((candidate) => candidate.unlocks.includes('uppercase'));
		const rightHand = 'YUIOPHJKLMN';
		const handOf = (group: string) => {
			const hands = new Set(
				group.split(' ').map((word) => (rightHand.includes(word.charAt(0)) ? 'right' : 'left'))
			);
			return hands.size === 1 ? [...hands][0] : 'both';
		};
		const places = (lesson?.warmUp ?? []).map((group, place) => [
			group,
			...(lesson?.warmUpReserve?.alternatives?.[place] ?? [])
		]);
		for (const options of places) {
			for (const group of options) {
				expect(group).toMatch(/^[A-Z][a-z] [A-Z][a-z]$/);
				expect(handOf(group), group).toBe(handOf(options[0] as string));
			}
		}
		expect(new Set(places.map((options) => handOf(options[0] as string)))).toEqual(
			new Set(['right', 'left'])
		);
	});

	it('keeps the identifiers of the lessons that already existed', () => {
		const ids = lessons.map((lesson) => lesson.id);
		for (const id of [
			'fr.lesson.oeufs-f-j',
			'fr.lesson.saut-espace',
			'fr.lesson.nid-d-k',
			'fr.lesson.mare-s-l',
			'fr.lesson.bras-q-m',
			'fr.lesson.mots-e-i',
			'fr.lesson.chapeau-circonflexe',
			'fr.lesson.trema'
		]) {
			expect(ids).toContain(id);
		}
	});

	it('unlocks capitals in the lesson without new character, and nowhere else', () => {
		const unlocking = lessons.filter((lesson) => lesson.unlocks.length > 0);
		expect(unlocking).toHaveLength(1);
		expect(unlocking[0]?.unlocks).toEqual(['uppercase']);
		expect(unlocking[0]?.newChars).toEqual([]);
	});

	it('keeps every exercise short: 24 characters at first, then about 35 (ADR-029)', () => {
		expect(lessons.slice(0, 4).map((lesson) => lesson.targetLength)).toEqual([24, 24, 24, 24]);
		expect(lessons.slice(4).every((lesson) => lesson.targetLength === 35)).toBe(true);
	});

	it('mixes suites only until a word is possible, then mostly words, then mostly phrases', () => {
		for (const lesson of lessons.slice(0, 4)) {
			expect(lesson.mix).toEqual({ drills: 1, words: 0, phrases: 0 });
			expect(lesson.words).toEqual([]);
		}
		for (const lesson of lessons.slice(4)) {
			expect(lesson.mix.words).toBeGreaterThan(lesson.mix.drills);
		}
		for (const lesson of lessons.slice(4, 6)) expect(lesson.mix.phrases).toBe(0);
		for (const lesson of lessons.slice(6, 11)) expect(lesson.mix.phrases).toBeGreaterThan(0);
		// From the world of capitals and full stops on, mostly sentences.
		for (const world of progression.worlds.slice(2)) {
			for (const lesson of world.lessons) {
				expect(lesson.mix.phrases).toBeGreaterThan(lesson.mix.drills + lesson.mix.words);
			}
		}
	});

	it('hand-picks words for e i and r u, and for the keys the bank has few or no words for', () => {
		const picked = lessons.filter((lesson) => lesson.words.length > 0);
		expect(picked.map((lesson) => lesson.newChars.join(''))).toEqual([
			'ei',
			'ru',
			'qm',
			"é'",
			'èà',
			'çù',
			'gh',
			'vb',
			'zw'
		]);
		// After the first words, a word picked by hand always holds a new key of its lesson.
		for (const lesson of picked.slice(2)) {
			for (const word of lesson.words) {
				expect(
					lesson.newChars.some((char) => word.includes(char)),
					`${lesson.id}: ${word}`
				).toBe(true);
			}
		}
		const apostrophes = lessons[10]?.words ?? [];
		expect(apostrophes.filter((word) => word.includes("'")).length).toBeGreaterThanOrEqual(5);
		expect(lessons[12]?.words).toContain('où');
		// A word picked for à or ç that needs g or v waits for the lesson of that letter.
		expect(lessons[15]?.words).toEqual(['garçon', 'glaçon']);
		expect(lessons[16]?.words).toEqual(['voilà']);
		for (const lesson of lessons.slice(4, 6)) {
			expect(lesson.words.length).toBeGreaterThanOrEqual(15);
		}
		expect(lessons[5]?.words).toEqual(
			expect.arrayContaining(['sur', 'dur', 'rue', 'lire', 'rire'])
		);
		expect(lessons[4]?.words).toEqual(expect.arrayContaining(['je', 'de', 'il', 'le', 'les']));
	});

	it('keeps groups short, and few: at most 8 steps in an exercise (ADR-039)', () => {
		for (const lesson of lessons) {
			expect(lesson.groupLength[0]).toBeGreaterThanOrEqual(2);
			expect(lesson.groupLength[1]).toBeLessThanOrEqual(6);
			expect(lesson.groupCount).toBeLessThanOrEqual(8);
		}
	});
});
