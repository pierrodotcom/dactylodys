<script lang="ts">
	import { onMount, type Component } from 'svelte';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages.js';
	import Companion from '$lib/ui/components/Companion.svelte';
	import InfoLinks from '$lib/ui/components/InfoLinks.svelte';
	import LinkButton from '$lib/ui/components/LinkButton.svelte';
	import type { StoryPhase, StoryPictureSize } from '$lib/ui/story/phase';
	import { openingArts, STORY } from './jouer/story';

	type PictureProps = { art: string; size?: StoryPictureSize; phase?: StoryPhase };

	/** The worlds to come, each by the picture that opens it in the story: seen, not read. */
	const WORLDS = [...openingArts(STORY).values()];

	/** The companion is glad when « Jouer » is pointed at or reached with the keyboard. */
	let eager = $state(false);

	/**
	 * The drawings of the worlds weigh more than the rest of the page: they are fetched once the page
	 * is there, « Jouer » first. Their room is kept meanwhile, so that nothing moves when they come.
	 */
	let Picture = $state<Component<PictureProps> | null>(null);
	onMount(() => {
		void import('$lib/ui/story/StoryPicture.svelte').then((module) => (Picture = module.default));
	});
</script>

<svelte:head>
	<title>{m.app_name()}</title>
</svelte:head>

<div class="home">
	<main>
		<h1>{m.app_name()}</h1>
		<!-- The companion says the tagline; it waves once, then blinks now and then (motion allowing). -->
		<div class="welcome">
			<div class="greeter" aria-hidden="true" data-home-companion>
				<Companion mood={eager ? 'happy' : 'idle'} trick="wave" lively />
			</div>
			<div class="bubble">
				<p>{m.home_tagline()}</p>
				<svg class="tail" viewBox="0 0 16 16" focusable="false" aria-hidden="true">
					<path class="tail-fill" d="M0 0L5 15L16 0Z" />
					<path class="tail-line" d="M0 0L5 15L16 0" />
				</svg>
			</div>
		</div>
		<!-- Decorative: the worlds of the map, as postcards; the game says their names in its time. -->
		<div class="worlds" aria-hidden="true" data-home-worlds>
			{#each WORLDS as art (art)}
				<div class="world">
					{#if Picture}
						<Picture {art} size="small" phase="after" />
					{/if}
				</div>
			{/each}
		</div>
		<LinkButton
			size="lg"
			href={resolve('/jouer')}
			onfocus={() => (eager = true)}
			onblur={() => (eager = false)}
			onpointerenter={() => (eager = true)}
			onpointerleave={() => (eager = false)}
		>
			{m.home_play()}
		</LinkButton>
	</main>
	<!-- For the adults: discreet, below the game, never on the screens of the child. -->
	<footer>
		<p class="about">{m.home_about({ appName: m.app_name() })}</p>
		<InfoLinks />
	</footer>
</div>

<style>
	.home {
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		min-block-size: var(--dd-size-viewport-full);
	}

	main {
		display: grid;
		place-content: center;
		justify-items: center;
		gap: var(--dd-space-md);
		padding: var(--dd-space-lg);
		text-align: center;
	}

	h1 {
		font-size: var(--dd-font-size-3xl);
	}

	/* Side by side down to 320 pixels: the bubble narrows and its words wrap. */
	.welcome {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--dd-space-md);
		max-inline-size: 100%;
	}

	.greeter {
		flex: none;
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

	/* Six postcards on a laptop, three on a row of a phone; pinned a little askew, never moving. */
	.worlds {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--dd-space-md);
		max-inline-size: 100%;
		padding-block-end: var(--dd-space-sm);
	}

	/* The proportions of a page of the story (160 × 100), kept before its drawing comes. */
	.world {
		inline-size: var(--dd-size-home-world);
		aspect-ratio: 8 / 5;
		border-radius: var(--dd-radius-sm);
		background-color: var(--dd-color-story-paper);
		box-shadow: var(--dd-shadow-md);
		rotate: -3deg;
	}

	.world:nth-child(even) {
		translate: 0 var(--dd-space-sm);
		rotate: 2deg;
	}

	footer {
		display: grid;
		gap: var(--dd-space-xs);
		justify-items: center;
		padding: var(--dd-space-sm) var(--dd-space-lg);
		text-align: center;
	}

	.about {
		max-inline-size: var(--dd-size-page-wide);
		color: var(--dd-color-text-secondary);
		font-size: var(--dd-font-size-sm);
	}
</style>
