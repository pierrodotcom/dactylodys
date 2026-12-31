import { describe, expect, it, vi } from 'vitest';
import { lazy, loadInTurn } from './lazy';

describe('lazy', () => {
	it('fetches nothing until it is asked, then once', async () => {
		const source = vi.fn(() => Promise.resolve({ default: 'panel' }));
		const panel = lazy(source);
		expect(panel.current).toBeUndefined();
		expect(source).not.toHaveBeenCalled();
		await Promise.all([panel.load(), panel.load()]);
		await panel.load();
		expect(panel.current).toBe('panel');
		expect(source).toHaveBeenCalledOnce();
	});

	it('says that the fetch failed, and tries again when asked again', async () => {
		const source = vi
			.fn<() => Promise<{ default: string }>>()
			.mockRejectedValueOnce(new Error('offline'))
			.mockResolvedValueOnce({ default: 'panel' });
		const panel = lazy(source);
		await panel.load();
		expect(panel.failed).toBe(true);
		await panel.load();
		expect(panel.failed).toBe(false);
		expect(panel.current).toBe('panel');
	});
});

describe('loadInTurn', () => {
	it('waits for one before it asks for the next, and goes on after a failure', async () => {
		const order: string[] = [];
		const item = (name: string, fails = false) =>
			lazy(async () => {
				order.push(`${name} asked`);
				await Promise.resolve();
				order.push(`${name} over`);
				if (fails) throw new Error(name);
				return { default: name };
			});
		await loadInTurn([item('a', true), item('b')]);
		expect(order).toEqual(['a asked', 'a over', 'b asked', 'b over']);
	});
});
