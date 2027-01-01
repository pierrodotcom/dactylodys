import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildCharIndex, parseLayout } from '../../keyboard/layout';
import { choiceAnnouncement, startKeys } from './choice';
import { createGame } from './game-state';
import { viewOf } from './game-view';

const INDEX = buildCharIndex(
	parseLayout(JSON.parse(readFileSync('layouts/fr-fr-azerty-pc.json', 'utf8')))
);
const answers = ['des skis', 'le jus', 'iris'].map((text) => ({
	text,
	reaction: text,
	mood: 'delighted' as const
}));
const WORDS = {
	question: (question: string, list: string) => `${question} ${list}`,
	or: new Intl.ListFormat('fr', { type: 'disjunction' })
};

describe('choiceAnnouncement', () => {
	it('says the question and every answer, and nothing for a group to copy', () => {
		const prompts = [{ kind: 'choice', question: 'Quoi ?', answers } as const, null];
		const view = viewOf(createGame(['des skis', 'dk'], 'retry', { prompts }), false);
		expect(choiceAnnouncement(view, WORDS)).toBe('Quoi ? des skis, le jus ou iris');
		expect(choiceAnnouncement({ ...view, groupIndex: 1 }, WORDS)).toBe('');
	});
});

describe('startKeys', () => {
	const choice = { options: answers.map(({ text }) => [...text]), chosen: null };

	it('gives the key of the first letter of each answer', () => {
		expect(startKeys(choice, INDEX, [])).toEqual(['KeyD', 'KeyL', 'KeyI']);
	});

	it('leaves out the keys the child finds from memory', () => {
		expect(startKeys(choice, INDEX, ['KeyL'])).toEqual(['KeyD', 'KeyI']);
	});
});
