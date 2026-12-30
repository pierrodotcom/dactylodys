/** States of an audio context that nothing has to wake: it is heard, or it is gone for good. */
const NOT_WAITING: ReadonlySet<string> = new Set(['running', 'closed']);

/** The part of `AudioContext` that waking it needs. */
interface Wakeable {
	readonly state: string;
	resume(): Promise<void>;
}

/**
 * Asks a context that stopped to sound again: `suspended` before the first gesture, and
 * `interrupted` on an iPhone or an iPad after a call or a locked screen, whatever a browser adds.
 */
export function wake(context: Wakeable): void {
	if (NOT_WAITING.has(context.state)) return;
	Promise.resolve(context.resume()).catch(() => undefined);
}
