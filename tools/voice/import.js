import { spawnSync } from 'node:child_process';
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readZipEntry } from '../content/lib/zip.js';
import { allowTypeScriptImports, readJson, readVoiceTexts, REPO_ROOT } from './lib/sources.js';

const TOOL_DIR = dirname(fileURLToPath(import.meta.url));
const VOICE_CONFIG_FILE = 'content/common/voice.json';
const ATTRIBUTIONS_FILE = 'static/ATTRIBUTIONS.md';
const VOICE_FOLDER = 'static/voice';
const MANIFEST_FILE = 'manifest.json';

const USAGE = `Importe une archive faite sur la page /dev/voix ou par synthesize.js.

  node tools/voice/import.js <archive.zip> [--prune] [--synthesis] [--no-ffmpeg] [--target <dossier>]

  --prune       supprime les enregistrements dont le texte n'existe plus
  --synthesis   remplace toute la voix publiée par la voix de synthèse de l'archive
  --no-ffmpeg   garde les fichiers WAV, même si ffmpeg est installé
  --target      dossier où écrire à la place du dépôt (static/ y est créé au besoin)
`;

function parseArguments(argv) {
	const options = {
		archive: undefined,
		prune: false,
		synthesis: false,
		ffmpeg: true,
		target: REPO_ROOT,
		help: false
	};
	for (let i = 0; i < argv.length; i++) {
		const argument = argv[i];
		if (argument === '--prune') options.prune = true;
		else if (argument === '--synthesis') options.synthesis = true;
		else if (argument === '--no-ffmpeg') options.ffmpeg = false;
		else if (argument === '--help' || argument === '-h') options.help = true;
		else if (argument === '--target') {
			i += 1;
			if (argv[i] === undefined) throw new Error('--target attend un dossier.');
			options.target = resolve(argv[i]);
		} else if (argument.startsWith('--')) throw new Error(`Option inconnue : ${argument}`);
		else if (options.archive === undefined) options.archive = resolve(argument);
		else throw new Error('Une seule archive à la fois.');
	}
	return options;
}

function hasFfmpeg() {
	return spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
}

function convertToMp3(wavPath, mp3Path, bitrateKbps) {
	const result = spawnSync(
		'ffmpeg',
		[
			...['-hide_banner', '-loglevel', 'error', '-y', '-i', wavPath],
			...['-ac', '1', '-codec:a', 'libmp3lame', '-b:a', `${bitrateKbps}k`, mp3Path]
		],
		{ encoding: 'utf8' }
	);
	if (result.status !== 0) {
		throw new Error(`ffmpeg n'a pas pu convertir ${wavPath} : ${result.stderr || result.error}`);
	}
}

async function main() {
	const options = parseArguments(process.argv.slice(2));
	if (options.help || options.archive === undefined) {
		console.log(USAGE);
		return options.help ? 0 : 1;
	}
	allowTypeScriptImports();
	const { parseVoiceConfig } = await import('../../src/lib/audio/voice-config.ts');
	const { parseVoiceManifest } = await import('../../src/lib/audio/voice-player.ts');
	const { VOICE_RECORDINGS_FILE, parseVoiceRecordings } =
		await import('../../src/lib/audio/voice-recordings.ts');
	const { readWavHeader } = await import('../../src/lib/audio/voice-signal.ts');
	const { parseSynthesisConfig } = await import('./lib/synthesis.ts');
	const { updateAttributions } = await import('./lib/attributions.ts');
	const { planImport, renderReport, serializeManifest } = await import('./lib/import-plan.ts');

	const archive = readFileSync(options.archive);
	const recordings = parseVoiceRecordings(
		JSON.parse(readZipEntry(archive, VOICE_RECORDINGS_FILE).toString('utf8'))
	);
	const sounds = new Map();
	const durations = new Map();
	for (const clip of recordings.clips) {
		const wav = readZipEntry(archive, clip.file);
		durations.set(clip.key, readWavHeader(wav).durationMs);
		sounds.set(clip.key, wav);
	}

	const texts = await readVoiceTexts(recordings.locale);
	const replacement = options.synthesis
		? parseSynthesisConfig(readJson(join(TOOL_DIR, 'synthesis.json'))).voice
		: undefined;

	const config = parseVoiceConfig(readJson(join(REPO_ROOT, VOICE_CONFIG_FILE)));
	const voiceDir = join(options.target, VOICE_FOLDER, recordings.locale);
	const manifestPath = join(voiceDir, MANIFEST_FILE);
	const existing = existsSync(manifestPath) ? parseVoiceManifest(readJson(manifestPath)) : null;
	const format = options.ffmpeg && hasFfmpeg() ? 'mp3' : 'wav';
	const plan = planImport({
		recordings,
		durations,
		existing,
		texts,
		format,
		prune: options.prune,
		replacement
	});

	// Everything is prepared aside first: a failed conversion leaves the published voice untouched.
	const workDir = mkdtempSync(join(tmpdir(), 'dactylodys-voix-'));
	try {
		const prepared = plan.writes.map((write) => {
			const wav = sounds.get(write.key);
			if (format === 'wav') return { file: write.file, data: wav };
			const wavPath = join(workDir, `${write.key}.wav`);
			const mp3Path = join(workDir, write.file);
			writeFileSync(wavPath, wav);
			convertToMp3(wavPath, mp3Path, config.mp3BitrateKbps);
			return { file: write.file, data: readFileSync(mp3Path) };
		});
		mkdirSync(voiceDir, { recursive: true });
		for (const file of plan.deletes) rmSync(join(voiceDir, file), { force: true });
		for (const { file, data } of prepared) writeFileSync(join(voiceDir, file), data);
	} finally {
		rmSync(workDir, { recursive: true, force: true });
	}
	writeFileSync(manifestPath, serializeManifest(plan.manifest), 'utf8');

	const attributionsPath = join(options.target, ATTRIBUTIONS_FILE);
	const attributions = readFileSync(
		existsSync(attributionsPath) ? attributionsPath : join(REPO_ROOT, ATTRIBUTIONS_FILE),
		'utf8'
	);
	writeFileSync(
		attributionsPath,
		updateAttributions(attributions, recordings.locale, plan.manifest.voice),
		'utf8'
	);

	const totalBytes = Object.values(plan.manifest.clips).reduce((total, clip) => {
		const path = join(voiceDir, clip.file);
		return total + (existsSync(path) ? statSync(path).size : 0);
	}, 0);
	console.log(
		renderReport({
			plan,
			directory: relative(options.target, voiceDir).replaceAll('\\', '/'),
			format,
			mp3BitrateKbps: config.mp3BitrateKbps,
			totalBytes
		})
	);
	return 0;
}

try {
	process.exitCode = await main();
} catch (error) {
	console.error(`Import impossible : ${error instanceof Error ? error.message : String(error)}`);
	process.exitCode = 1;
}
