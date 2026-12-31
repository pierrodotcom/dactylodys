import { createSubscriber } from 'svelte/reactivity';

/** A component fetched when it is needed, so that the page that may show it opens sooner. */
export interface Lazy<T> {
	/** The component once it is there; followed by the templates and effects that read it. */
	readonly current: T | undefined;
	/** The last fetch failed: `load` tries again. */
	readonly failed: boolean;
	/** Fetches it, once; never throws (`failed`). */
	load(): Promise<void>;
}

export function lazy<T>(source: () => Promise<{ readonly default: T }>): Lazy<T> {
	let current: T | undefined;
	let failed = false;
	let pending: Promise<void> | undefined;
	const readers = new Set<() => void>();
	const subscribe = createSubscriber((update) => {
		readers.add(update);
		return () => readers.delete(update);
	});

	async function fetchIt() {
		try {
			current = (await source()).default;
		} catch {
			failed = true;
			pending = undefined;
		}
		for (const update of [...readers]) update();
	}

	return {
		get current() {
			subscribe();
			return current;
		},
		get failed() {
			subscribe();
			return failed && current === undefined;
		},
		load() {
			pending ??= fetchIt();
			return pending;
		}
	};
}

/** Fetches them one after the other: a slow device keeps time for the child between two of them. */
export async function loadInTurn(items: Iterable<Lazy<unknown>>): Promise<void> {
	for (const item of items) await item.load();
}
