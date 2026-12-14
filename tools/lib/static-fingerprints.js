import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/*
 * The fingerprint of each file of `static/`, written into the service worker at build time (audit
 * Q-07). A voice recorded again keeps its name, so a new version copies a file kept by the previous
 * one only when its bytes have the fingerprint listed here; otherwise it downloads it again.
 */

/** The name the table takes in the code of the service worker (Vite `define`). */
export const STATIC_FINGERPRINTS_GLOBAL = '__DACTYLODYS_STATIC_FINGERPRINTS__';

/**
 * SHA-256 of the bytes in lowercase hexadecimal, as `fingerprintOf` of
 * `src/lib/offline/install-plan.ts` computes it in the browser.
 *
 * @param {Buffer | Uint8Array} bytes
 */
export function fingerprint(bytes) {
	return createHash('sha256').update(bytes).digest('hex');
}

/**
 * Every file of the folder, by its address from the root of the site (`/voice/fr/a.mp3`), with its
 * fingerprint. Dotfiles are left out, as the service worker leaves them out (`svelte.config.js`).
 *
 * @param {string} directory the folder of `static/`
 * @returns {Record<string, string>}
 */
export function staticFingerprints(directory) {
	/** @type {Record<string, string>} */
	const table = {};
	const entries = readdirSync(directory, { recursive: true, withFileTypes: true });
	for (const entry of entries) {
		if (!entry.isFile()) continue;
		const file = join(entry.parentPath, entry.name);
		const parts = relative(directory, file).split(sep);
		if (parts.some((part) => part.startsWith('.'))) continue;
		table[`/${parts.join('/')}`] = fingerprint(readFileSync(file));
	}
	return Object.fromEntries(Object.entries(table).sort(([a], [b]) => (a < b ? -1 : 1)));
}
