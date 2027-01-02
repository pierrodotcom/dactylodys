import { answerWithin } from './storage-wait';
import { createMemoryProfileStore, type IndexedDbProfileStore } from './stores';
import type { Profile, ProfileStore, UnreadableProfile } from './types';

export interface OpenedProfileStore {
	readonly store: ProfileStore;
	readonly profiles: readonly Profile[];
	readonly unreadable: readonly UnreadableProfile[];
	/** The device refused, or said nothing in time: what is done now is not kept, and must be said. */
	readonly memoryOnly: boolean;
}

/**
 * Reads what the device holds, or goes on in memory when it refuses or stays silent. The choice is
 * made once for the visit: a device that answers afterwards is let go, never written from a memory
 * that did not know what it holds.
 */
export async function openProfileStore(
	device: IndexedDbProfileStore,
	timeoutMs: number
): Promise<OpenedProfileStore> {
	try {
		const [profiles, unreadable] = await answerWithin(
			Promise.all([device.list(), device.listUnreadable()]),
			timeoutMs
		);
		return { store: device, profiles, unreadable, memoryOnly: false };
	} catch {
		device.close();
		return {
			store: createMemoryProfileStore(),
			profiles: [],
			unreadable: [],
			memoryOnly: true
		};
	}
}
