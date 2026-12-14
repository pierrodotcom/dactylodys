import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAG_THRESHOLD, draggable, movedFarEnough, type DragCallbacks } from './drag';

/** A pointer event as the browser sends it, without a browser. */
function pointer(type: string, x: number, y: number, extra: Record<string, unknown> = {}): Event {
	return Object.assign(new Event(type, { cancelable: true }), {
		isPrimary: true,
		button: 0,
		pointerId: 1,
		clientX: x,
		clientY: y,
		...extra
	});
}

function click(detail: number): Event {
	return Object.assign(new Event('click', { cancelable: true }), { detail });
}

let page: EventTarget;
let node: EventTarget;
let calls: string[];
let callbacks: DragCallbacks | null;
let detach: (() => void) | void;

beforeEach(() => {
	page = new EventTarget();
	vi.stubGlobal('window', page);
	node = new EventTarget();
	calls = [];
	callbacks = {
		start: ({ x, y }) => calls.push(`start ${x} ${y}`),
		move: ({ x, y }) => calls.push(`move ${x} ${y}`),
		drop: ({ x, y }) => calls.push(`drop ${x} ${y}`),
		cancel: () => calls.push('cancel')
	};
	detach = draggable(() => callbacks)(node as HTMLElement);
});

afterEach(() => {
	if (detach) detach();
	vi.unstubAllGlobals();
});

describe('movedFarEnough', () => {
	it('keeps a press that hardly moves a click', () => {
		expect(movedFarEnough({ x: 0, y: 0 }, { x: DRAG_THRESHOLD - 1, y: 0 })).toBe(false);
		expect(movedFarEnough({ x: 0, y: 0 }, { x: 0, y: DRAG_THRESHOLD })).toBe(true);
	});
});

describe('draggable', () => {
	it('drags only once the hand has moved far enough, then drops where it lets go', () => {
		node.dispatchEvent(pointer('pointerdown', 10, 10));
		page.dispatchEvent(pointer('pointermove', 12, 11));
		expect(calls).toEqual([]);
		page.dispatchEvent(pointer('pointermove', 40, 10));
		page.dispatchEvent(pointer('pointerup', 60, 30));
		expect(calls).toEqual(['start 10 10', 'move 40 10', 'drop 60 30']);
	});

	it('lets a press that does not move stay a click', () => {
		node.dispatchEvent(pointer('pointerdown', 10, 10));
		page.dispatchEvent(pointer('pointerup', 11, 10));
		expect(calls).toEqual([]);
		const clicked = click(1);
		page.dispatchEvent(clicked);
		expect(clicked.defaultPrevented).toBe(false);
	});

	it('swallows the click the browser sends after a drop, but not a click from the keyboard', () => {
		node.dispatchEvent(pointer('pointerdown', 0, 0));
		page.dispatchEvent(pointer('pointermove', 50, 0));
		page.dispatchEvent(pointer('pointerup', 50, 0));
		const keyboard = click(0);
		page.dispatchEvent(keyboard);
		expect(keyboard.defaultPrevented).toBe(false);

		node.dispatchEvent(pointer('pointerdown', 0, 0));
		page.dispatchEvent(pointer('pointermove', 50, 0));
		page.dispatchEvent(pointer('pointerup', 50, 0));
		const after = click(1);
		page.dispatchEvent(after);
		expect(after.defaultPrevented).toBe(true);
		const next = click(1);
		page.dispatchEvent(next);
		expect(next.defaultPrevented).toBe(false);
	});

	it('puts the object back when the browser takes the pointer away', () => {
		node.dispatchEvent(pointer('pointerdown', 0, 0));
		page.dispatchEvent(pointer('pointermove', 50, 0));
		page.dispatchEvent(pointer('pointercancel', 50, 0));
		page.dispatchEvent(pointer('pointerup', 50, 0));
		expect(calls).toEqual(['start 0 0', 'move 50 0', 'cancel']);
	});

	it('ignores another button, another finger, and an object that cannot be dragged now', () => {
		node.dispatchEvent(pointer('pointerdown', 0, 0, { button: 2 }));
		node.dispatchEvent(pointer('pointerdown', 0, 0, { isPrimary: false, pointerId: 2 }));
		page.dispatchEvent(pointer('pointermove', 50, 0, { pointerId: 2 }));
		expect(calls).toEqual([]);

		callbacks = null;
		node.dispatchEvent(pointer('pointerdown', 0, 0));
		page.dispatchEvent(pointer('pointermove', 50, 0));
		page.dispatchEvent(pointer('pointerup', 50, 0));
		expect(calls).toEqual([]);
	});

	it('finishes a drag under way after the element is drawn again', () => {
		node.dispatchEvent(pointer('pointerdown', 0, 0));
		page.dispatchEvent(pointer('pointermove', 50, 0));
		if (detach) detach();
		detach = undefined;
		page.dispatchEvent(pointer('pointerup', 70, 0));
		expect(calls).toEqual(['start 0 0', 'move 50 0', 'drop 70 0']);
		node.dispatchEvent(pointer('pointerdown', 0, 0));
		page.dispatchEvent(pointer('pointermove', 50, 0));
		expect(calls).toHaveLength(3);
	});
});
