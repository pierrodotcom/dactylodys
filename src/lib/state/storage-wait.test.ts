import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answerWithin, SilentStorageError } from './storage-wait';

describe('answerWithin', () => {
	beforeEach(() => void vi.useFakeTimers());
	afterEach(() => void vi.useRealTimers());

	it('gives the answer, or the refusal, as it comes', async () => {
		await expect(answerWithin(Promise.resolve('profiles'), 100)).resolves.toBe('profiles');
		await expect(answerWithin(Promise.reject(new Error('refused')), 100)).rejects.toThrow(
			'refused'
		);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('gives up on a storage that never answers', async () => {
		const waiting = expect(answerWithin(new Promise(() => {}), 100)).rejects.toThrow(
			SilentStorageError
		);
		await vi.advanceTimersByTimeAsync(100);
		await waiting;
	});
});
