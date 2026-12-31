import {
	expectLocale,
	expectPositiveInteger,
	expectRecord,
	expectText,
	fail,
	refuseUnknownKeys
} from '../../../src/lib/audio/voice-validation';
import type { VoiceText } from '../../../src/lib/audio/voice-texts';
import type { VoiceManifest } from '../../../src/lib/audio/voice-types';

/*
 * What `synthesize.js` asks the voice service for, decided without any network or file. Checked by
 * `src/lib/audio/voice-synthesis.test.ts`.
 */

export interface SynthesisVariant {
	readonly title: string;
	/** Settings of the service, sent as they are. */
	readonly settings: Readonly<Record<string, number>>;
}

export interface SynthesisConfig {
	readonly locale: string;
	readonly endpoint: string;
	readonly voiceId: string;
	readonly model: string;
	readonly outputFormat: string;
	readonly sampleRate: number;
	/** Environment variable the key is read from: the key itself is never written anywhere. */
	readonly keyVariable: string;
	readonly timeoutMs: number;
	readonly attempts: number;
	readonly retryDelayMs: number;
	readonly outputFolder: string;
	readonly defaultVariant: string;
	readonly variants: Readonly<Record<string, SynthesisVariant>>;
	/** Texts heard first, in every variant. */
	readonly samples: readonly string[];
	/** What is sent in place of a text the voice misreads; the shown text does not change. */
	readonly pronunciations: Readonly<Record<string, string>>;
	/** How the published voice is declared. */
	readonly voice: VoiceManifest['voice'];
}

const CONFIG_KEYS = [
	'schemaVersion',
	'locale',
	'endpoint',
	'voiceId',
	'model',
	'outputFormat',
	'sampleRate',
	'keyVariable',
	'timeoutMs',
	'attempts',
	'retryDelayMs',
	'outputFolder',
	'defaultVariant',
	'variants',
	'samples',
	'pronunciations',
	'voice'
];
const VARIANT_KEYS = ['title', 'settings'];
const VOICE_KEYS = ['name', 'source', 'license'];
/** A folder name on every system. */
const VARIANT_PATTERN = /^[a-z][a-z0-9-]*$/;
const BYTES_PER_SAMPLE = 2;
const INT16_SCALE = 32768;
const NO_BREAK_SPACES = /[\u00a0\u202f]/g;

function parseVariant(value: unknown, path: string): SynthesisVariant {
	const record = expectRecord(value, path);
	refuseUnknownKeys(record, VARIANT_KEYS, path);
	const settings = expectRecord(record['settings'], `${path}.settings`);
	for (const [name, setting] of Object.entries(settings)) {
		if (typeof setting !== 'number' || !Number.isFinite(setting)) {
			fail(`${path}.settings.${name}`, 'expected a number');
		}
	}
	return {
		title: expectText(record['title'], `${path}.title`),
		settings: settings as Record<string, number>
	};
}

export function parseSynthesisConfig(data: unknown): SynthesisConfig {
	const root = expectRecord(data, 'synthesis');
	refuseUnknownKeys(root, CONFIG_KEYS, 'synthesis');
	if (root['schemaVersion'] !== 1) fail('synthesis.schemaVersion', 'expected 1');
	const text = (key: string) => expectText(root[key], `synthesis.${key}`);
	const count = (key: string) => expectPositiveInteger(root[key], `synthesis.${key}`);

	const endpoint = text('endpoint');
	// The key travels with every request: never in clear.
	if (!endpoint.startsWith('https://')) fail('synthesis.endpoint', 'expected an https address');

	const variants = Object.fromEntries(
		Object.entries(expectRecord(root['variants'], 'synthesis.variants')).map(([id, value]) => {
			if (!VARIANT_PATTERN.test(id)) fail(`synthesis.variants.${id}`, 'expected a kebab-case name');
			return [id, parseVariant(value, `synthesis.variants.${id}`)];
		})
	);
	const defaultVariant = text('defaultVariant');
	if (!Object.hasOwn(variants, defaultVariant)) {
		fail('synthesis.defaultVariant', 'expected the name of a variant');
	}

	const samples = root['samples'];
	if (!Array.isArray(samples)) fail('synthesis.samples', 'expected a list');
	const pronunciations = expectRecord(root['pronunciations'], 'synthesis.pronunciations');
	const voice = expectRecord(root['voice'], 'synthesis.voice');
	refuseUnknownKeys(voice, VOICE_KEYS, 'synthesis.voice');

	return {
		locale: expectLocale(root['locale'], 'synthesis.locale'),
		endpoint,
		voiceId: text('voiceId'),
		model: text('model'),
		outputFormat: text('outputFormat'),
		sampleRate: count('sampleRate'),
		keyVariable: text('keyVariable'),
		timeoutMs: count('timeoutMs'),
		attempts: count('attempts'),
		retryDelayMs: count('retryDelayMs'),
		outputFolder: text('outputFolder'),
		defaultVariant,
		variants,
		samples: samples.map((sample, index) => expectText(sample, `synthesis.samples[${index}]`)),
		pronunciations: Object.fromEntries(
			Object.entries(pronunciations).map(([shown, said]) => [
				plainSpaces(shown),
				expectText(said, `synthesis.pronunciations.${shown}`)
			])
		),
		voice: {
			name: expectText(voice['name'], 'synthesis.voice.name'),
			source: expectText(voice['source'], 'synthesis.voice.source'),
			license: expectText(voice['license'], 'synthesis.voice.license')
		}
	};
}

/** The non-breaking spaces of French typography mean nothing to a voice. */
export function plainSpaces(text: string): string {
	return text.replace(NO_BREAK_SPACES, ' ');
}

export function textToSay(text: string, config: SynthesisConfig): string {
	const plain = plainSpaces(text);
	return config.pronunciations[plain] ?? plain;
}

/** The texts to listen to first; a sample whose text was rewritten since is an error, not a gap. */
export function sampleTexts(
	texts: readonly VoiceText[],
	config: SynthesisConfig
): readonly VoiceText[] {
	return config.samples.map((sample) => {
		const found = texts.find((text) => plainSpaces(text.text) === plainSpaces(sample));
		if (found === undefined) throw new Error(`Le jeu ne dit plus : « ${sample} »`);
		return found;
	});
}

export interface SelectionInput {
	readonly texts: readonly VoiceText[];
	/** Keys that already have a file. */
	readonly done: ReadonlySet<string>;
	/** Keys to make again, even though they have a file. */
	readonly redo: readonly string[];
}

/** What is left to ask for: a stopped run carries on, and nothing is paid twice by accident. */
export function textsToMake(input: SelectionInput): readonly VoiceText[] {
	const unknown = input.redo.filter((key) => !input.texts.some((text) => text.key === key));
	if (unknown.length > 0) throw new Error(`Textes inconnus : ${unknown.join(', ')}`);
	const redo = new Set(input.redo);
	return input.texts.filter((text) => redo.has(text.key) || !input.done.has(text.key));
}

export function countCharacters(texts: readonly VoiceText[], config: SynthesisConfig): number {
	return texts.reduce((total, text) => total + textToSay(text.text, config).length, 0);
}

export function requestBody(
	text: string,
	config: SynthesisConfig,
	variant: SynthesisVariant
): Record<string, unknown> {
	return {
		text: textToSay(text, config),
		voice_id: config.voiceId,
		model_name: config.model,
		output_format: config.outputFormat,
		// The service expects a string that holds JSON, not an object.
		json_config: JSON.stringify(variant.settings),
		only_audio: true
	};
}

/** Raw 16-bit little-endian samples, as the service sends them. */
export function decodePcm16(bytes: Uint8Array): Float32Array<ArrayBuffer> {
	if (bytes.length % BYTES_PER_SAMPLE !== 0) throw new Error('Son incomplet : fichier coupé.');
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const samples = new Float32Array(bytes.length / BYTES_PER_SAMPLE);
	for (let i = 0; i < samples.length; i++) {
		samples[i] = view.getInt16(i * BYTES_PER_SAMPLE, true) / INT16_SCALE;
	}
	return samples;
}

export interface ListeningColumn {
	readonly title: string;
	/** Folder of the clips, relative to the page; empty when they are beside it. */
	readonly folder: string;
}

function escapeHtml(text: string): string {
	return text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;');
}

/** A page that opens from the disk, to listen to the clips and list those to make again. */
export function renderListeningPage(
	texts: readonly VoiceText[],
	columns: readonly ListeningColumn[]
): string {
	const cell = (text: VoiceText, column: ListeningColumn) =>
		`<td><audio controls preload="none" src="${escapeHtml(
			`${column.folder === '' ? '' : `${column.folder}/`}${text.key}.wav`
		)}"></audio></td>`;
	const rows = texts.map(
		(text) =>
			`<tr><td><label><input type="checkbox" value="${text.key}"> ${escapeHtml(text.text)}</label></td>${columns
				.map((column) => cell(text, column))
				.join('')}</tr>`
	);
	return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Écoute de la voix</title>
<style>body{font:1.1rem/1.5 sans-serif;margin:2rem}td,th{padding:.4rem;text-align:left}output{user-select:all}</style>
</head><body>
<h1>Écoute de la voix</h1>
<p>Cochez les phrases à refaire, puis copiez la liste : <output id="redo">aucune</output></p>
<table><thead><tr><th>Phrase</th>${columns.map((column) => `<th>${escapeHtml(column.title)}</th>`).join('')}</tr></thead>
<tbody>
${rows.join('\n')}
</tbody></table>
<script>
document.addEventListener('change', () => {
	const keys = [...document.querySelectorAll('input:checked')].map((box) => box.value);
	document.getElementById('redo').textContent = keys.join(',') || 'aucune';
});
</script>
</body></html>
`;
}
