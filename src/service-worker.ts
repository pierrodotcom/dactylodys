/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

import { base, build, files, prerendered, version } from '$service-worker';
import { answerRange } from '$lib/offline/byte-range';
import { cacheName, homeCandidates, pageCandidates, staleCaches } from '$lib/offline/cache-plan';
import { installFiles, planInstall, type FileFingerprints } from '$lib/offline/install-plan';

/*
 * The whole game is kept at the first visit, then served from that copy (ADR-054).
 *
 * A new version never reaches a game in progress: there is no `skipWaiting()`, no `clients.claim()`
 * when a version replaces another, and the page never asks for a reload. The new worker installs
 * into its own cache, then waits until every tab of the old version is closed; the old cache stays
 * in place until then, so a page that is open keeps all its files. The next opening gets the new
 * version, whole.
 *
 * A new version copies from the older caches what has not changed, and a failed installation keeps
 * what it got for the next attempt (`install-plan.ts`).
 */

/** Fingerprints of the files of `static/`, written at build time (`vite.config.ts`). */
declare const __DACTYLODYS_STATIC_FINGERPRINTS__: FileFingerprints;

const sw = self as unknown as ServiceWorkerGlobalScope;

const CACHE = cacheName(version);
/** In development `build` is empty and files change all the time: the worker stays out of the way. */
const SERVING = build.length > 0;
/** The first worker of a site may take the page that installed it; a replacement never takes one. */
const FIRST_INSTALL = sw.registration.active === null;

async function install(): Promise<void> {
	const cache = await caches.open(CACHE);
	const older = await Promise.all(
		staleCaches(await caches.keys(), CACHE).map((name) => caches.open(name))
	);
	const plan = planInstall({ build, files, prerendered, base }, __DACTYLODYS_STATIC_FINGERPRINTS__);
	const outcome = await installFiles(plan, {
		has: async (url) => (await cache.match(url)) !== undefined,
		older: async (url) => {
			const copies = await Promise.all(older.map((kept) => kept.match(url)));
			return copies.filter((copy) => copy !== undefined);
		},
		put: (url, response) => cache.put(url, response),
		download: (url, cacheMode) => cache.add(new Request(url, { cache: cacheMode }))
	});
	// The version is not installed: the browser tries again at the next visit, from what was got.
	if (!outcome.complete) throw new Error(`Not kept for offline play: ${outcome.failed.join(' ')}`);
}

sw.addEventListener('install', (event) => {
	if (!SERVING) return;
	event.waitUntil(install());
});

sw.addEventListener('activate', (event) => {
	if (!SERVING) return;
	event.waitUntil(
		(async () => {
			for (const name of staleCaches(await caches.keys(), CACHE)) await caches.delete(name);
			if (FIRST_INSTALL) await sw.clients.claim();
		})()
	);
});

async function firstCached(cache: Cache, paths: readonly string[]): Promise<Response | undefined> {
	for (const path of paths) {
		const found = await cache.match(path);
		if (found) return found;
	}
	return undefined;
}

async function answer(request: Request): Promise<Response> {
	const cache = await caches.open(CACHE);
	const { pathname } = new URL(request.url);

	if (request.mode === 'navigate') {
		const page = await firstCached(cache, pageCandidates(pathname));
		// A page kept after a redirect (a host that adds a slash) cannot answer a navigation as it is.
		if (page) return page.redirected ? new Response(page.body, page) : page;
		try {
			return await fetch(request);
		} catch {
			const home = await firstCached(cache, homeCandidates(base));
			return home ?? Response.error();
		}
	}

	const kept = await cache.match(pathname);
	if (kept) return answerRange(kept, request.headers.get('Range'));
	return fetch(request);
}

sw.addEventListener('fetch', (event) => {
	const { request } = event;
	if (!SERVING || request.method !== 'GET') return;
	if (new URL(request.url).origin !== sw.location.origin) return;
	event.respondWith(answer(request));
});
