<script lang="ts">
	import { m } from '$lib/paraglide/messages.js';
	import { readDurationToken } from '$lib/ui/motion';

	interface Props {
		/** The files of a game are on their way. */
		loading: boolean;
	}

	/** A wait that lasts longer than this is told: a game already on the device never flashes it. */
	const NOTICE_TOKEN = '--dd-duration-busy-notice';

	let { loading }: Props = $props();
	let told = $state(false);

	$effect(() => {
		if (!loading) return;
		const timer = setTimeout(() => (told = true), readDurationToken(NOTICE_TOKEN));
		return () => {
			clearTimeout(timer);
			told = false;
		};
	});
</script>

<!-- Over the screen, at its bottom: nothing of the screen moves when it comes and goes. -->
<div class="zone" role="status" data-game-loading>
	{#if told}
		<p>{m.play_loading()}</p>
	{/if}
</div>

<style>
	.zone {
		position: fixed;
		inset-inline: 0;
		inset-block-end: var(--dd-space-lg);
		z-index: var(--dd-z-index-overlay);
		display: grid;
		justify-items: center;
		pointer-events: none;
	}

	p {
		padding: var(--dd-space-md) var(--dd-space-xl);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-accent-base);
		border-radius: var(--dd-radius-pill);
		background-color: var(--dd-color-surface-raised);
		color: var(--dd-color-text-primary);
		font-size: var(--dd-font-size-lg);
		font-weight: var(--dd-font-weight-bold);
	}
</style>
