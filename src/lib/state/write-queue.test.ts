import { describe, expect, it } from 'vitest';
import { createProfile, withAdultWords, withGamePlayed, withLastGame } from './profile';
import { createMemoryProfileStore } from './stores';
import { createWriteQueue } from './write-queue';

const profile = createProfile({ id: 'a', name: 'Léa', now: 10, platform: 'pc' });
const other = createProfile({ id: 'b', name: 'Ali', now: 20, platform: 'pc' });

/** A device that refuses the next `refusals` writes, as a full one does. */
function setup(stored: readonly unknown[] = [profile, other]) {
	const store = createMemoryProfileStore(stored);
	const device = { refusals: 0, writes: 0 };
	const queue = createWriteQueue({
		update: (id, change) => {
			device.writes += 1;
			if (device.refusals === 0) return store.update(id, change);
			device.refusals -= 1;
			return Promise.reject(new DOMException('full', 'QuotaExceededError'));
		}
	});
	return { store, device, queue };
}

const played = (current: typeof profile) => withGamePlayed(current, 'rocket');
const chose = (game: string) => (current: typeof profile) => withLastGame(current, 'w', game);

describe('createWriteQueue', () => {
	it('gives the profile as the device holds it', async () => {
		const { store, queue } = setup();
		const outcome = await queue.write('a', played);
		expect(outcome).toEqual({ kind: 'stored', profile: played(profile) });
		expect(await store.get('a')).toEqual(played(profile));
	});

	it('makes a refused change again before the next one, in their order, each one once', async () => {
		const { store, device, queue } = setup();
		device.refusals = 2;
		expect(await queue.write('a', played)).toEqual({ kind: 'refused' });
		expect(await queue.write('a', chose('train'))).toEqual({ kind: 'refused' });
		expect(await store.get('a')).toEqual(profile);

		const expected = chose('tower')(chose('train')(played(profile)));
		expect(await queue.write('a', chose('tower'))).toEqual({ kind: 'stored', profile: expected });
		expect(await store.get('a')).toEqual(expected);

		await queue.write('a', played);
		expect((await store.get('a'))?.gamePlays).toEqual({ rocket: 2 });
	});

	it('keeps what another page stored between the refusal and the next write', async () => {
		const { store, device, queue } = setup();
		device.refusals = 1;
		await queue.write('a', played);
		await store.update('a', (current) => withAdultWords(current, ['chat']));
		await queue.write('a', chose('tower'));
		expect(await store.get('a')).toEqual(chose('tower')(played(withAdultWords(profile, ['chat']))));
	});

	it('shows a profile read again with the changes the device has not taken', async () => {
		const { device, queue } = setup();
		device.refusals = 1;
		await queue.write('a', played);
		expect(queue.withWaiting(profile)).toEqual(played(profile));
		expect(queue.withWaiting(other)).toEqual(other);
		await queue.write('a', chose('tower'));
		expect(queue.withWaiting(profile)).toEqual(profile);
	});

	it('writes what was refused for one player when another one plays', async () => {
		const { store, device, queue } = setup();
		device.refusals = 1;
		await queue.write('a', played);
		await queue.write('b', chose('tower'));
		expect(await store.get('a')).toEqual(played(profile));
		expect(await store.get('b')).toEqual(chose('tower')(other));
	});

	it('writes one after the other the changes made at once', async () => {
		const { store, queue } = setup();
		const outcomes = await Promise.all([
			queue.write('a', played),
			queue.write('a', chose('train')),
			queue.write('a', played)
		]);
		expect(outcomes.map((outcome) => outcome.kind)).toEqual(['stored', 'stored', 'stored']);
		expect(await store.get('a')).toEqual(played(chose('train')(played(profile))));
	});

	it('drops a change that makes no valid profile, and still writes the others', async () => {
		const { store, device, queue } = setup();
		device.refusals = 1;
		await queue.write('a', played);
		const impossible = queue.write('a', () => {
			throw new RangeError('no');
		});
		expect(await impossible).toEqual({ kind: 'dropped' });
		expect(await store.get('a')).toEqual(played(profile));
	});

	it('gives up on a profile another page removed, and never brings it back', async () => {
		const { store, device, queue } = setup();
		device.refusals = 1;
		await queue.write('a', played);
		await store.remove('a');
		expect(await queue.write('a', played)).toEqual({ kind: 'dropped' });
		expect(await store.get('a')).toBeNull();
		device.writes = 0;
		await queue.write('b', played);
		expect(device.writes).toBe(1);
	});

	it('gives up on a profile this version cannot open, left untouched', async () => {
		const { store, device, queue } = setup([{ ...profile, schemaVersion: 999 }, other]);
		expect(await queue.write('a', played)).toEqual({ kind: 'dropped' });
		device.writes = 0;
		await queue.write('b', played);
		expect(device.writes).toBe(1);
		expect(await store.listUnreadable()).toHaveLength(1);
	});
});
