/** The storage of the device said nothing in time: neither an answer nor a refusal. */
export class SilentStorageError extends Error {
	constructor(timeoutMs: number) {
		super(`The storage did not answer within ${timeoutMs} ms`);
		this.name = 'SilentStorageError';
	}
}

/** What the storage answers; rejected when it stays silent, so that the child never waits for ever. */
export function answerWithin<T>(pending: Promise<T>, timeoutMs: number): Promise<T> {
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => reject(new SilentStorageError(timeoutMs)), timeoutMs);
		pending.then(resolve, reject).finally(() => clearTimeout(timer));
	});
}
