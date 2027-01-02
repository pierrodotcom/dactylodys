import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openProfileStore } from './open-store';
import { createProfile, renameProfile, updateSettings } from './profile';
import { createIndexedDbProfileStore } from './stores';

const TIMEOUT_MS = 20;
let databases = 0;

function freshName(): string {
	databases += 1;
	return `open-store-${databases}`;
}

const stored = updateSettings(createProfile({ id: 'a', name: 'Léa', now: 10, platform: 'pc' }), {
	theme: 'dark'
});

async function deviceHolding(databaseName: string) {
	const earlier = createIndexedDbProfileStore({ databaseName });
	await earlier.save(stored);
	earlier.close();
}

function recordsOf(databaseName: string) {
	const reader = createIndexedDbProfileStore({ databaseName });
	return reader.list().finally(() => reader.close());
}

/** From now on a database opens for real only once `answer` is called: a device that wakes up late. */
function silenceStorage(): { answer: () => Promise<void> } {
	const open = IDBFactory.prototype.open;
	const late: (() => Promise<void>)[] = [];
	const spy = vi.spyOn(IDBFactory.prototype, 'open').mockImplementation(function (
		this: IDBFactory,
		...args: Parameters<IDBFactory['open']>
	) {
		const given = {} as { -readonly [Key in keyof IDBOpenDBRequest]: IDBOpenDBRequest[Key] };
		late.push(
			() =>
				new Promise((resolve) => {
					const real = open.apply(this, args);
					real.onsuccess = () => {
						given.result = real.result;
						given.onsuccess?.call(real, new Event('success'));
						resolve();
					};
				})
		);
		return given;
	});
	return {
		answer: async () => {
			spy.mockRestore();
			for (const open of late) await open();
			// What was waiting for the database goes through.
			await new Promise((resolve) => setTimeout(resolve, TIMEOUT_MS));
		}
	};
}

afterEach(() => void vi.restoreAllMocks());

describe('openProfileStore', () => {
	it('opens the storage of the device, with what it holds', async () => {
		const databaseName = freshName();
		await deviceHolding(databaseName);
		const device = createIndexedDbProfileStore({ databaseName });
		const opened = await openProfileStore(device, TIMEOUT_MS * 50);
		expect(opened).toEqual({
			store: device,
			profiles: [stored],
			unreadable: [],
			memoryOnly: false
		});
		device.close();
	});

	it('goes on in memory when the device refuses', async () => {
		vi.spyOn(IDBFactory.prototype, 'open').mockImplementation(() => {
			throw new DOMException('refused', 'SecurityError');
		});
		const device = createIndexedDbProfileStore({ databaseName: freshName() });
		const opened = await openProfileStore(device, TIMEOUT_MS);
		expect(opened).toMatchObject({ profiles: [], unreadable: [], memoryOnly: true });
		expect(opened.store).not.toBe(device);
	});

	it('goes on in memory when the device stays silent, and leaves its data alone when it answers late', async () => {
		const databaseName = freshName();
		await deviceHolding(databaseName);
		const device = createIndexedDbProfileStore({ databaseName });
		const storage = silenceStorage();

		const opened = await openProfileStore(device, TIMEOUT_MS);
		expect(opened).toMatchObject({ profiles: [], unreadable: [], memoryOnly: true });

		// The same identifier as on the device: the worst that could be written over it.
		const copy = createProfile({ id: stored.id, name: 'Zoé', now: 99, platform: 'mac' });
		await opened.store.save(copy);
		await storage.answer();
		await opened.store.update(copy.id, (current) => renameProfile(current, 'Noé'));
		await opened.store.saveAll([{ ...copy, id: 'b' }]);
		await opened.store.remove(copy.id);

		expect(await recordsOf(databaseName)).toEqual([stored]);
	});

	it('lets go of a storage that answers too late: nothing keeps its database open', async () => {
		const databaseName = freshName();
		await deviceHolding(databaseName);
		const storage = silenceStorage();
		const close = vi.spyOn(IDBDatabase.prototype, 'close');
		await openProfileStore(createIndexedDbProfileStore({ databaseName }), TIMEOUT_MS);
		await storage.answer();
		expect(close).toHaveBeenCalled();
	});
});
