import { describe, expect, it } from 'vitest';
import { createPlayRequests } from './play-requests';

function setup() {
	const waits: boolean[] = [];
	const requests = createPlayRequests((waiting) => waits.push(waiting));
	return { requests, waits };
}

describe('createPlayRequests', () => {
	it('keeps a request wanted until its game has started', () => {
		const { requests, waits } = setup();
		const request = requests.ask();
		expect(request?.isWanted()).toBe(true);
		expect(requests.isWaiting()).toBe(true);
		request?.close();
		expect(requests.isWaiting()).toBe(false);
		expect(waits).toEqual([true, false]);
	});

	it('gives up the request when the screen changes, and never wants it again', () => {
		const { requests, waits } = setup();
		const first = requests.ask();
		requests.giveUp();
		expect(first?.isWanted()).toBe(false);
		expect(waits).toEqual([true, false]);
		const second = requests.ask();
		expect(first?.isWanted()).toBe(false);
		expect(second?.isWanted()).toBe(true);
	});

	it('takes one request at a time: a second press while the game loads asks nothing', () => {
		const { requests } = setup();
		const first = requests.ask();
		expect(requests.ask()).toBeNull();
		expect(first?.isWanted()).toBe(true);
	});

	it('does not end the wait of a new request when an abandoned one ends', () => {
		const { requests, waits } = setup();
		const first = requests.ask();
		requests.giveUp();
		const second = requests.ask();
		first?.close();
		expect(second?.isWanted()).toBe(true);
		expect(waits).toEqual([true, false, true]);
	});

	it('says nothing when there is nothing to give up', () => {
		const { requests, waits } = setup();
		requests.giveUp();
		expect(waits).toEqual([]);
	});
});
