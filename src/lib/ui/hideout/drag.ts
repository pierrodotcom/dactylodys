import type { Attachment } from 'svelte/attachments';

/*
 * Dragging an object of the hideout with a mouse, a finger or a pen (Pointer Events: the HTML
 * `draggable` attribute does not work with a finger). A press that hardly moves stays a click,
 * which takes the object without dragging it (WCAG 2.5.7). The element dragged sets
 * `touch-action: none`, so that a finger on it drags it instead of scrolling the page; elsewhere
 * the page scrolls as usual.
 */

export interface DragPoint {
	readonly x: number;
	readonly y: number;
}

export interface DragCallbacks {
	/** The hand moved far enough: the object is now dragged, from where it was pressed. */
	readonly start: (from: DragPoint) => void;
	readonly move: (to: DragPoint) => void;
	/** Let go after a drag. */
	readonly drop: (at: DragPoint) => void;
	/** The browser took the pointer away (another gesture): the object goes back. */
	readonly cancel: () => void;
}

/** Pixels the hand moves, pressed, before a press becomes a drag: below, it is a click. */
export const DRAG_THRESHOLD = 8;

export function movedFarEnough(
	from: DragPoint,
	to: DragPoint,
	threshold: number = DRAG_THRESHOLD
): boolean {
	return Math.hypot(to.x - from.x, to.y - from.y) >= threshold;
}

/**
 * After a drag, the browser may send a click where the hand was let go (on the object, or on the
 * page around it): it is not one, and it neither takes nor puts back anything. A click from the
 * keyboard (`detail` 0) is always one.
 */
function ignoreTheNextClick() {
	const ignore = (event: MouseEvent) => {
		if (event.detail === 0) {
			done();
			return;
		}
		event.stopPropagation();
		event.preventDefault();
		done();
	};
	const first = { capture: true };
	const done = () => {
		window.removeEventListener('click', ignore, first);
		window.removeEventListener('pointerdown', done, first);
		window.removeEventListener('keydown', done, first);
	};
	window.addEventListener('click', ignore, first);
	window.addEventListener('pointerdown', done, first);
	window.addEventListener('keydown', done, first);
}

/**
 * Lets the element be dragged. `read` gives what to do, or `null` when it cannot be dragged now.
 * The pointer is followed on the window: the drag goes on even if the element leaves the page.
 */
export function draggable(read: () => DragCallbacks | null): Attachment<HTMLElement> {
	return (node) => {
		let from: DragPoint | null = null;
		let pointerId: number | null = null;
		let dragging: DragCallbacks | null = null;

		const pointOf = (event: PointerEvent): DragPoint => ({ x: event.clientX, y: event.clientY });

		function stop() {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			from = null;
			pointerId = null;
			dragging = null;
		}

		function onDown(event: PointerEvent) {
			if (!event.isPrimary || event.button !== 0 || pointerId !== null) return;
			from = pointOf(event);
			pointerId = event.pointerId;
			window.addEventListener('pointermove', onMove);
			window.addEventListener('pointerup', onUp);
			window.addEventListener('pointercancel', onCancel);
		}

		function onMove(event: PointerEvent) {
			if (event.pointerId !== pointerId || from === null) return;
			if (dragging === null) {
				if (!movedFarEnough(from, pointOf(event))) return;
				dragging = read();
				if (dragging === null) {
					stop();
					return;
				}
				dragging.start(from);
			}
			event.preventDefault();
			dragging.move(pointOf(event));
		}

		function onUp(event: PointerEvent) {
			if (event.pointerId !== pointerId) return;
			const callbacks = dragging;
			stop();
			if (callbacks === null) return;
			ignoreTheNextClick();
			callbacks.drop(pointOf(event));
		}

		function onCancel(event: PointerEvent) {
			if (event.pointerId !== pointerId) return;
			const callbacks = dragging;
			stop();
			callbacks?.cancel();
		}

		node.addEventListener('pointerdown', onDown);
		// A drag under way goes on to its end, even if the element is drawn again meanwhile.
		return () => node.removeEventListener('pointerdown', onDown);
	};
}
