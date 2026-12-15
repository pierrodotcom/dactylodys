<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import Companion from './Companion.svelte';

	type CompanionProps = ComponentProps<typeof Companion>;

	interface Props {
		mood?: CompanionProps['mood'];
		trick?: CompanionProps['trick'];
		lively?: boolean;
		/** `lg`: the home page, the companion growing with the screen; `md`: a screen of the game. */
		size?: 'md' | 'lg';
		/** What it says: read out as the text of the page, the companion itself being decoration. */
		children: Snippet;
	}

	let { mood = 'idle', trick = null, lively = false, size = 'md', children }: Props = $props();
</script>

<!-- The companion says a sentence in a bubble, side by side down to 320 pixels: its words wrap. -->
<div class="says" data-size={size}>
	<div class="greeter" aria-hidden="true" data-greeter>
		<Companion {mood} {trick} {lively} />
	</div>
	<div class="bubble">
		{@render children()}
		<svg class="tail" viewBox="0 0 16 16" focusable="false" aria-hidden="true">
			<path class="tail-fill" d="M0 0L5 15L16 0Z" />
			<path class="tail-line" d="M0 0L5 15L16 0" />
		</svg>
	</div>
</div>

<style>
	.says {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--dd-space-md);
		max-inline-size: 100%;
	}

	.greeter {
		flex: none;
		inline-size: var(--dd-size-companion);
		block-size: var(--dd-size-companion);
	}

	.says[data-size='lg'] .greeter {
		inline-size: var(--dd-size-home-companion);
		block-size: var(--dd-size-home-companion);
	}

	.greeter :global(svg.companion) {
		inline-size: 100%;
		block-size: 100%;
	}

	.bubble {
		position: relative;
		min-inline-size: 0;
		max-inline-size: var(--dd-size-content-max);
		padding: var(--dd-space-sm) var(--dd-space-md);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-bubble-border);
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-bubble-surface);
		color: var(--dd-color-bubble-text);
		font-size: var(--dd-font-size-lg);
		font-weight: var(--dd-font-weight-bold);
		text-align: start;
	}

	/* At the left of the bubble, halfway down, pointing to the companion. */
	.tail {
		position: absolute;
		inset-block: 0;
		inset-inline-start: calc(var(--dd-size-bubble-tail) * -1 + var(--dd-border-width-thick));
		inline-size: var(--dd-size-bubble-tail);
		block-size: var(--dd-size-bubble-tail);
		margin-block: auto;
		overflow: visible;
		rotate: 90deg;
	}

	.tail-fill {
		fill: var(--dd-color-bubble-surface);
	}

	.tail-line {
		fill: transparent;
		stroke: var(--dd-color-bubble-border);
		stroke-width: var(--dd-border-width-thick);
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
</style>
