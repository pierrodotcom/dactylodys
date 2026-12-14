import { createHash } from 'node:crypto';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
	fingerprintOf,
	installFiles,
	planInstall,
	type FileStep,
	type InstallCaches
} from './install-plan';

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

const site = {
	build: ['/base/_app/immutable/entry/start.abc.js', '/base/_app/immutable/assets/font.def.woff2'],
	files: ['/base/voice/fr/manifest.json', '/base/voice/fr/a1.mp3', '/base/icons/icon.png'],
	prerendered: ['/base/', '/base/jouer', '/base/credits', '/base/dev/traces'],
	base: '/base'
};
const fingerprints = {
	'/voice/fr/manifest.json': sha256('manifest'),
	'/voice/fr/a1.mp3': sha256('voice a1')
};

function stepOf(steps: readonly FileStep[], url: string): FileStep {
	const step = steps.find((candidate) => candidate.url === url);
	if (!step) throw new Error(`not in the plan: ${url}`);
	return step;
}

describe('planInstall', () => {
	const steps = planInstall(site, fingerprints);

	it('reuses a hashed file of /_app/immutable under the same address, and lets the HTTP cache serve it', () => {
		for (const url of site.build) {
			expect(stepOf(steps, url)).toEqual({
				url,
				required: true,
				reuse: 'same-address',
				fingerprint: null,
				cacheMode: 'default'
			});
		}
	});

	it('reuses a voice only by its content, and downloads it past the HTTP cache', () => {
		expect(stepOf(steps, '/base/voice/fr/a1.mp3')).toEqual({
			url: '/base/voice/fr/a1.mp3',
			required: false,
			reuse: 'same-content',
			fingerprint: sha256('voice a1'),
			cacheMode: 'reload'
		});
	});

	it('never reuses a page nor a file without fingerprint, and downloads them past the HTTP cache', () => {
		for (const url of ['/base/', '/base/jouer', '/base/credits', '/base/icons/icon.png']) {
			const step = stepOf(steps, url);
			expect(step.reuse, url).toBe('none');
			expect(step.cacheMode, url).toBe('reload');
		}
	});

	it('keeps the files and the order of the precache list, trial pages left out', () => {
		expect(steps.map((step) => step.url)).not.toContain('/base/dev/traces');
		expect(steps.filter((step) => step.required).map((step) => step.url)).toEqual([
			'/base/',
			'/base/jouer',
			'/base/credits',
			...site.build
		]);
		expect(steps.filter((step) => !step.required).map((step) => step.url)).toEqual(site.files);
	});

	it('takes an address under /_app/immutable for hashed only at the base of the site', () => {
		const atRoot = planInstall(
			{ build: ['/_app/immutable/chunks/x.js'], files: [], prerendered: [], base: '' },
			{}
		);
		expect(stepOf(atRoot, '/_app/immutable/chunks/x.js').reuse).toBe('same-address');
		const elsewhere = planInstall(
			{ ...site, build: ['/other/_app/immutable/x.js', '/base/_app/version.json'] },
			{}
		);
		expect(stepOf(elsewhere, '/other/_app/immutable/x.js').reuse).toBe('none');
		expect(stepOf(elsewhere, '/base/_app/version.json').reuse).toBe('none');
	});
});

describe('fingerprintOf', () => {
	it('writes the SHA-256 the build writes', async () => {
		const bytes = new TextEncoder().encode('voice a1');
		expect(await fingerprintOf(bytes.buffer)).toBe(sha256('voice a1'));
	});
});

/** The caches of a service worker and the network, in memory. */
function fakeWorld(network: Record<string, string>, olderCopies: Record<string, string>[] = []) {
	const current = new Map<string, string>();
	const failing = new Set<string>();
	const downloads: { url: string; cacheMode: string }[] = [];
	const caches: InstallCaches = {
		has: async (url) => current.has(url),
		older: async (url) =>
			olderCopies.flatMap((copies) => {
				const body = copies[url];
				return body === undefined ? [] : [new Response(body)];
			}),
		put: async (url, response) => void current.set(url, await response.text()),
		download: async (url, cacheMode) => {
			downloads.push({ url, cacheMode });
			const body = network[url];
			if (failing.has(url) || body === undefined) throw new Error(`network error: ${url}`);
			current.set(url, body);
		}
	};
	return { caches, current, failing, downloads };
}

describe('installFiles', () => {
	const steps = planInstall(site, fingerprints);
	const network = Object.fromEntries([
		...site.build.map((url) => [url, `code ${url}`]),
		...['/base/', '/base/jouer', '/base/credits'].map((url) => [url, `page ${url} v2`]),
		['/base/voice/fr/manifest.json', 'manifest'],
		['/base/voice/fr/a1.mp3', 'voice a1'],
		['/base/icons/icon.png', 'icon']
	]);
	const downloaded = (world: ReturnType<typeof fakeWorld>) => world.downloads.map((d) => d.url);

	it('copies a hashed file kept by an older version instead of downloading it', async () => {
		const start = site.build[0] as string;
		const world = fakeWorld(network, [{ [start]: `code ${start}` }]);
		const outcome = await installFiles(steps, world.caches);
		expect(downloaded(world)).not.toContain(start);
		expect(world.current.get(start)).toBe(`code ${start}`);
		expect(outcome.files.find((file) => file.url === start)?.outcome).toBe('copied');
		expect(outcome.complete).toBe(true);
	});

	it('downloads a hashed file no older cache holds, through the HTTP cache', async () => {
		const world = fakeWorld(network);
		await installFiles(steps, world.caches);
		for (const url of site.build) {
			expect(world.downloads).toContainEqual({ url, cacheMode: 'default' });
		}
	});

	it('downloads a page again past the HTTP cache, even when an older version kept one', async () => {
		const world = fakeWorld(network, [{ '/base/credits': 'page /base/credits v1' }]);
		await installFiles(steps, world.caches);
		expect(world.downloads).toContainEqual({ url: '/base/credits', cacheMode: 'reload' });
		expect(world.current.get('/base/credits')).toBe('page /base/credits v2');
	});

	it('copies a voice whose bytes are those of this version', async () => {
		const world = fakeWorld(network, [{ '/base/voice/fr/a1.mp3': 'voice a1' }]);
		await installFiles(steps, world.caches);
		expect(downloaded(world)).not.toContain('/base/voice/fr/a1.mp3');
		expect(world.current.get('/base/voice/fr/a1.mp3')).toBe('voice a1');
	});

	it('downloads a voice recorded again under the same name, never the older take', async () => {
		const world = fakeWorld(network, [
			{ '/base/voice/fr/a1.mp3': 'voice a1, first take' },
			{ '/base/voice/fr/a1.mp3': 'voice a1, second take' }
		]);
		await installFiles(steps, world.caches);
		expect(world.downloads).toContainEqual({ url: '/base/voice/fr/a1.mp3', cacheMode: 'reload' });
		expect(world.current.get('/base/voice/fr/a1.mp3')).toBe('voice a1');
	});

	it('takes the right copy when several older caches hold the same voice', async () => {
		const world = fakeWorld(network, [
			{ '/base/voice/fr/a1.mp3': 'voice a1, first take' },
			{ '/base/voice/fr/a1.mp3': 'voice a1' }
		]);
		await installFiles(steps, world.caches);
		expect(downloaded(world)).not.toContain('/base/voice/fr/a1.mp3');
		expect(world.current.get('/base/voice/fr/a1.mp3')).toBe('voice a1');
	});

	it('does not take an older answer that was not a success', async () => {
		const start = site.build[0] as string;
		const world = fakeWorld(network);
		const failedCopy: InstallCaches = {
			...world.caches,
			older: async () => [new Response('gone', { status: 404 })]
		};
		await installFiles(steps, failedCopy);
		expect(downloaded(world)).toContain(start);
		expect(world.current.get(start)).toBe(`code ${start}`);
	});

	it('keeps what it got when a required file fails, and is not ready', async () => {
		const world = fakeWorld(network);
		world.failing.add('/base/credits');
		const outcome = await installFiles(steps, world.caches);
		expect(outcome.complete).toBe(false);
		expect(outcome.failed).toEqual(['/base/credits']);
		expect([...world.current.keys()].sort()).toEqual(
			steps
				.map((step) => step.url)
				.filter((url) => url !== '/base/credits')
				.sort()
		);
	});

	it('starts the next attempt from what the failed one got', async () => {
		const world = fakeWorld(network);
		world.failing.add('/base/credits');
		await installFiles(steps, world.caches);
		world.failing.clear();
		world.downloads.length = 0;
		const outcome = await installFiles(steps, world.caches);
		expect(outcome.complete).toBe(true);
		expect(downloaded(world)).toEqual(['/base/credits']);
		expect(outcome.files.filter((file) => file.outcome === 'kept')).toHaveLength(steps.length - 1);
	});

	it('is ready without a file of static that fails', async () => {
		const world = fakeWorld(network);
		world.failing.add('/base/icons/icon.png');
		const outcome = await installFiles(steps, world.caches);
		expect(outcome.complete).toBe(true);
		expect(outcome.files.find((file) => file.url === '/base/icons/icon.png')?.outcome).toBe(
			'failed'
		);
	});

	it('is ready exactly when no required file failed, and every file got stays kept', async () => {
		const urls = steps.map((step) => step.url);
		await fc.assert(
			fc.asyncProperty(fc.subarray(urls), fc.subarray(urls), async (failing, olderKept) => {
				const older = Object.fromEntries(olderKept.map((url) => [url, network[url] as string]));
				const world = fakeWorld(network, [older]);
				for (const url of failing) world.failing.add(url);
				const outcome = await installFiles(steps, world.caches);

				const requiredFailed = steps.some(
					(step) =>
						step.required &&
						failing.includes(step.url) &&
						!(step.reuse !== 'none' && olderKept.includes(step.url))
				);
				expect(outcome.complete).toBe(!requiredFailed);
				for (const file of outcome.files) {
					expect(world.current.has(file.url)).toBe(file.outcome !== 'failed');
					if (file.outcome !== 'failed') {
						expect(world.current.get(file.url)).toBe(network[file.url]);
					}
				}

				world.failing.clear();
				world.downloads.length = 0;
				const again = await installFiles(steps, world.caches);
				expect(again.complete).toBe(true);
				const failedBefore = outcome.files.filter((file) => file.outcome === 'failed');
				expect(downloaded(world).sort()).toEqual(failedBefore.map((file) => file.url).sort());
			})
		);
	});
});
