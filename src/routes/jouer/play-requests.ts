/** A game asked for by the child, whose files are on their way. */
export interface PlayRequest {
	/** `false` once the child went elsewhere: the game must not start any more. */
	isWanted(): boolean;
	/** The wait is over: the game starts, or could not be loaded. */
	close(): void;
}

export interface PlayRequests {
	/** `null` while another game is on its way: the first press is the one that counts. */
	ask(): PlayRequest | null;
	/** The screen changed: what was asked from the one before is forgotten. */
	giveUp(): void;
	isWaiting(): boolean;
}

/**
 * The games asked for, one at a time. A game that loads slowly never starts on another screen or
 * for another lesson than the one it was asked for. `onchange` is told when a wait starts or ends.
 */
export function createPlayRequests(onchange: (waiting: boolean) => void): PlayRequests {
	let current: PlayRequest | null = null;

	function end() {
		current = null;
		onchange(false);
	}

	return {
		ask() {
			if (current !== null) return null;
			const request: PlayRequest = {
				isWanted: () => current === request,
				close: () => {
					if (current === request) end();
				}
			};
			current = request;
			onchange(true);
			return request;
		},
		giveUp() {
			if (current !== null) end();
		},
		isWaiting: () => current !== null
	};
}
