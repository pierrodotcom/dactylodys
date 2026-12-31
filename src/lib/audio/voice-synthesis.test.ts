import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	countCharacters,
	decodePcm16,
	parseSynthesisConfig,
	renderListeningPage,
	requestBody,
	sampleTexts,
	textsToMake,
	textToSay
} from '../../../tools/voice/lib/synthesis';
import { voiceKey } from './voice-key';
import type { VoiceText } from './voice-texts';

const SHIPPED = JSON.parse(readFileSync('tools/voice/synthesis.json', 'utf8')) as Record<
	string,
	unknown
>;
const config = parseSynthesisConfig({
	...SHIPPED,
	samples: ['Bonjour !'],
	pronunciations: { 'Voilà : Ë.': 'Voilà : E tréma.' }
});

function text(value: string): VoiceText {
	return { key: voiceKey(value), text: value, origin: 'fr.lesson.a#intro' };
}
const A = text('Bonjour\u00a0!');
const B = text('Voilà\u00a0: Ë.');
const TEXTS = [A, B];

describe('parseSynthesisConfig', () => {
	it('refuses an address in clear, an unknown default variant and a stray key', () => {
		expect(() => parseSynthesisConfig({ ...SHIPPED, endpoint: 'http://a.example' })).toThrow(
			'https'
		);
		expect(() => parseSynthesisConfig({ ...SHIPPED, defaultVariant: 'autre' })).toThrow('variant');
		expect(() => parseSynthesisConfig({ ...SHIPPED, apiKey: 'secret' })).toThrow('apiKey');
	});
});

describe('what the voice is asked to say', () => {
	it('drops the non-breaking spaces and uses the given pronunciation', () => {
		expect(textToSay(A.text, config)).toBe('Bonjour !');
		expect(textToSay(B.text, config)).toBe('Voilà : E tréma.');
		expect(countCharacters([A], config)).toBe('Bonjour !'.length);
	});

	it('sends the settings of the variant as a string of JSON', () => {
		const body = requestBody(A.text, config, { title: 'Posée', settings: { temp: 0.4 } });
		expect(body).toMatchObject({
			text: 'Bonjour !',
			only_audio: true,
			json_config: '{"temp":0.4}'
		});
	});

	it('finds the samples among the texts of the game, and says when one is gone', () => {
		expect(sampleTexts(TEXTS, config)).toEqual([A]);
		expect(() => sampleTexts([B], config)).toThrow('Bonjour !');
	});

	it('asks only for what is missing or to be made again', () => {
		const done = new Set([A.key]);
		expect(textsToMake({ texts: TEXTS, done, redo: [] })).toEqual([B]);
		expect(textsToMake({ texts: TEXTS, done, redo: [A.key] })).toEqual(TEXTS);
		expect(() => textsToMake({ texts: TEXTS, done, redo: ['inconnu'] })).toThrow('inconnu');
	});
});

describe('decodePcm16', () => {
	it('reads the samples of the service, and refuses a sound cut in the middle of one', () => {
		expect([...decodePcm16(new Uint8Array([0, 0, 0, 0x40, 0, 0x80]))]).toEqual([0, 0.5, -1]);
		expect(() => decodePcm16(new Uint8Array(3))).toThrow('incomplet');
	});
});

describe('renderListeningPage', () => {
	it('shows each text with its clip in every column, special characters escaped', () => {
		const special = text('<b>"Maj" & Entrée');
		const page = renderListeningPage(
			[special],
			[
				{ title: 'Une', folder: 'une' },
				{ title: 'Deux', folder: '' }
			]
		);
		expect(page).toContain('&lt;b&gt;&quot;Maj&quot; &amp; Entrée');
		expect(page).toContain(`src="une/${special.key}.wav"`);
		expect(page).toContain(`src="${special.key}.wav"`);
	});
});
