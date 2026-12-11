import { precacheUrls, type SiteFiles } from './cache-plan';

/*
 * How a new version gets each file it keeps for offline play, and what it does when the network
 * fails halfway (audit Q-07). Decided here, in plain TypeScript; `src/service-worker.ts` only hands
 * in the caches and the network.
 */

/**
 * Where SvelteKit writes the files made by Vite: each name carries a hash of its content, so the
 * same address always gives the same bytes. `appDir` is left at its default (`svelte.config.js`).
 */
export const IMMUTABLE_DIR = '/_app/immutable/';

/**
 * How a copy kept by another cache of the site may stand in for a download:
 * - `same-address`: a file of `/_app/immutable/`, whose address names its content;
 * - `same-content`: a file of `static/` (a voice may be recorded again under the same name): only a
 *   copy whose bytes have the fingerprint of this version's file;
 * - `none`: a page, or a file without a known fingerprint, which may change under the same address.
 */
export type ReuseRule = 'same-address' | 'same-content' | 'none';

export interface FileStep {
	readonly url: string;
	/** Pages and code: the version is not installed without them. A file of `static/` may be missing. */
	readonly required: boolean;
	readonly reuse: ReuseRule;
	/** Fingerprint of this version's file, for `same-content` only. */
	readonly fingerprint: string | null;
	/**
	 * `reload` skips the HTTP cache, which may still hold the previous page or voice under the same
	 * address; it can only hold this very file of `/_app/immutable/`.
	 */
	readonly cacheMode: 'reload' | 'default';
}

/** Fingerprint of each file of `static/`, by its address from the root of the site, base left out. */
export type FileFingerprints = Readonly<Record<string, string>>;

/** Every file the version keeps, and how to get it. */
export function planInstall(site: SiteFiles, fingerprints: FileFingerprints): FileStep[] {
	const { required, optional } = precacheUrls(site);
	const immutable = `${site.base}${IMMUTABLE_DIR}`;
	const step = (url: string, isRequired: boolean): FileStep => {
		if (url.startsWith(immutable)) {
			return {
				url,
				required: isRequired,
				reuse: 'same-address',
				fingerprint: null,
				cacheMode: 'default'
			};
		}
		const path = url.startsWith(`${site.base}/`) ? url.slice(site.base.length) : null;
		const fingerprint = path === null ? undefined : fingerprints[path];
		return fingerprint === undefined
			? { url, required: isRequired, reuse: 'none', fingerprint: null, cacheMode: 'reload' }
			: { url, required: isRequired, reuse: 'same-content', fingerprint, cacheMode: 'reload' };
	};
	return [...required.map((url) => step(url, true)), ...optional.map((url) => step(url, false))];
}

/** The caches as the service worker sees them, during the installation of a version. */
export interface InstallCaches {
	/** Whether this version's cache already holds the file, kept by an earlier, unfinished attempt. */
	has(url: string): Promise<boolean>;
	/** Copies of the file in the other caches of the site: older versions, unfinished attempts. */
	older(url: string): Promise<readonly Response[]>;
	/** Writes a copy into this version's cache. */
	put(url: string, response: Response): Promise<void>;
	/** Fetches the file into this version's cache; rejects when the answer is not a success. */
	download(url: string, cacheMode: FileStep['cacheMode']): Promise<void>;
}

export type FileOutcome = 'kept' | 'copied' | 'downloaded' | 'failed';

export interface InstallOutcome {
	/** Each file and how it was got, in the order of the plan. */
	readonly files: readonly { readonly url: string; readonly outcome: FileOutcome }[];
	/** Required files that could not be got: the version is not installed. */
	readonly failed: readonly string[];
	/** Every required file is in this version's cache: offline play can be announced ready. */
	readonly complete: boolean;
}

/** SHA-256 of the bytes, in lowercase hexadecimal, as `tools/lib/static-fingerprints.js` writes it. */
export async function fingerprintOf(bytes: ArrayBuffer): Promise<string> {
	const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
	return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function isSameFile(step: FileStep, copy: Response): Promise<boolean> {
	if (!copy.ok) return false;
	if (step.reuse === 'same-address') return true;
	if (step.reuse !== 'same-content' || step.fingerprint === null) return false;
	return (await fingerprintOf(await copy.clone().arrayBuffer())) === step.fingerprint;
}

async function getFile(step: FileStep, caches: InstallCaches): Promise<FileOutcome> {
	if (await caches.has(step.url)) return 'kept';
	if (step.reuse !== 'none') {
		for (const copy of await caches.older(step.url)) {
			if (!(await isSameFile(step, copy))) continue;
			await caches.put(step.url, copy);
			return 'copied';
		}
	}
	await caches.download(step.url, step.cacheMode);
	return 'downloaded';
}

/**
 * Gets every file of the plan into this version's cache, each on its own: a file that fails costs
 * only itself, and what was got stays for the next attempt, which starts from there. The version
 * counts as installed only when every required file is in.
 */
export async function installFiles(
	steps: readonly FileStep[],
	caches: InstallCaches
): Promise<InstallOutcome> {
	const files = await Promise.all(
		steps.map(async (step) => {
			try {
				return { url: step.url, outcome: await getFile(step, caches) };
			} catch {
				return { url: step.url, outcome: 'failed' as const };
			}
		})
	);
	const failed = files
		.filter((file, index) => file.outcome === 'failed' && steps[index]?.required)
		.map((file) => file.url);
	return { files, failed, complete: failed.length === 0 };
}
