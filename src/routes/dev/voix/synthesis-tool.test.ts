import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/*
 * The real `tools/voice/synthesize.js`, run by Node, then the real import. The voice service is
 * replaced before the tool starts: nothing goes out on the network.
 */

const KEY = 'cle-de-test';
/** Answers a short tone, only to a request that carries the key; the first one fails in passing. */
const FAKE_SERVICE = `data:text/javascript,${encodeURIComponent(`
	let calls = 0;
	globalThis.fetch = async (url, { headers, body }) => {
		calls += 1;
		if (headers['x-api-key'] !== '${KEY}') return new Response('{"detail":"refused"}', { status: 401 });
		if (calls === 1) return new Response('busy', { status: 503 });
		const request = JSON.parse(body);
		if (request.output_format !== 'pcm_48000') throw new Error('format');
		const tone = Int16Array.from({ length: 4800 }, (_, i) => 9000 * Math.sin(i / 20));
		return new Response(new Uint8Array(tone.buffer));
	};
`)}`;
const TOOL_TEST_TIMEOUT_MS = 180_000;

let workDir: string;

function run(tool: string, args: string[], key = KEY): string {
	return execFileSync(
		process.execPath,
		['--import', FAKE_SERVICE, `tools/voice/${tool}`, ...args, '--target', workDir],
		{
			encoding: 'utf8',
			env: { ...process.env, GRADIUM_API_KEY: key },
			stdio: ['ignore', 'pipe', 'pipe']
		}
	);
}

beforeEach(() => {
	workDir = mkdtempSync(join(tmpdir(), 'dactylodys-synthese-test-'));
});

afterEach(() => {
	rmSync(workDir, { recursive: true, force: true });
});

describe('tools/voice/synthesize.js', { timeout: TOOL_TEST_TIMEOUT_MS }, () => {
	it('makes every text, carries on where it stopped, and its archive replaces the voice', () => {
		const first = run('synthesize.js', ['--all']);
		const folder = join(workDir, 'docs/voix/ombeline/naturelle');
		const names = readdirSync(folder);
		const clips = names.filter((name) => name.endsWith('.wav'));
		expect(clips.length).toBeGreaterThan(200);
		expect(existsSync(join(folder, 'ecoute.html'))).toBe(true);
		expect(first).toContain(`${clips.length}/${clips.length}`);
		expect(first).not.toContain(KEY);

		expect(run('synthesize.js', ['--all'])).not.toContain('1/');

		const archive = names.find((name) => name.endsWith('.zip')) as string;
		const report = run('import.js', [join(folder, archive), '--synthesis', '--no-ffmpeg']);
		expect(report).toContain('Textes sans enregistrement : 0');
		const manifest = JSON.parse(
			readFileSync(join(workDir, 'static/voice/fr/manifest.json'), 'utf8')
		);
		expect(manifest.voice.name).toContain('voix de synthèse');
		expect(readFileSync(join(workDir, 'static/ATTRIBUTIONS.md'), 'utf8')).toContain(
			manifest.voice.license
		);
	});

	it('stops at once when the key is refused, without writing anything', () => {
		expect(() => run('synthesize.js', ['--try'], 'mauvaise')).toThrow('401');
		expect(readdirSync(join(workDir, 'docs/voix/ombeline/essai/naturelle'))).toEqual([]);
	});
});
