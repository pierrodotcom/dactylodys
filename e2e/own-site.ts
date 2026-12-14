import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { E2E_HOSTS, SITE_OUTPUT, siteOrigin } from '../tools/lib/e2e-site.js';
import { CONTENT_TYPES, fileFor } from '../tools/lib/static-site.js';

/*
 * A server of its own for a test that changes the site under the browser: a new version, a file
 * that fails. It serves the site of the tests as a static host serves it, on a port of its own: no
 * other test sees what it changes. It tells which files were asked for, and how many bytes went out.
 */

const SITE = fileURLToPath(new URL(`../${SITE_OUTPUT}/`, import.meta.url));
const BIND_ATTEMPTS = 10;
/**
 * Ports the browsers refuse to open (« bad ports » of the Fetch standard) that the system may hand
 * out: on the machine of the project its range starts at 1024, and WebKit hung on port 6697.
 */
const BAD_PORTS = new Set([
	1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669,
	6679, 6697, 10080
]);

/**
 * What the HTTP cache of the browser may do with each file:
 * - `max-age=600`: keep it ten minutes without asking, as GitHub Pages allows;
 * - `no-cache`: ask the server each time, as once those ten minutes are over (the host sends no
 *   validator, so the whole file comes back).
 */
export type HostCaching = 'max-age=600' | 'no-cache';

export interface ServedFile {
	readonly path: string;
	readonly status: number;
	readonly bytes: number;
}

export interface OwnSite {
	readonly origin: string;
	/** The bytes of a file of the built site, as it is on disk. */
	read(path: string): Buffer;
	/** Answers a path with these bytes instead of the file of the built site. */
	replace(path: string, bytes: Buffer): void;
	/** Answers a path with an error, as an unstable network does, until `heal`. */
	fail(path: string): void;
	heal(path: string): void;
	/** Every answer since the last `forget`, in order. */
	served(): readonly ServedFile[];
	forget(): void;
	close(): Promise<void>;
}

function listen(server: Server, host: string, port: number): Promise<boolean> {
	return new Promise((resolve) => {
		server.once('error', () => resolve(false));
		server.listen({ host, port, exclusive: true }, () => resolve(true));
	});
}

function close(server: Server): Promise<void> {
	return new Promise((done) => {
		server.closeAllConnections();
		server.close(() => done());
	});
}

export async function serveOwnSite(caching: HostCaching): Promise<OwnSite> {
	const replaced = new Map<string, Buffer>();
	const failing = new Set<string>();
	let served: ServedFile[] = [];

	const read = (path: string): Buffer => {
		const found = fileFor(SITE, path);
		if (!found) throw new Error(`no such file in the site of the tests: ${path}`);
		return readFileSync(found.file);
	};
	const answer = (path: string): { status: number; body: Buffer; type: string } => {
		if (failing.has(path)) return { status: 503, body: Buffer.alloc(0), type: 'text/plain' };
		const found = fileFor(SITE, path);
		const body = replaced.get(path) ?? (found ? readFileSync(found.file) : undefined);
		if (!body) return { status: 404, body: Buffer.alloc(0), type: 'text/plain' };
		const type = CONTENT_TYPES[extname(found?.file ?? path)] ?? 'application/octet-stream';
		return { status: 200, body, type };
	};
	const handle: Parameters<typeof createServer>[1] = (request, response) => {
		const path = new URL(request.url ?? '/', 'http://site').pathname;
		const { status, body, type } = answer(path);
		const sent = request.method === 'HEAD' ? 0 : body.length;
		served.push({ path, status, bytes: sent });
		response.writeHead(status, {
			'Content-Type': type,
			'Content-Length': body.length,
			'Cache-Control': caching
		});
		response.end(sent === 0 ? undefined : body);
	};

	// The same port on both loopbacks, as the site of the tests (`tools/lib/e2e-site.js`). A bad port
	// stays bound until the end of the search, so that the system does not hand it out again.
	const refused: Server[] = [];
	for (let attempt = 0; attempt < BIND_ATTEMPTS; attempt++) {
		const servers: Server[] = [];
		let port = 0;
		for (const host of E2E_HOSTS) {
			const server = createServer(handle);
			if (!(await listen(server, host, port))) break;
			servers.push(server);
			port = (server.address() as AddressInfo).port;
			if (BAD_PORTS.has(port)) break;
		}
		if (BAD_PORTS.has(port)) {
			refused.push(...servers);
			continue;
		}
		if (servers.length < E2E_HOSTS.length) {
			await Promise.all(servers.map(close));
			continue;
		}
		await Promise.all(refused.map(close));
		return {
			origin: siteOrigin(port),
			read,
			replace: (path, bytes) => void replaced.set(path, bytes),
			fail: (path) => void failing.add(path),
			heal: (path) => void failing.delete(path),
			served: () => served,
			forget: () => void (served = []),
			close: async () => void (await Promise.all(servers.map(close)))
		};
	}
	await Promise.all(refused.map(close));
	throw new Error('no port free on both loopbacks');
}
