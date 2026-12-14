import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fingerprintOf } from '../../src/lib/offline/install-plan';
import { fingerprint, staticFingerprints } from '../../tools/lib/static-fingerprints.js';

describe('the fingerprints of static/ written into the service worker', () => {
	let folder = '';

	beforeAll(() => {
		folder = mkdtempSync(join(tmpdir(), 'dactylodys-static-'));
		mkdirSync(join(folder, 'voice', 'fr'), { recursive: true });
		writeFileSync(join(folder, 'voice', 'fr', 'a1.mp3'), 'voice a1');
		writeFileSync(join(folder, 'voice', 'fr', 'manifest.json'), '{}');
		writeFileSync(join(folder, 'manifest.webmanifest'), '{"name":"x"}');
		writeFileSync(join(folder, '.nojekyll'), '');
	});

	afterAll(() => rmSync(folder, { recursive: true, force: true }));

	it('lists every file by its address from the root of the site, dotfiles left out', () => {
		expect(Object.keys(staticFingerprints(folder))).toEqual([
			'/manifest.webmanifest',
			'/voice/fr/a1.mp3',
			'/voice/fr/manifest.json'
		]);
	});

	it('changes when a file is recorded again under the same name', () => {
		const before = staticFingerprints(folder)['/voice/fr/a1.mp3'];
		writeFileSync(join(folder, 'voice', 'fr', 'a1.mp3'), 'voice a1, again');
		expect(staticFingerprints(folder)['/voice/fr/a1.mp3']).not.toBe(before);
	});

	it('writes what the service worker computes from the bytes it kept', async () => {
		const bytes = readFileSync(join(folder, 'voice', 'fr', 'a1.mp3'));
		const copy = new Uint8Array(bytes).buffer;
		expect(staticFingerprints(folder)['/voice/fr/a1.mp3']).toBe(fingerprint(bytes));
		expect(await fingerprintOf(copy)).toBe(fingerprint(bytes));
	});
});

describe('the address of the hashed files', () => {
	it('is the default one of SvelteKit, which the service worker counts on', () => {
		expect(readFileSync('svelte.config.js', 'utf8')).not.toMatch(/appDir/);
	});
});
