import { describe, expect, it } from 'vitest';
import {
	findLesson,
	freshChars,
	isDetour,
	learnedChars,
	lessonIds,
	lessonIntro,
	lessonNumber,
	parseProgression,
	reachableChars
} from './definition';
import { clone, loadShippedProgressions } from './test-support';

type Raw = {
	[key: string]: unknown;
	rules: Record<string, unknown>;
	worlds: { [key: string]: unknown; lessons: Record<string, unknown>[] }[];
};

const BASE: Raw = {
	schemaVersion: 1,
	id: 'fr.progression.test',
	locale: 'fr-FR',
	layoutIds: ['fr-fr-azerty-pc'],
	rules: {
		unlockAccuracy: 80,
		starThresholds: [80, 90, 97],
		newCharWeight: 0.6,
		weakCharBoost: 2,
		themeBoost: 2,
		newCharMinCount: 0,
		recentCharWindow: 30
	},
	worlds: [
		{
			id: 'fr.world.one',
			title: 'One',
			themeId: 'dinos',
			gameIds: ['hatching'],
			lessons: [
				{
					id: 'fr.lesson.a',
					title: 'A',
					intro: 'Intro A.',
					newChars: ['f', 'j'],
					words: [],
					mix: { drills: 1, words: 1, phrases: 0 },
					unlocks: [],
					groupCount: 5,
					targetLength: 20,
					groupLength: [2, 4]
				},
				{
					id: 'fr.lesson.b',
					title: 'B',
					intro: 'Intro B.',
					newChars: ['e', ' '],
					words: ['fe'],
					mix: { drills: 1, words: 1, phrases: 0 },
					unlocks: [],
					groupCount: 5,
					targetLength: 20,
					groupLength: [3, 5]
				}
			]
		},
		{
			id: 'fr.world.two',
			title: 'Two',
			themeId: 'dinos',
			gameIds: ['hatching'],
			lessons: [
				{
					id: 'fr.lesson.c',
					title: 'C',
					intro: 'Intro C.',
					newChars: ['d'],
					words: [],
					mix: { drills: 1, words: 1, phrases: 0 },
					unlocks: [],
					groupCount: 5,
					targetLength: 20,
					groupLength: [2, 4]
				}
			]
		}
	]
};

function variant(change: (raw: Raw) => void): unknown {
	const raw = clone(BASE);
	change(raw);
	return raw;
}

function lessonOf(raw: Raw, world: number, lesson: number): Record<string, unknown> {
	return raw.worlds[world]?.lessons[lesson] as Record<string, unknown>;
}

describe('parseProgression', () => {
	it('accepts a valid progression and returns its content', () => {
		expect(parseProgression(clone(BASE))).toEqual(BASE);
	});

	it('does not keep a reference to the input', () => {
		const raw = clone(BASE);
		const parsed = parseProgression(raw);
		lessonOf(raw, 0, 0)['newChars'] = [];
		expect(parsed.worlds[0]?.lessons[0]?.newChars).toEqual(['f', 'j']);
	});

	it('normalizes new characters and words to NFC', () => {
		const parsed = parseProgression(
			variant((raw) => {
				lessonOf(raw, 0, 1)['newChars'] = ['é', ' '];
				lessonOf(raw, 0, 1)['words'] = ['fé'];
			})
		);
		expect(parsed.worlds[0]?.lessons[1]?.newChars).toEqual(['é', ' ']);
		expect(parsed.worlds[0]?.lessons[1]?.words).toEqual(['fé']);
	});

	it('accepts words made of characters introduced by the same lesson', () => {
		expect(() => parseProgression(clone(BASE))).not.toThrow();
	});

	it('accepts a word made of capitals once capitals are unlocked', () => {
		const parsed = parseProgression(
			variant((raw) => {
				lessonOf(raw, 1, 0)['unlocks'] = ['uppercase'];
				lessonOf(raw, 1, 0)['words'] = ['Fed'];
			})
		);
		expect(parsed.worlds[1]?.lessons[0]?.words).toEqual(['Fed']);
	});

	it('rejects a capital in a word before capitals are unlocked', () => {
		expect(() =>
			parseProgression(
				variant((raw) => {
					lessonOf(raw, 1, 0)['words'] = ['Fed'];
				})
			)
		).toThrow(/"F".*not learned/);
	});

	it('accepts a lesson without new characters once something is known', () => {
		expect(() =>
			parseProgression(
				variant((raw) => {
					lessonOf(raw, 1, 0)['newChars'] = [];
				})
			)
		).not.toThrow();
	});

	it('accepts a minimum count of new characters that needs every group of a lesson', () => {
		const parsed = parseProgression(variant((raw) => (raw.rules['newCharMinCount'] = 5)));
		expect(parsed.rules.newCharMinCount).toBe(5);
	});

	it('reads the window of recent keystrokes per character, down to a single keystroke', () => {
		expect(parseProgression(BASE).rules.recentCharWindow).toBe(30);
		const narrow = parseProgression(variant((raw) => (raw.rules['recentCharWindow'] = 1)));
		expect(narrow.rules.recentCharWindow).toBe(1);
	});

	it('reads the optional rules of the hand guide, absent by default', () => {
		expect(parseProgression(BASE).rules.handGuide).toBeUndefined();
		const parsed = parseProgression(
			variant(
				(raw) =>
					(raw.rules['handGuide'] = { everyKeyUntil: 4, newKeysUntil: 15, hesitationMs: 2500 })
			)
		);
		expect(parsed.rules.handGuide).toEqual({
			everyKeyUntil: 4,
			newKeysUntil: 15,
			hesitationMs: 2500
		});
	});

	it('reads the optional wait of the hand that follows the time of the child (P-07)', () => {
		const handGuide = {
			everyKeyUntil: 2,
			newKeysUntil: 39,
			hesitationMs: 3000,
			hesitationFactor: 2,
			hesitationMinKeys: 5,
			hesitationMinCorrect: 10
		};
		const parsed = parseProgression(variant((raw) => (raw.rules['handGuide'] = handGuide)));
		expect(parsed.rules.handGuide).toEqual(handGuide);
		const fractional = parseProgression(
			variant((raw) => (raw.rules['handGuide'] = { ...handGuide, hesitationFactor: 1.5 }))
		);
		expect(fractional.rules.handGuide?.hesitationFactor).toBe(1.5);
	});

	it('reads the instruction of a lesson for one platform, absent by default (P-09)', () => {
		expect(parseProgression(BASE).worlds[0]?.lessons[0]).not.toHaveProperty('introByPlatform');
		const parsed = parseProgression(
			variant((raw) => (lessonOf(raw, 0, 0)['introByPlatform'] = { mac: 'Intro A, Mac.' }))
		);
		expect(parsed.worlds[0]?.lessons[0]?.introByPlatform).toEqual({ mac: 'Intro A, Mac.' });
		const both = parseProgression(
			variant(
				(raw) =>
					(lessonOf(raw, 0, 0)['introByPlatform'] = { pc: 'Intro A, PC.', mac: 'Intro A, Mac.' })
			)
		);
		expect(both.worlds[0]?.lessons[0]?.introByPlatform).toEqual({
			pc: 'Intro A, PC.',
			mac: 'Intro A, Mac.'
		});
	});

	it('reads the optional length slack, absent by default', () => {
		expect(parseProgression(BASE).rules.lengthSlack).toBeUndefined();
		const slack = parseProgression(variant((raw) => (raw.rules['lengthSlack'] = 12)));
		expect(slack.rules.lengthSlack).toBe(12);
	});

	it('reads the optional period of the story phrases, absent by default', () => {
		expect(parseProgression(BASE).rules.storyPhraseEvery).toBeUndefined();
		const every = parseProgression(variant((raw) => (raw.rules['storyPhraseEvery'] = 2)));
		expect(every.rules.storyPhraseEvery).toBe(2);
	});

	it.each([
		['zero', 0, /rules\.storyPhraseEvery.*at least 1/],
		['a fraction', 1.5, /rules\.storyPhraseEvery.*integer/],
		['a string', '2', /rules\.storyPhraseEvery/]
	])('rejects a period of the story phrases that is %s', (_name, value, message) => {
		expect(() =>
			parseProgression(variant((raw) => (raw.rules['storyPhraseEvery'] = value)))
		).toThrow(message);
	});

	it('reads the optional length of a group of text, absent by default', () => {
		expect(parseProgression(BASE).rules.textGroupLength).toBeUndefined();
		const length = parseProgression(variant((raw) => (raw.rules['textGroupLength'] = 24)));
		expect(length.rules.textGroupLength).toBe(24);
	});

	it.each([
		['zero', 0],
		['a fraction', 2.5],
		['a string', '24']
	])('rejects a length of a group of text that is %s', (_name, value) => {
		expect(() =>
			parseProgression(variant((raw) => (raw.rules['textGroupLength'] = value)))
		).toThrow(/rules\.textGroupLength/);
	});

	it('accepts Enter as the new character of a lesson, then counts it as learned', () => {
		const progression = parseProgression(
			variant((raw) => (lessonOf(raw, 1, 0)['newChars'] = ['\n']))
		);
		expect(findLesson(progression, 'fr.lesson.c')?.newChars).toEqual(['\n']);
		expect(learnedChars(progression, 'fr.lesson.c')).toContain('\n');
		expect(learnedChars(progression, 'fr.lesson.b')).not.toContain('\n');
	});

	it('does not count Enter as a key that can fill a suite', () => {
		expect(() =>
			parseProgression(
				variant((raw) => {
					lessonOf(raw, 0, 0)['newChars'] = ['f', '\n'];
					lessonOf(raw, 0, 0)['groupLength'] = [3, 4];
				})
			)
		).toThrow(/lessons\[0\]\.groupLength.*single known character/);
	});

	it('reads the optional thresholds of the keys that fade, absent by default', () => {
		const fade = {
			acquiredMinAttempts: 20,
			acquiredMaxErrorRate: 0.1,
			fragileMinAttempts: 5,
			fragileMinErrorRate: 0.2
		};
		expect(parseProgression(BASE).rules.keyboardFade).toBeUndefined();
		const parsed = parseProgression(variant((raw) => (raw.rules['keyboardFade'] = fade)));
		expect(parsed.rules.keyboardFade).toEqual(fade);
	});

	it.each([
		['not an object', 3, /rules\.keyboardFade/],
		[
			'missing a threshold',
			{ acquiredMinAttempts: 20 },
			/rules\.keyboardFade\.acquiredMaxErrorRate/
		],
		[
			'holding an unknown threshold',
			{
				acquiredMinAttempts: 20,
				acquiredMaxErrorRate: 0.1,
				fragileMinAttempts: 5,
				fragileMinErrorRate: 0.2,
				speed: 3
			},
			/rules\.keyboardFade\.speed/
		],
		[
			'asking no keystroke at all',
			{
				acquiredMinAttempts: 0,
				acquiredMaxErrorRate: 0.1,
				fragileMinAttempts: 5,
				fragileMinErrorRate: 0.2
			},
			/rules\.keyboardFade\.acquiredMinAttempts.*at least 1/
		],
		[
			'with an error rate above 1',
			{
				acquiredMinAttempts: 20,
				acquiredMaxErrorRate: 10,
				fragileMinAttempts: 5,
				fragileMinErrorRate: 0.2
			},
			/rules\.keyboardFade\.acquiredMaxErrorRate.*between 0 and 1/
		]
	])('rejects thresholds of the keys that fade %s', (_name, value, message) => {
		expect(() => parseProgression(variant((raw) => (raw.rules['keyboardFade'] = value)))).toThrow(
			message
		);
	});

	it('rejects story phrases when the warm-up can fill every group of a lesson', () => {
		expect(() =>
			parseProgression(
				variant((raw) => {
					raw.rules['newCharMinCount'] = 5;
					raw.rules['storyPhraseEvery'] = 2;
				})
			)
		).toThrow(/lessons\[0\]\.groupCount: expected more than 5 groups.*storyPhraseEvery/);
		expect(() =>
			parseProgression(
				variant((raw) => {
					raw.rules['newCharMinCount'] = 4;
					raw.rules['storyPhraseEvery'] = 2;
				})
			)
		).not.toThrow();
	});

	it('reads a warm-up written by hand, normalized, absent by default', () => {
		expect(findLesson(parseProgression(BASE), 'fr.lesson.c')?.warmUp).toBeUndefined();
		const parsed = parseProgression(
			variant((raw) => {
				raw.rules['newCharMinCount'] = 3;
				lessonOf(raw, 1, 0)['warmUp'] = ['d d', 'fd', 'de'];
			})
		);
		expect(findLesson(parsed, 'fr.lesson.c')?.warmUp).toEqual(['d d', 'fd', 'de']);
	});

	it('accepts groups longer than a suite in a warm-up written by hand: a mark in its place', () => {
		const parsed = parseProgression(
			variant((raw) => {
				raw.rules['newCharMinCount'] = 3;
				lessonOf(raw, 1, 0)['warmUp'] = ['fe de', 'de fe de', 'fd'];
			})
		);
		expect(findLesson(parsed, 'fr.lesson.c')?.warmUp).toEqual(['fe de', 'de fe de', 'fd']);
	});

	it('asks a warm-up written by hand its own minimum when the rules have one', () => {
		const withMinimum = (writtenWarmUpMinCount: number | undefined) =>
			variant((raw) => {
				raw.rules['newCharMinCount'] = 4;
				if (writtenWarmUpMinCount !== undefined) {
					raw.rules['writtenWarmUpMinCount'] = writtenWarmUpMinCount;
				}
				lessonOf(raw, 1, 0)['warmUp'] = ['fe de', 'fd'];
			});
		expect(() => parseProgression(withMinimum(undefined))).toThrow(
			/"d" at least 4 times \(rules\.newCharMinCount\)/
		);
		expect(() => parseProgression(withMinimum(3))).toThrow(
			/"d" at least 3 times \(rules\.writtenWarmUpMinCount\)/
		);
		expect(() => parseProgression(withMinimum(2))).not.toThrow();
	});

	describe('reserve of a warm-up written by hand', () => {
		const withReserve = (reserve: unknown, change: (raw: Raw) => void = () => {}) =>
			variant((raw) => {
				raw.rules['newCharMinCount'] = 2;
				lessonOf(raw, 1, 0)['warmUp'] = ['fe de', 'fd'];
				lessonOf(raw, 1, 0)['warmUpReserve'] = reserve;
				change(raw);
			});

		it('reads the alternatives of each group and whether the first one stays first', () => {
			expect(findLesson(parseProgression(BASE), 'fr.lesson.c')?.warmUpReserve).toBeUndefined();
			const alternatives = [['de fe', 'je de'], ['df']];
			const parsed = parseProgression(withReserve({ alternatives, keepFirst: true }));
			expect(findLesson(parsed, 'fr.lesson.c')?.warmUpReserve).toEqual({
				alternatives,
				keepFirst: true
			});
			const orderOnly = parseProgression(withReserve({}));
			expect(findLesson(orderOnly, 'fr.lesson.c')?.warmUpReserve).toEqual({});
			const noFirst = parseProgression(withReserve({ keepFirst: false }));
			expect(findLesson(noFirst, 'fr.lesson.c')?.warmUpReserve).toEqual({});
		});

		it.each([
			['an unknown property', { groups: [] }, /warmUpReserve\.groups: unknown/],
			['a first place kept that is not yes or no', { keepFirst: 1 }, /keepFirst/],
			['lists that are not one for each group', { alternatives: [['de fe']] }, /expected 2 lists/],
			['a group not learned yet', { alternatives: [['ke de'], []] }, /"k" is not learned/],
			['a group shorter than a group of the lesson', { alternatives: [['d'], []] }, /2 to 20/],
			['a group written twice', { alternatives: [['fd'], []] }, /duplicate group "fd"/],
			['the same alternative twice', { alternatives: [['de fe'], ['de fe']] }, /duplicate group/],
			[
				'a draw that asks a new character too few times',
				{ alternatives: [['fe je'], []] },
				/"d" at least 2 times whatever the draw \(rules\.newCharMinCount\)/
			]
		])('rejects %s', (_name, reserve, message) => {
			expect(() => parseProgression(withReserve(reserve))).toThrow(message);
		});

		it('rejects a reserve without a warm-up, and a warm-up that writes a group twice', () => {
			expect(() =>
				parseProgression(variant((raw) => (lessonOf(raw, 1, 0)['warmUpReserve'] = {})))
			).toThrow(/only a warm-up written by hand has a reserve/);
			expect(() =>
				parseProgression(
					withReserve({}, (raw) => (lessonOf(raw, 1, 0)['warmUp'] = ['fd', 'fe de', 'fd']))
				)
			).toThrow(/"fd" is written twice/);
		});

		it('follows the minimum of the warm-ups written by hand when the rules have one', () => {
			const reserve = { alternatives: [['fe je'], []] };
			const lower = withReserve(reserve, (raw) => (raw.rules['writtenWarmUpMinCount'] = 1));
			expect(() => parseProgression(lower)).not.toThrow();
		});

		it('keeps every draw within the slack of the rules around the warm-up as written', () => {
			const withSlack = (slack: number | undefined, alternative: string) =>
				withReserve({ alternatives: [[alternative], []] }, (raw) => {
					if (slack !== undefined) raw.rules['warmUpReserveSlack'] = slack;
				});
			expect(() => parseProgression(withSlack(undefined, 'de fe de fe de'))).not.toThrow();
			expect(() => parseProgression(withSlack(3, 'de fe de'))).not.toThrow();
			expect(() => parseProgression(withSlack(2, 'de fe de'))).toThrow(
				/7 to 10 characters, more than 2 away from the 7 written \(rules\.warmUpReserveSlack\)/
			);
			expect(() => parseProgression(withSlack(1, 'de'))).toThrow(/4 to 7 characters/);
			expect(() =>
				parseProgression(variant((raw) => (raw.rules['warmUpReserveSlack'] = -1)))
			).toThrow(/warmUpReserveSlack/);
		});

		it('asks every alternative as many capitals as its group, where capitals are unlocked', () => {
			const withCapitals = (alternative: string) =>
				variant((raw) => {
					lessonOf(raw, 1, 0)['newChars'] = [];
					lessonOf(raw, 1, 0)['unlocks'] = ['uppercase'];
					lessonOf(raw, 1, 0)['warmUp'] = ['Fe Je', 'Je'];
					lessonOf(raw, 1, 0)['warmUpReserve'] = { alternatives: [[alternative], []] };
				});
			expect(() => parseProgression(withCapitals('Je Fe'))).not.toThrow();
			expect(() => parseProgression(withCapitals('Je fe'))).toThrow(
				/at least as many capitals as "Fe Je"/
			);
		});
	});

	it('accepts a warm-up written by hand on a lesson that unlocks capitals', () => {
		const withCapitals = (warmUp: string[]) =>
			variant((raw) => {
				raw.rules['storyPhraseEvery'] = 2;
				lessonOf(raw, 1, 0)['newChars'] = [];
				lessonOf(raw, 1, 0)['unlocks'] = ['uppercase'];
				lessonOf(raw, 1, 0)['warmUp'] = warmUp;
			});
		const parsed = parseProgression(withCapitals(['Fe', 'Je', 'Fe Je']));
		expect(findLesson(parsed, 'fr.lesson.c')?.warmUp).toEqual(['Fe', 'Je', 'Fe Je']);
		// Its groups count like those of any warm-up: one is left for the story phrase.
		expect(() => parseProgression(withCapitals(['Fe', 'Je', 'Fe', 'Je', 'Fe']))).toThrow(
			/lessons\[0\]\.groupCount: expected more than 5 groups/
		);
	});

	it.each([
		['words for the warm-up', 'wordWarmUp', { minWords: 2, maxWordLength: 6 }],
		[
			'words near the best ones for the warm-up',
			'wordWarmUp',
			{ minWords: 1, maxWordLength: 7, scoreShare: 0.6 }
		],
		['a minimum of its own for a warm-up written by hand', 'writtenWarmUpMinCount', 2],
		['a slack for the draws of a reserve', 'warmUpReserveSlack', 5],
		['shapes of suites', 'drillPatterns', { vowels: ['a', 'e'], shapes: ['CV', 'CV DV'] }],
		['a number of words without suites', 'suiteFreeMinWords', 40],
		['a minimum of capitals', 'uppercaseMinCount', 10],
		[
			'a review of weak characters',
			'weakChars',
			{ minCount: 4, maxChars: 2, minAttempts: 5, minErrorRate: 0.2 }
		],
		[
			'words near the best ones for the review',
			'weakChars',
			{ minCount: 4, maxChars: 2, minAttempts: 5, minErrorRate: 0.2, scoreShare: 0.4 }
		],
		['the rare keys brought back once a day', 'rareChars', { maxAttempts: 20, maxGroups: 2 }],
		['early phrases drawn less often', 'earlyPhrases', { worlds: 1, fromWorld: 4, weight: 0.2 }],
		[
			'words that hide',
			'hiddenWords',
			{
				fromWorld: 2,
				minPlays: 1,
				minLength: 3,
				maxLength: 6,
				maxPerPlay: 3,
				minAttempts: 10,
				maxErrorRate: 0.1
			}
		],
		['a mark that ends a sentence', 'phraseEnd', '.']
	])('reads %s, absent by default', (_name, rule, value) => {
		expect(parseProgression(BASE).rules).not.toHaveProperty(rule);
		const parsed = parseProgression(variant((raw) => (raw.rules[rule] = value)));
		expect(parsed.rules).toHaveProperty(rule, value);
	});

	it.each([
		['no word for a warm-up', 'wordWarmUp', { minWords: 0, maxWordLength: 6 }, /minWords/],
		['words of no length', 'wordWarmUp', { minWords: 1, maxWordLength: 0 }, /maxWordLength/],
		['an unknown warm-up rule', 'wordWarmUp', { minWords: 1, maxWordLength: 6, x: 1 }, /unknown/],
		[
			'a share of the best score that keeps no word',
			'wordWarmUp',
			{ minWords: 1, maxWordLength: 6, scoreShare: 0 },
			/scoreShare/
		],
		[
			'a share of the best score above 1',
			'wordWarmUp',
			{ minWords: 1, maxWordLength: 6, scoreShare: 1.5 },
			/scoreShare/
		],
		['a shape with another letter', 'drillPatterns', { vowels: [], shapes: ['CX'] }, /shapes\[0\]/],
		['a shape with a space at an edge', 'drillPatterns', { vowels: [], shapes: ['C '] }, /shapes/],
		['the same shape twice', 'drillPatterns', { vowels: [], shapes: ['CD', 'CD'] }, /duplicate/],
		['no shape', 'drillPatterns', { vowels: ['a'], shapes: [] }, /at least one shape/],
		['the same vowel twice', 'drillPatterns', { vowels: ['a', 'a'], shapes: ['CV'] }, /duplicate/],
		['a vowel of two letters', 'drillPatterns', { vowels: ['ae'], shapes: ['CV'] }, /vowels\[0\]/],
		['a warm-up written by hand that asks nothing', 'writtenWarmUpMinCount', 0, /writtenWarmUp/],
		['no word without suites', 'suiteFreeMinWords', 0, /suiteFreeMinWords/],
		['a negative minimum of capitals', 'uppercaseMinCount', -1, /uppercaseMinCount/],
		[
			'a review that asks nothing',
			'weakChars',
			{ minCount: 0, maxChars: 2, minAttempts: 5, minErrorRate: 0.2 },
			/minCount/
		],
		[
			'a review of no character',
			'weakChars',
			{ minCount: 4, maxChars: 0, minAttempts: 5, minErrorRate: 0.2 },
			/maxChars/
		],
		[
			'an error rate above 1',
			'weakChars',
			{ minCount: 4, maxChars: 2, minAttempts: 5, minErrorRate: 2 },
			/minErrorRate/
		],
		[
			'a review whose share of the best score keeps no word',
			'weakChars',
			{ minCount: 4, maxChars: 2, minAttempts: 5, minErrorRate: 0.2, scoreShare: 0 },
			/scoreShare/
		],
		['rare keys that no key can be', 'rareChars', { maxAttempts: 0, maxGroups: 2 }, /maxAttempts/],
		['no group for the rare keys', 'rareChars', { maxAttempts: 20, maxGroups: 0 }, /maxGroups/],
		['early phrases never drawn', 'earlyPhrases', { worlds: 1, fromWorld: 4, weight: 0 }, /weight/],
		[
			'early phrases rare at once',
			'earlyPhrases',
			{ worlds: 2, fromWorld: 2, weight: 1 },
			/fromWorld/
		],
		['a space to end a sentence', 'phraseEnd', ' ', /phraseEnd/],
		['two marks to end a sentence', 'phraseEnd', '..', /phraseEnd/]
	])('rejects %s', (_name, rule, value, message) => {
		expect(() => parseProgression(variant((raw) => (raw.rules[rule] = value)))).toThrow(message);
	});

	it.each([
		['at the first play', { minPlays: 0 }, /minPlays/],
		['of no possible length', { maxLength: 2 }, /maxLength/],
		['wrong more than always', { maxErrorRate: 2 }, /maxErrorRate/],
		['with an unknown rule', { x: 1 }, /unknown/]
	])('rejects words that hide %s', (_name, change, message) => {
		const value = {
			fromWorld: 2,
			minPlays: 1,
			minLength: 3,
			maxLength: 6,
			maxPerPlay: 3,
			minAttempts: 10,
			maxErrorRate: 0.1,
			...change
		};
		expect(() => parseProgression(variant((raw) => (raw.rules['hiddenWords'] = value)))).toThrow(
			message
		);
	});

	it('leaves room for a story phrase after a warm-up written by hand', () => {
		const withPhrases = (warmUp: string[]) =>
			variant((raw) => {
				raw.rules['newCharMinCount'] = 1;
				raw.rules['storyPhraseEvery'] = 2;
				lessonOf(raw, 1, 0)['warmUp'] = warmUp;
			});
		expect(() => parseProgression(withPhrases(['dd', 'fd', 'dd', 'fd']))).not.toThrow();
		expect(() => parseProgression(withPhrases(['dd', 'fd', 'dd', 'fd', 'dd']))).toThrow(
			/lessons\[0\]\.groupCount: expected more than 5 groups/
		);
	});

	it.each([
		['on a lesson without new characters', [], ['f'], /only a lesson with new characters/],
		['that is empty', ['d'], [], /expected at least one group/],
		['with a character not learned yet', ['d'], ['dk'], /warmUp\[0\].*"k" is not learned/],
		['longer than a whole exercise', ['d'], ['ddfdd fddfd dfddf ddfdd'], /warmUp\[0\].*2 to 20/],
		['shorter than a group of the lesson', ['d'], ['d', 'dd', 'fd'], /warmUp\[0\].*2 to 20/],
		['with the same group twice in a row', ['d'], ['d d', 'd d', 'df'], /warmUp\[1\].*twice/],
		['asking a new character too few times', ['d'], ['dd', 'fe'], /"d" at least 3 times/],
		['with more groups than the lesson', ['d'], ['dd', 'fd', 'dd', 'fd', 'dd', 'fd'], /at most 5/]
	])('rejects a warm-up %s', (_name, newChars, warmUp, message) => {
		expect(() =>
			parseProgression(
				variant((raw) => {
					raw.rules['newCharMinCount'] = 3;
					lessonOf(raw, 1, 0)['newChars'] = newChars;
					lessonOf(raw, 1, 0)['warmUp'] = warmUp;
				})
			)
		).toThrow(message);
	});

	it('reads the repairs of a lesson, absent by default', () => {
		expect(findLesson(parseProgression(BASE), 'fr.lesson.c')?.repair).toBeUndefined();
		const parsed = parseProgression(
			variant((raw) => {
				lessonOf(raw, 1, 0)['repair'] = { share: 0.5, maxPending: 2 };
			})
		);
		expect(findLesson(parsed, 'fr.lesson.c')?.repair).toEqual({ share: 0.5, maxPending: 2 });
	});

	it.each([
		['that is not an object', 2, /repair: expected an object/],
		['with an unknown property', { share: 1, maxPending: 1, extra: 1 }, /repair\.extra/],
		['with a share above 1', { share: 1.5, maxPending: 1 }, /repair\.share/],
		['with a negative share', { share: -0.1, maxPending: 1 }, /repair\.share/],
		['without wrong characters', { share: 1, maxPending: 0 }, /repair\.maxPending/],
		['with a fractional number of wrong characters', { share: 1, maxPending: 1.5 }, /maxPending/],
		['without a share', { maxPending: 1 }, /repair\.share/]
	])('rejects repairs %s', (_name, repair, message) => {
		expect(() =>
			parseProgression(
				variant((raw) => {
					lessonOf(raw, 1, 0)['repair'] = repair;
				})
			)
		).toThrow(message);
	});

	it('rejects repairs in groups too short to arrive begun', () => {
		expect(() =>
			parseProgression(
				variant((raw) => {
					lessonOf(raw, 1, 0)['groupLength'] = [1, 4];
					lessonOf(raw, 1, 0)['repair'] = { share: 1, maxPending: 1 };
				})
			)
		).toThrow(/repair: expected groups of at least 2/);
	});

	it('accepts any minimum count for a lesson without new characters', () => {
		expect(() =>
			parseProgression(
				variant((raw) => {
					raw.rules['newCharMinCount'] = 5;
					lessonOf(raw, 1, 0)['newChars'] = [];
					lessonOf(raw, 1, 0)['groupCount'] = 2;
				})
			)
		).not.toThrow();
	});

	it('accepts a single known character when one warm-up group reaches the minimum count', () => {
		expect(() =>
			parseProgression(
				variant((raw) => {
					raw.rules['newCharMinCount'] = 2;
					lessonOf(raw, 0, 0)['newChars'] = ['f'];
					lessonOf(raw, 0, 0)['words'] = ['f'];
					lessonOf(raw, 0, 0)['groupLength'] = [2, 2];
					lessonOf(raw, 0, 1)['newChars'] = ['j', 'e', ' '];
				})
			)
		).not.toThrow();
	});

	const invalid: [string, (raw: Raw) => void, RegExp][] = [
		['unknown schema version', (raw) => (raw['schemaVersion'] = 2), /progression\.schemaVersion/],
		['unknown root property', (raw) => (raw['extra'] = 1), /progression\.extra: unknown property/],
		['malformed progression id', (raw) => (raw['id'] = 'fr-progression-test'), /progression\.id/],
		['progression id of another type', (raw) => (raw['id'] = 'fr.world.test'), /progression\.id/],
		[
			'progression id of another language',
			(raw) => (raw['id'] = 'en.progression.test'),
			/progression\.id.*"fr"/
		],
		['invalid locale', (raw) => (raw['locale'] = 'not a locale'), /progression\.locale/],
		['empty layout list', (raw) => (raw['layoutIds'] = []), /progression\.layoutIds/],
		[
			'malformed layout id',
			(raw) => (raw['layoutIds'] = ['AZERTY']),
			/progression\.layoutIds\[0\]/
		],
		[
			'duplicate layout id',
			(raw) => (raw['layoutIds'] = ['fr-fr-azerty-pc', 'fr-fr-azerty-pc']),
			/progression\.layoutIds\[1\]/
		],
		[
			'unlock accuracy above 100',
			(raw) => (raw.rules['unlockAccuracy'] = 101),
			/progression\.rules\.unlockAccuracy/
		],
		[
			'negative unlock accuracy',
			(raw) => (raw.rules['unlockAccuracy'] = -1),
			/progression\.rules\.unlockAccuracy/
		],
		[
			'unlock accuracy that is not a number',
			(raw) => (raw.rules['unlockAccuracy'] = '80'),
			/progression\.rules\.unlockAccuracy/
		],
		[
			'two star thresholds',
			(raw) => (raw.rules['starThresholds'] = [80, 90]),
			/progression\.rules\.starThresholds/
		],
		[
			'descending star thresholds',
			(raw) => (raw.rules['starThresholds'] = [90, 80, 97]),
			/progression\.rules\.starThresholds\[1\].*ascending/
		],
		[
			'equal star thresholds',
			(raw) => (raw.rules['starThresholds'] = [80, 90, 90]),
			/progression\.rules\.starThresholds\[2\]/
		],
		[
			'star threshold above 100',
			(raw) => (raw.rules['starThresholds'] = [80, 90, 101]),
			/progression\.rules\.starThresholds\[2\]/
		],
		[
			'negative star threshold',
			(raw) => (raw.rules['starThresholds'] = [-1, 90, 97]),
			/progression\.rules\.starThresholds\[0\]/
		],
		[
			'new character weight above 1',
			(raw) => (raw.rules['newCharWeight'] = 1.5),
			/progression\.rules\.newCharWeight/
		],
		[
			'negative new character weight',
			(raw) => (raw.rules['newCharWeight'] = -0.1),
			/progression\.rules\.newCharWeight/
		],
		[
			'unknown rule',
			(raw) => (raw.rules['maxSpeed'] = 30),
			/progression\.rules\.maxSpeed: unknown property/
		],
		[
			'negative minimum count of new characters',
			(raw) => (raw.rules['newCharMinCount'] = -1),
			/progression\.rules\.newCharMinCount/
		],
		[
			'fractional minimum count of new characters',
			(raw) => (raw.rules['newCharMinCount'] = 2.5),
			/progression\.rules\.newCharMinCount.*integer/
		],
		[
			'minimum count of new characters that is not a number',
			(raw) => (raw.rules['newCharMinCount'] = '5'),
			/progression\.rules\.newCharMinCount/
		],
		[
			'missing minimum count of new characters',
			(raw) => delete raw.rules['newCharMinCount'],
			/progression\.rules\.newCharMinCount/
		],
		[
			'hand guide that shows new keys for fewer lessons than every key',
			(raw) => (raw.rules['handGuide'] = { everyKeyUntil: 5, newKeysUntil: 4 }),
			/progression.rules.handGuide.newKeysUntil/
		],
		[
			'hand guide with an unknown property',
			(raw) => (raw.rules['handGuide'] = { everyKeyUntil: 1, newKeysUntil: 2, speed: 3 }),
			/progression.rules.handGuide.speed: unknown property/
		],
		[
			'a wait that follows the child without the keys it measures',
			(raw) =>
				(raw.rules['handGuide'] = {
					everyKeyUntil: 1,
					newKeysUntil: 2,
					hesitationMs: 3000,
					hesitationFactor: 2
				}),
			/progression\.rules\.handGuide\.hesitationMinKeys: .*go together/
		],
		[
			'a wait that follows the child without the shortest wait',
			(raw) =>
				(raw.rules['handGuide'] = {
					everyKeyUntil: 1,
					newKeysUntil: 2,
					hesitationFactor: 2,
					hesitationMinKeys: 5,
					hesitationMinCorrect: 10
				}),
			/progression\.rules\.handGuide\.hesitationFactor: .*hesitationMs/
		],
		[
			'a factor of the time of the child under 1',
			(raw) =>
				(raw.rules['handGuide'] = {
					everyKeyUntil: 1,
					newKeysUntil: 2,
					hesitationMs: 3000,
					hesitationFactor: 0.5,
					hesitationMinKeys: 5,
					hesitationMinCorrect: 10
				}),
			/progression\.rules\.handGuide\.hesitationFactor: .*at least 1/
		],
		[
			'a factor of the time of the child that is not a number',
			(raw) =>
				(raw.rules['handGuide'] = {
					everyKeyUntil: 1,
					newKeysUntil: 2,
					hesitationMs: 3000,
					hesitationFactor: '2',
					hesitationMinKeys: 5,
					hesitationMinCorrect: 10
				}),
			/progression\.rules\.handGuide\.hesitationFactor/
		],
		[
			'no key to measure before the time of the child counts',
			(raw) =>
				(raw.rules['handGuide'] = {
					everyKeyUntil: 1,
					newKeysUntil: 2,
					hesitationMs: 3000,
					hesitationFactor: 2,
					hesitationMinKeys: 0,
					hesitationMinCorrect: 10
				}),
			/progression\.rules\.handGuide\.hesitationMinKeys: .*at least 1/
		],
		[
			'a fractional number of right keystrokes that measures a key',
			(raw) =>
				(raw.rules['handGuide'] = {
					everyKeyUntil: 1,
					newKeysUntil: 2,
					hesitationMs: 3000,
					hesitationFactor: 2,
					hesitationMinKeys: 5,
					hesitationMinCorrect: 2.5
				}),
			/progression\.rules\.handGuide\.hesitationMinCorrect: .*integer/
		],
		[
			'negative length slack',
			(raw) => (raw.rules['lengthSlack'] = -1),
			/progression.rules.lengthSlack.*at least 0/
		],
		[
			'fractional length slack',
			(raw) => (raw.rules['lengthSlack'] = 2.5),
			/progression.rules.lengthSlack.*integer/
		],
		[
			'a window of recent keystrokes of zero',
			(raw) => (raw.rules['recentCharWindow'] = 0),
			/progression\.rules\.recentCharWindow.*at least 1/
		],
		[
			'a fractional window of recent keystrokes',
			(raw) => (raw.rules['recentCharWindow'] = 30.5),
			/progression\.rules\.recentCharWindow.*integer/
		],
		[
			'a window of recent keystrokes that is not a number',
			(raw) => (raw.rules['recentCharWindow'] = '30'),
			/progression\.rules\.recentCharWindow/
		],
		[
			'a missing window of recent keystrokes',
			(raw) => delete raw.rules['recentCharWindow'],
			/progression\.rules\.recentCharWindow/
		],
		[
			'a minimum count of new characters that does not fit in the groups of a lesson',
			(raw) => (raw.rules['newCharMinCount'] = 6),
			/lessons\[0\]\.groupCount: expected at least 6 groups.*newCharMinCount/
		],
		[
			'a minimum count that only fits in the groups of the first lessons',
			(raw) => {
				raw.rules['newCharMinCount'] = 5;
				lessonOf(raw, 1, 0)['groupCount'] = 4;
			},
			/worlds\[1\]\.lessons\[0\]\.groupCount: expected at least 5 groups.*newCharMinCount/
		],
		[
			'a single known character whose warm-up would repeat the same group',
			(raw) => {
				raw.rules['newCharMinCount'] = 3;
				lessonOf(raw, 0, 0)['newChars'] = ['f'];
				lessonOf(raw, 0, 0)['words'] = ['f'];
				lessonOf(raw, 0, 0)['groupLength'] = [2, 2];
				lessonOf(raw, 0, 1)['newChars'] = ['j', 'e', ' '];
			},
			/lessons\[0\]\.groupCount.*identical consecutive groups/
		],
		['no world', (raw) => (raw.worlds = []), /progression\.worlds/],
		['world without lesson', (raw) => (raw.worlds[0]!.lessons = []), /worlds\[0\]\.lessons/],
		['duplicate world id', (raw) => (raw.worlds[1]!['id'] = 'fr.world.one'), /worlds\[1\]\.id/],
		[
			'unknown world property',
			(raw) => (raw.worlds[0]!['color'] = 'red'),
			/worlds\[0\]\.color: unknown property/
		],
		[
			'duplicate lesson id across worlds',
			(raw) => (lessonOf(raw, 1, 0)['id'] = 'fr.lesson.a'),
			/worlds\[1\]\.lessons\[0\]\.id.*duplicate/
		],
		[
			'malformed lesson id',
			(raw) => (lessonOf(raw, 0, 0)['id'] = 'fr.lesson.Bad_Id'),
			/worlds\[0\]\.lessons\[0\]\.id/
		],
		[
			'unknown lesson property',
			(raw) => (lessonOf(raw, 0, 0)['speed'] = 1),
			/lessons\[0\]\.speed: unknown property/
		],
		['empty lesson title', (raw) => (lessonOf(raw, 0, 0)['title'] = ''), /lessons\[0\]\.title/],
		[
			'an instruction for a platform no layout has',
			(raw) => (lessonOf(raw, 0, 0)['introByPlatform'] = { linux: 'Intro A.' }),
			/lessons\[0\]\.introByPlatform\.linux: unknown property/
		],
		[
			'instructions by platform that name no platform',
			(raw) => (lessonOf(raw, 0, 0)['introByPlatform'] = {}),
			/lessons\[0\]\.introByPlatform: expected an instruction for at least one platform/
		],
		[
			'an empty instruction for a platform',
			(raw) => (lessonOf(raw, 0, 0)['introByPlatform'] = { mac: '' }),
			/lessons\[0\]\.introByPlatform\.mac/
		],
		[
			'instructions by platform that are a sentence',
			(raw) => (lessonOf(raw, 0, 0)['introByPlatform'] = 'Intro A.'),
			/lessons\[0\]\.introByPlatform: expected an object/
		],
		[
			'new character made of two characters',
			(raw) => (lessonOf(raw, 0, 0)['newChars'] = ['fj', 'd']),
			/lessons\[0\]\.newChars\[0\].*exactly one/
		],
		[
			'empty new character',
			(raw) => (lessonOf(raw, 0, 0)['newChars'] = ['', 'd']),
			/lessons\[0\]\.newChars\[0\]/
		],
		[
			'tab as new character',
			(raw) => (lessonOf(raw, 0, 0)['newChars'] = ['\t', 'd']),
			/lessons\[0\]\.newChars\[0\].*printable/
		],
		[
			'new character that is not a string',
			(raw) => (lessonOf(raw, 0, 0)['newChars'] = [1, 'd']),
			/lessons\[0\]\.newChars\[0\]/
		],
		[
			'new character repeated inside a lesson',
			(raw) => (lessonOf(raw, 0, 0)['newChars'] = ['f', 'f']),
			/lessons\[0\]\.newChars\[1\].*already introduced/
		],
		[
			'new character introduced twice in the progression',
			(raw) => (lessonOf(raw, 1, 0)['newChars'] = ['j']),
			/worlds\[1\]\.lessons\[0\]\.newChars\[0\].*already introduced/
		],
		[
			'new character equal to an earlier one after normalization',
			(raw) => (lessonOf(raw, 0, 1)['newChars'] = ['é', 'é']),
			/lessons\[1\]\.newChars\[1\].*already introduced/
		],
		[
			'word using a character that is not learned yet',
			(raw) => (lessonOf(raw, 0, 0)['words'] = ['fe']),
			/lessons\[0\]\.words\[0\].*"e".*not learned/
		],
		[
			'word using a character of a later lesson',
			(raw) => (lessonOf(raw, 0, 1)['words'] = ['fe', 'fd']),
			/lessons\[1\]\.words\[1\].*"d"/
		],
		[
			'word starting with a space',
			(raw) => (lessonOf(raw, 0, 1)['words'] = [' fe']),
			/lessons\[1\]\.words\[0\].*space/
		],
		[
			'word ending with a space',
			(raw) => (lessonOf(raw, 0, 1)['words'] = ['fe ']),
			/lessons\[1\]\.words\[0\].*space/
		],
		[
			'word with two spaces in a row',
			(raw) => (lessonOf(raw, 0, 1)['words'] = ['f  e']),
			/lessons\[1\]\.words\[0\].*two spaces/
		],
		[
			'word with three identical characters in a row',
			(raw) => (lessonOf(raw, 0, 1)['words'] = ['feee']),
			/lessons\[1\]\.words\[0\].*three times/
		],
		[
			'duplicate word',
			(raw) => (lessonOf(raw, 0, 1)['words'] = ['fe', 'fe']),
			/lessons\[1\]\.words\[1\].*duplicate/
		],
		['empty word', (raw) => (lessonOf(raw, 0, 1)['words'] = ['']), /lessons\[1\]\.words\[0\]/],
		['words that are not a list', (raw) => (lessonOf(raw, 0, 0)['words'] = 'fj'), /\.words/],
		['zero group', (raw) => (lessonOf(raw, 0, 0)['groupCount'] = 0), /lessons\[0\]\.groupCount/],
		[
			'fractional group count',
			(raw) => (lessonOf(raw, 0, 0)['groupCount'] = 2.5),
			/lessons\[0\]\.groupCount/
		],
		[
			'minimum length of zero',
			(raw) => (lessonOf(raw, 0, 0)['groupLength'] = [0, 3]),
			/lessons\[0\]\.groupLength\[0\]/
		],
		[
			'maximum length below the minimum',
			(raw) => (lessonOf(raw, 0, 0)['groupLength'] = [4, 3]),
			/lessons\[0\]\.groupLength\[1\]/
		],
		[
			'group length with a single bound',
			(raw) => (lessonOf(raw, 0, 0)['groupLength'] = [3]),
			/lessons\[0\]\.groupLength/
		],
		[
			'space introduced with groups shorter than 3',
			(raw) => (lessonOf(raw, 0, 1)['groupLength'] = [2, 4]),
			/lessons\[1\]\.groupLength.*space/
		],
		[
			'more new characters than groups',
			(raw) => (lessonOf(raw, 0, 0)['groupCount'] = 1),
			/lessons\[0\]\.groupCount/
		],
		[
			'a single known character with groups longer than 2',
			(raw) => {
				lessonOf(raw, 0, 0)['newChars'] = ['f'];
				lessonOf(raw, 0, 1)['newChars'] = [' '];
				lessonOf(raw, 0, 1)['words'] = [];
				lessonOf(raw, 1, 0)['newChars'] = [];
				lessonOf(raw, 0, 0)['groupLength'] = [2, 3];
			},
			/lessons\[0\]\.groupLength/
		],
		[
			'negative weak character boost',
			(raw) => (raw.rules['weakCharBoost'] = -1),
			/progression\.rules\.weakCharBoost/
		],
		[
			'missing weak character boost',
			(raw) => delete raw.rules['weakCharBoost'],
			/progression\.rules\.weakCharBoost/
		],
		[
			'theme boost that is not a number',
			(raw) => (raw.rules['themeBoost'] = '2'),
			/progression\.rules\.themeBoost/
		],
		[
			'negative theme boost',
			(raw) => (raw.rules['themeBoost'] = -0.5),
			/progression\.rules\.themeBoost/
		],
		[
			'mix without phrases',
			(raw) => (lessonOf(raw, 0, 0)['mix'] = { drills: 1, words: 1 }),
			/lessons\[0\]\.mix\.phrases/
		],
		[
			'mix with a negative weight',
			(raw) => (lessonOf(raw, 0, 0)['mix'] = { drills: -1, words: 1, phrases: 0 }),
			/lessons\[0\]\.mix\.drills/
		],
		[
			'mix with only zero weights',
			(raw) => (lessonOf(raw, 0, 0)['mix'] = { drills: 0, words: 0, phrases: 0 }),
			/lessons\[0\]\.mix.*positive/
		],
		[
			'mix with an unknown kind',
			(raw) => (lessonOf(raw, 0, 0)['mix'] = { drills: 1, words: 1, phrases: 0, songs: 1 }),
			/lessons\[0\]\.mix\.songs: unknown property/
		],
		[
			'unknown unlock',
			(raw) => (lessonOf(raw, 0, 0)['unlocks'] = ['digits']),
			/lessons\[0\]\.unlocks\[0\]/
		],
		[
			'duplicate unlock',
			(raw) => (lessonOf(raw, 0, 0)['unlocks'] = ['uppercase', 'uppercase']),
			/lessons\[0\]\.unlocks\[1\].*duplicate/
		],
		[
			'unlocks that are not a list',
			(raw) => (lessonOf(raw, 0, 0)['unlocks'] = 'uppercase'),
			/lessons\[0\]\.unlocks/
		],
		[
			'target length of zero',
			(raw) => (lessonOf(raw, 0, 0)['targetLength'] = 0),
			/lessons\[0\]\.targetLength/
		],
		[
			'fractional target length',
			(raw) => (lessonOf(raw, 0, 0)['targetLength'] = 10.5),
			/lessons\[0\]\.targetLength/
		],
		[
			'missing target length',
			(raw) => delete lessonOf(raw, 0, 0)['targetLength'],
			/lessons\[0\]\.targetLength/
		],
		['no game in a world', (raw) => (raw.worlds[0]!['gameIds'] = []), /worlds\[0\]\.gameIds/],
		['missing game list', (raw) => delete raw.worlds[0]!['gameIds'], /worlds\[0\]\.gameIds/],
		[
			'game id with a capital letter',
			(raw) => (raw.worlds[0]!['gameIds'] = ['Hatching']),
			/worlds\[0\]\.gameIds\[0\]/
		],
		[
			'game id with an underscore',
			(raw) => (raw.worlds[0]!['gameIds'] = ['space_rocket']),
			/worlds\[0\]\.gameIds\[0\]/
		],
		[
			'duplicate game id',
			(raw) => (raw.worlds[0]!['gameIds'] = ['hatching', 'hatching']),
			/worlds\[0\]\.gameIds\[1\].*duplicate/
		],
		[
			'more new characters than the longest group',
			(raw) => {
				lessonOf(raw, 1, 0)['newChars'] = ['d', 'k', 's', 'l', 'q'];
				lessonOf(raw, 1, 0)['groupLength'] = [2, 4];
			},
			/worlds\[1\]\.lessons\[0\]\.groupLength.*new characters/
		],
		[
			'a capital introduced as a new character once capitals are unlocked',
			(raw) => {
				lessonOf(raw, 0, 1)['unlocks'] = ['uppercase'];
				lessonOf(raw, 1, 0)['newChars'] = ['F'];
			},
			/worlds\[1\]\.lessons\[0\]\.newChars\[0\].*already introduced/
		],
		[
			'no typable character at all',
			(raw) => {
				lessonOf(raw, 0, 0)['newChars'] = [];
				lessonOf(raw, 0, 0)['words'] = [];
			},
			/lessons\[0\]\.newChars.*no typable/
		]
	];

	it.each(invalid)('rejects %s', (_name, change, message) => {
		expect(() => parseProgression(variant(change))).toThrow(message);
	});

	it.each([null, undefined, 42, 'text', [], [BASE]])('rejects %j as a progression', (value) => {
		expect(() => parseProgression(value)).toThrow(/progression: expected an object/);
	});
});

describe('shipped progressions', () => {
	it('are found and parsed', () => {
		expect(loadShippedProgressions().length).toBeGreaterThan(0);
	});

	it.each(loadShippedProgressions().map((shipped) => [shipped.file, shipped] as const))(
		'%s survives a parse of its own raw data unchanged',
		(_file, shipped) => {
			expect(shipped.progression).toEqual(shipped.raw);
		}
	);
});

describe('lesson accessors', () => {
	const progression = parseProgression(clone(BASE));

	it('lists lesson ids in the order of the worlds', () => {
		expect(lessonIds(progression)).toEqual(['fr.lesson.a', 'fr.lesson.b', 'fr.lesson.c']);
	});

	it('finds a lesson in any world', () => {
		expect(findLesson(progression, 'fr.lesson.c')?.newChars).toEqual(['d']);
		expect(findLesson(progression, 'fr.lesson.a')?.title).toBe('A');
	});

	it('returns undefined for an unknown lesson', () => {
		expect(findLesson(progression, 'fr.lesson.zzz')).toBeUndefined();
	});

	it('accumulates the learned characters up to the lesson included', () => {
		expect(learnedChars(progression, 'fr.lesson.a')).toEqual(['f', 'j']);
		expect(learnedChars(progression, 'fr.lesson.b')).toEqual(['f', 'j', 'e', ' ']);
		expect(learnedChars(progression, 'fr.lesson.c')).toEqual(['f', 'j', 'e', ' ', 'd']);
	});

	it('refuses to compute the characters of an unknown lesson', () => {
		expect(() => learnedChars(progression, 'fr.lesson.zzz')).toThrow(RangeError);
	});

	it('gives the instruction written for the platform of the layout, else the common one', () => {
		const mac = parseProgression(
			variant((raw) => (lessonOf(raw, 0, 0)['introByPlatform'] = { mac: 'Intro A, Mac.' }))
		);
		const lesson = findLesson(mac, 'fr.lesson.a');
		if (lesson === undefined) throw new Error('lesson A is missing');

		expect(lessonIntro(lesson, 'mac')).toBe('Intro A, Mac.');
		expect(lessonIntro(lesson, 'pc')).toBe('Intro A.');
		const common = findLesson(progression, 'fr.lesson.a');
		if (common === undefined) throw new Error('lesson A is missing');
		expect(lessonIntro(common, 'mac')).toBe('Intro A.');
		expect(lessonIntro(common, 'pc')).toBe('Intro A.');
	});

	describe('with capitals', () => {
		const withCapitals = parseProgression(
			variant((raw) => {
				lessonOf(raw, 0, 1)['newChars'] = ['é', ' '];
				lessonOf(raw, 0, 1)['words'] = [];
				lessonOf(raw, 1, 0)['newChars'] = [];
				lessonOf(raw, 1, 0)['unlocks'] = ['uppercase'];
				raw.worlds[1]!.lessons.push({
					id: 'fr.lesson.d',
					title: 'D',
					intro: 'Intro D.',
					newChars: ['e', ',', '.'],
					words: [],
					mix: { drills: 1, words: 0, phrases: 0 },
					unlocks: [],
					groupCount: 5,
					targetLength: 20,
					groupLength: [3, 5]
				});
			})
		);

		it('counts as fresh the new characters of a lesson, and the capitals it unlocks', () => {
			expect(freshChars(withCapitals, 'fr.lesson.b')).toEqual(['é', ' ']);
			expect(freshChars(withCapitals, 'fr.lesson.c')).toEqual(['F', 'J']);
			expect(freshChars(withCapitals, 'fr.lesson.d')).toEqual(['e', ',', '.']);
			expect(() => freshChars(withCapitals, 'fr.lesson.zzz')).toThrow(RangeError);
		});

		it('does not add capitals before the unlocking lesson', () => {
			expect(learnedChars(withCapitals, 'fr.lesson.b')).toEqual(['f', 'j', 'é', ' ']);
		});

		it('adds the capital of every unaccented letter from the unlocking lesson on', () => {
			expect(learnedChars(withCapitals, 'fr.lesson.c')).toEqual(['f', 'j', 'é', ' ', 'F', 'J']);
		});

		it('also capitalizes the letters learned afterwards but never accented letters or symbols', () => {
			expect(learnedChars(withCapitals, 'fr.lesson.d')).toEqual([
				'f',
				'j',
				'é',
				' ',
				'e',
				',',
				'.',
				'F',
				'J',
				'E'
			]);
		});
	});
});

describe('detours', () => {
	/** a, b, then a detour x that brings « î », then c in a second world, then a detour y (« ï »). */
	function withDetours(change: (raw: Raw) => void = () => {}): unknown {
		return variant((raw) => {
			const detour = (id: string, char: string, words: string[]) => ({
				id,
				title: id,
				intro: 'Intro.',
				newChars: [char],
				words,
				mix: { drills: 1, words: 1, phrases: 0 },
				unlocks: [],
				groupCount: 5,
				targetLength: 20,
				groupLength: [2, 4],
				optional: true
			});
			raw.worlds[0]!.lessons.push(detour('fr.lesson.x', 'î', ['fî']));
			raw.worlds[1]!.lessons.push(detour('fr.lesson.y', 'ï', ['fîï']));
			change(raw);
		});
	}

	it('reads a detour, absent by default and when it is false', () => {
		const parsed = parseProgression(
			withDetours((raw) => {
				lessonOf(raw, 1, 0)['optional'] = false;
			})
		);
		expect(findLesson(parsed, 'fr.lesson.x')?.optional).toBe(true);
		expect(isDetour(findLesson(parsed, 'fr.lesson.x')!)).toBe(true);
		expect(findLesson(parsed, 'fr.lesson.a')?.optional).toBeUndefined();
		expect(findLesson(parsed, 'fr.lesson.c')).not.toHaveProperty('optional');
		expect(isDetour(findLesson(parsed, 'fr.lesson.c')!)).toBe(false);
	});

	it('rejects a detour that is not true or false', () => {
		expect(() =>
			parseProgression(
				withDetours((raw) => {
					lessonOf(raw, 0, 2)['optional'] = 'yes';
				})
			)
		).toThrow(/lessons\[2\]\.optional: expected true or false/);
	});

	it('rejects a world that starts with a detour', () => {
		expect(() =>
			parseProgression(
				variant((raw) => {
					lessonOf(raw, 1, 0)['optional'] = true;
				})
			)
		).toThrow(/worlds\[1\]\.lessons\[0\]\.optional: a world starts with a lesson on the way/);
	});

	it('rejects a detour that unlocks something: the lessons after it do not wait for it', () => {
		expect(() =>
			parseProgression(
				withDetours((raw) => {
					lessonOf(raw, 0, 2)['unlocks'] = ['uppercase'];
				})
			)
		).toThrow(/unlocks: a detour unlocks nothing/);
	});

	it('rejects in a lesson on the way a word written with what a detour brought', () => {
		expect(() =>
			parseProgression(
				withDetours((raw) => {
					lessonOf(raw, 1, 0)['words'] = ['fî'];
				})
			)
		).toThrow(/character "î" is not learned at this stage/);
	});

	it('accepts in a detour what the detours before it brought', () => {
		expect(findLesson(parseProgression(withDetours()), 'fr.lesson.y')?.words).toEqual(['fîï']);
	});

	it('rejects a character brought twice, by a detour or on the way', () => {
		expect(() =>
			parseProgression(
				withDetours((raw) => {
					lessonOf(raw, 1, 0)['newChars'] = ['î'];
				})
			)
		).toThrow(/character "î" is already introduced/);
	});

	it('keeps what a detour brought out of the characters learned on the way', () => {
		const parsed = parseProgression(withDetours());
		expect(learnedChars(parsed, 'fr.lesson.x')).toEqual(['f', 'j', 'e', ' ', 'î']);
		expect(learnedChars(parsed, 'fr.lesson.c')).toEqual(['f', 'j', 'e', ' ', 'd']);
		expect(learnedChars(parsed, 'fr.lesson.y')).toEqual(['f', 'j', 'e', ' ', 'î', 'd', 'ï']);
	});

	it('counts what the detours before a lesson brought among what a child may know there', () => {
		const parsed = parseProgression(withDetours());
		expect(reachableChars(parsed, 'fr.lesson.b')).toEqual(['f', 'j', 'e', ' ']);
		expect(reachableChars(parsed, 'fr.lesson.c')).toEqual(['f', 'j', 'e', ' ', 'î', 'd']);
		expect(() => reachableChars(parsed, 'fr.lesson.zzz')).toThrow(RangeError);
	});

	it('numbers the lessons on the way from 1, and gives no number to a detour', () => {
		const parsed = parseProgression(withDetours());
		expect(
			['fr.lesson.a', 'fr.lesson.b', 'fr.lesson.x', 'fr.lesson.c', 'fr.lesson.y'].map((id) =>
				lessonNumber(parsed, id)
			)
		).toEqual([1, 2, null, 3, null]);
		expect(lessonNumber(parsed, 'fr.lesson.zzz')).toBeNull();
	});
});

describe('exercises that grow with the pace of the child', () => {
	const PACED = {
		targetMinutes: 2,
		maxTargetLength: 150,
		paceRecentPlays: 5,
		paceMinPlays: 3,
		maxGroupCount: 12,
		extraWordsPerGroup: 2
	};

	function withRules(rules: Record<string, unknown>): Raw {
		const raw = clone(BASE);
		Object.assign(raw.rules, rules);
		return raw;
	}

	it('keeps the six rules when they are all given', () => {
		expect(parseProgression(withRules(PACED)).rules).toMatchObject(PACED);
	});

	it('gives none of them when none is written', () => {
		const { rules } = parseProgression(clone(BASE));
		for (const name of Object.keys(PACED)) expect(rules).not.toHaveProperty(name);
	});

	it.each(Object.keys(PACED))('rejects the rules without %s', (name) => {
		const rules: Record<string, unknown> = { ...PACED };
		delete rules[name];
		expect(() => parseProgression(withRules(rules))).toThrow(new RegExp(`rules\\.${name}`));
	});

	it.each([
		['no minute to aim at', 'targetMinutes', 0],
		['a ceiling of no character', 'maxTargetLength', 0],
		['no play to look at', 'paceRecentPlays', 0],
		['more plays asked than looked at', 'paceMinPlays', 6],
		['no play before growing', 'paceMinPlays', 0],
		['no group at all', 'maxGroupCount', 0],
		['no word in a group added', 'extraWordsPerGroup', 0],
		['half a word in a group added', 'extraWordsPerGroup', 1.5]
	])('rejects %s', (_label, name, value) => {
		expect(() => parseProgression(withRules({ ...PACED, [name]: value }))).toThrow(
			new RegExp(`rules\\.${name}`)
		);
	});

	it('rejects a lesson with more groups or a longer aim than an exercise that grows may have', () => {
		expect(() => parseProgression(withRules({ ...PACED, maxGroupCount: 4 }))).toThrow(
			/lessons\[0\]\.groupCount: expected at most 4 \(rules\.maxGroupCount\)/
		);
		expect(() => parseProgression(withRules({ ...PACED, maxTargetLength: 19 }))).toThrow(
			/lessons\[0\]\.targetLength: expected at most 19 \(rules\.maxTargetLength\)/
		);
	});

	it('keeps a minimum of whole phrases, and asks for the mark that ends them', () => {
		const rules = { wholePhraseMinCount: 1, phraseEnd: '.' };
		expect(parseProgression(withRules(rules)).rules.wholePhraseMinCount).toBe(1);
		expect(() => parseProgression(withRules({ wholePhraseMinCount: 1 }))).toThrow(
			/rules\.wholePhraseMinCount: expected rules\.phraseEnd/
		);
		expect(() => parseProgression(withRules({ ...rules, wholePhraseMinCount: -1 }))).toThrow(
			/rules\.wholePhraseMinCount/
		);
	});
});

describe('how a world handles a mistake', () => {
	it('keeps what a world says, and says nothing for the others', () => {
		const raw = clone(BASE);
		(raw.worlds[1] as Record<string, unknown>)['errorPolicy'] = 'backspace';
		const parsed = parseProgression(raw);
		expect(parsed.worlds[0]).not.toHaveProperty('errorPolicy');
		expect(parsed.worlds[1]?.errorPolicy).toBe('backspace');
	});

	it('rejects a way to handle a mistake the game does not know', () => {
		const raw = clone(BASE);
		(raw.worlds[0] as Record<string, unknown>)['errorPolicy'] = 'always';
		expect(() => parseProgression(raw)).toThrow(
			/worlds\[0\]\.errorPolicy: expected one of: retry, backspace/
		);
	});
});
