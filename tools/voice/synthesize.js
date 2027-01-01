import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	writeFileSync
} from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { allowTypeScriptImports, readJson, readVoiceTexts, REPO_ROOT } from './lib/sources.js';

const TOOL_DIR = dirname(fileURLToPath(import.meta.url));
const VOICE_CONFIG_FILE = 'content/common/voice.json';
const LISTENING_PAGE = 'ecoute.html';
const CLIP_EXTENSION = '.wav';
const TOO_MANY_REQUESTS = 429;
const SERVER_ERROR = 500;

const USAGE = `Fait dire les textes du jeu par la voix de synthèse (réglages : tools/voice/synthesis.json).

  node tools/voice/synthesize.js --plan                 compte les textes et les caractères, sans rien demander au service
  node tools/voice/synthesize.js --try                  quelques phrases, dans chaque variante
  node tools/voice/synthesize.js --all [--variant nom]  tous les textes qui manquent, puis l'archive à importer
  node tools/voice/synthesize.js --all --redo a,b       refait aussi ces textes

La clé du service est lue dans la variable d'environnement, ou demandée sans être affichée. Elle n'est jamais enregistrée.
`;

function parseArguments(argv) {
	const options = { mode: undefined, variant: undefined, redo: [], target: REPO_ROOT };
	for (let i = 0; i < argv.length; i++) {
		const argument = argv[i];
		const value = () => {
			i += 1;
			if (argv[i] === undefined) throw new Error(`${argument} attend une valeur.`);
			return argv[i];
		};
		if (['--plan', '--try', '--all', '--help'].includes(argument)) {
			options.mode = argument.slice(2);
		} else if (argument === '--variant') options.variant = value();
		else if (argument === '--redo') options.redo = value().split(',').filter(Boolean);
		else if (argument === '--target') options.target = resolve(value());
		else throw new Error(`Option inconnue : ${argument}`);
	}
	return options;
}

async function askKey(variableName) {
	const fromEnvironment = process.env[variableName]?.trim();
	if (fromEnvironment) return fromEnvironment;
	if (!process.stdin.isTTY) {
		throw new Error(`Il manque la clé : variable d'environnement ${variableName}.`);
	}
	const prompt = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
	const answer = new Promise((done) => {
		prompt.question("Colle ta clé (elle ne s'affiche pas), puis Entrée : ", done);
	});
	// Nothing typed from here on is echoed.
	prompt._writeToOutput = () => {};
	const key = (await answer).trim();
	prompt.close();
	process.stdout.write('\n');
	if (key === '') throw new Error('Aucune clé donnée.');
	return key;
}

/** Asks again after a passing failure only: a refused key or text would be refused again. */
async function fetchSound(body, config, key) {
	for (let attempt = 1; ; attempt++) {
		let reason;
		try {
			const response = await fetch(config.endpoint, {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'x-api-key': key },
				body: JSON.stringify(body),
				signal: AbortSignal.timeout(config.timeoutMs)
			});
			if (response.ok) return new Uint8Array(await response.arrayBuffer());
			reason = `réponse ${response.status} : ${(await response.text()).slice(0, 300)}`;
			if (response.status !== TOO_MANY_REQUESTS && response.status < SERVER_ERROR) {
				throw Object.assign(new Error(reason), { final: true });
			}
		} catch (error) {
			if (error.final) throw error;
			reason ??= error.message;
		}
		if (attempt >= config.attempts) throw new Error(`Le service ne répond pas (${reason}).`);
		await wait(config.retryDelayMs * attempt);
	}
}

function clipsIn(folder) {
	if (!existsSync(folder)) return new Set();
	return new Set(
		readdirSync(folder)
			.filter((name) => name.endsWith(CLIP_EXTENSION))
			.map((name) => name.slice(0, -CLIP_EXTENSION.length))
	);
}

async function main() {
	const options = parseArguments(process.argv.slice(2));
	if (options.mode === undefined || options.mode === 'help') {
		console.log(USAGE);
		return options.mode === 'help' ? 0 : 1;
	}
	allowTypeScriptImports();
	const synthesis = await import('./lib/synthesis.ts');
	const { parseVoiceConfig } = await import('../../src/lib/audio/voice-config.ts');
	const { processTake, readWavHeader } = await import('../../src/lib/audio/voice-signal.ts');
	const { VOICE_RECORDINGS_FILE, parseVoiceRecordings, voiceArchiveName, voiceClipFile } =
		await import('../../src/lib/audio/voice-recordings.ts');
	const { writeZip } = await import('../../src/routes/dev/voix/zip-writer.ts');

	const config = synthesis.parseSynthesisConfig(readJson(join(TOOL_DIR, 'synthesis.json')));
	const voiceConfig = parseVoiceConfig(readJson(join(REPO_ROOT, VOICE_CONFIG_FILE)));
	const texts = await readVoiceTexts(config.locale);
	const samples = synthesis.sampleTexts(texts, config);
	const root = join(options.target, config.outputFolder);

	if (options.mode === 'plan') {
		const tried = synthesis.countCharacters(samples, config) * Object.keys(config.variants).length;
		console.log(
			`Essai : ${samples.length} textes, ${tried} caractères en tout.\n` +
				`Tout le jeu : ${texts.length} textes, ${synthesis.countCharacters(texts, config)} caractères.`
		);
		return 0;
	}

	let key;
	async function make(wanted, folder, variant) {
		if (wanted.length === 0) return;
		key ??= await askKey(config.keyVariable);
		mkdirSync(folder, { recursive: true });
		for (const [index, text] of wanted.entries()) {
			const body = synthesis.requestBody(text.text, config, variant);
			const sound = synthesis.decodePcm16(await fetchSound(body, config, key));
			const take = processTake([sound], config.sampleRate, voiceConfig);
			if (take === null) throw new Error(`Son vide pour : « ${text.text} »`);
			// Written aside then renamed: a run stopped halfway never leaves half a clip.
			const path = join(folder, voiceClipFile(text.key));
			writeFileSync(`${path}.part`, take.wav);
			renameSync(`${path}.part`, path);
			console.log(`${index + 1}/${wanted.length} ${text.text}`);
		}
	}

	if (options.mode === 'try') {
		const folder = join(root, 'essai');
		const columns = [];
		for (const [id, variant] of Object.entries(config.variants)) {
			const done = clipsIn(join(folder, id));
			const redo = options.redo;
			await make(synthesis.textsToMake({ texts: samples, done, redo }), join(folder, id), variant);
			columns.push({ title: variant.title, folder: id });
		}
		const page = join(folder, LISTENING_PAGE);
		writeFileSync(page, synthesis.renderListeningPage(samples, columns));
		console.log(`\nÀ écouter : ${page}`);
		return 0;
	}

	const variantId = options.variant ?? config.defaultVariant;
	const variant = Object.hasOwn(config.variants, variantId)
		? config.variants[variantId]
		: undefined;
	if (variant === undefined) throw new Error(`Variante inconnue : ${variantId}`);
	const folder = join(root, variantId);
	await make(
		synthesis.textsToMake({ texts, done: clipsIn(folder), redo: options.redo }),
		folder,
		variant
	);
	writeFileSync(
		join(folder, LISTENING_PAGE),
		synthesis.renderListeningPage(texts, [{ title: variant.title, folder: '' }])
	);

	const recordedAt = new Date();
	const files = texts.map((text) => ({
		text,
		data: new Uint8Array(readFileSync(join(folder, voiceClipFile(text.key))))
	}));
	const recordings = parseVoiceRecordings({
		schemaVersion: 1,
		locale: config.locale,
		credit: config.voice.name,
		recordedAt: recordedAt.toISOString(),
		sampleRate: voiceConfig.sampleRate,
		clips: files.map(({ text, data }) => ({
			key: text.key,
			text: text.text,
			origin: text.origin,
			file: voiceClipFile(text.key),
			durationMs: readWavHeader(data).durationMs
		}))
	});
	const archive = join(folder, voiceArchiveName(config.locale, recordings.recordedAt));
	writeFileSync(
		archive,
		writeZip(
			[
				{
					name: VOICE_RECORDINGS_FILE,
					data: new TextEncoder().encode(`${JSON.stringify(recordings, null, '\t')}\n`)
				},
				...files.map(({ text, data }) => ({ name: voiceClipFile(text.key), data }))
			],
			recordedAt
		)
	);
	console.log(
		`\nÀ écouter : ${join(folder, LISTENING_PAGE)}\n` +
			`Archive : ${relative(options.target, archive)}\n` +
			`Pour publier : node tools/voice/import.js "${archive}" --synthesis`
	);
	return 0;
}

try {
	process.exitCode = await main();
} catch (error) {
	console.error(`Voix impossible : ${error instanceof Error ? error.message : String(error)}`);
	process.exitCode = 1;
}
