import { parseProfile } from './profile';
import { UnreadableProfileError } from './stores';
import type { Profile, ProfileStore } from './types';

export type ProfileChange = (current: Profile) => Profile;

/** What became of a change handed to the queue. */
export type WriteOutcome =
	| { readonly kind: 'stored'; readonly profile: Profile }
	/** The device refused to write: the change is kept, and made again before the next one. */
	| { readonly kind: 'refused' }
	/** It can never be written: its profile is gone or unreadable, or the change makes no valid one. */
	| { readonly kind: 'dropped' };

export interface WriteQueue {
	/** Makes the change on the profile as the device holds it, after those refused before it. */
	write(id: string, change: ProfileChange): Promise<WriteOutcome>;
	/** The profile read from the device, with the changes it has not taken yet: what is shown. */
	withWaiting(stored: Profile): Profile;
}

interface Waiting {
	readonly id: string;
	readonly change: ProfileChange;
	outcome: WriteOutcome;
}

const REFUSED: WriteOutcome = { kind: 'refused' };
const DROPPED: WriteOutcome = { kind: 'dropped' };

/** What the change makes of `current`; `null` when it makes no valid profile of it. */
function attempted(current: Profile, change: ProfileChange): Profile | null {
	try {
		return parseProfile(change(current));
	} catch {
		return null;
	}
}

/**
 * The changes on their way to the device, written one after the other. One the device refuses (it
 * is full, for a moment) is not lost: it is made again, in its order, at the next write. Each one is
 * made on the profile the device holds at that time, never on a copy: what another page stored
 * meanwhile stays (`ProfileStore.update`).
 */
export function createWriteQueue(store: Pick<ProfileStore, 'update'>): WriteQueue {
	let waiting: readonly Waiting[] = [];
	let last: Promise<void> = Promise.resolve();

	async function writeAll(id: string): Promise<void> {
		const batch = waiting.filter((item) => item.id === id);
		if (batch.length === 0) return;
		const impossible = new Set<Waiting>();
		let profile: Profile | null;
		try {
			profile = await store.update(id, (current) => {
				impossible.clear();
				return batch.reduce((made, item) => {
					const next = attempted(made, item.change);
					if (next === null) impossible.add(item);
					return next ?? made;
				}, current);
			});
		} catch (error) {
			if (!(error instanceof UnreadableProfileError)) {
				settle(impossible, DROPPED);
				return;
			}
			profile = null;
		}
		settle(impossible, DROPPED);
		settle(batch, profile === null ? DROPPED : { kind: 'stored', profile });
	}

	/** The items leave the queue, those still in it: each one has one outcome. */
	function settle(items: Iterable<Waiting>, outcome: WriteOutcome) {
		const over = new Set(items);
		for (const item of over) if (waiting.includes(item)) item.outcome = outcome;
		waiting = waiting.filter((item) => !over.has(item));
	}

	return {
		async write(id, change) {
			const item: Waiting = { id, change, outcome: REFUSED };
			waiting = [...waiting, item];
			// What was refused for another player of the device goes first.
			last = last.then(async () => {
				for (const player of new Set(waiting.map((entry) => entry.id))) await writeAll(player);
			});
			await last;
			return item.outcome;
		},
		withWaiting(stored) {
			return waiting
				.filter((item) => item.id === stored.id)
				.reduce((made, item) => attempted(made, item.change) ?? made, stored);
		}
	};
}
