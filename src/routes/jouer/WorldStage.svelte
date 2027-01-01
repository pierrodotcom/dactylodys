<!--
	The companion in the place of its world (V-10): the picture of a result, framed, so that its dance
	never leaves the frame. A world without a picture keeps a plain ground.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { SCENE } from '$lib/games/hatching/decor';
	import Landscape from '$lib/games/hatching/Landscape.svelte';
	import { WORLD_STAGES } from './world-stage';

	interface Props {
		/** The theme of the world (`themeId`). */
		theme: string | undefined;
		children: Snippet;
	}

	const DINOSAURS = 'dinos';

	let { theme, children }: Props = $props();

	const shapes = $derived(theme === undefined ? undefined : WORLD_STAGES[theme]);
</script>

<div class="stage" data-world-stage={theme}>
	<svg
		class="place"
		viewBox="0 0 {SCENE.width} {SCENE.height}"
		preserveAspectRatio="xMidYMax slice"
		focusable="false"
		aria-hidden="true"
	>
		{#if theme === DINOSAURS}
			<Landscape decor="valley" />
		{:else if shapes}
			{#each shapes as shape, index (index)}
				<path
					d={shape.d}
					data-tone={shape.tone}
					data-plain={shape.plain || undefined}
					data-open={shape.open || undefined}
				/>
			{/each}
		{/if}
	</svg>
	<div class="front">{@render children()}</div>
</div>

<style>
	.stage {
		position: relative;
		overflow: hidden;
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-decor-spring-sky);
	}

	.place {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
	}

	.front {
		position: relative;
	}

	path {
		stroke: var(--dd-color-egg-line);
		stroke-width: var(--dd-border-width-thick);
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	[data-plain] {
		stroke: none;
	}

	[data-tone='sky'] {
		fill: var(--dd-color-decor-spring-sky);
	}

	[data-tone='sun'] {
		fill: var(--dd-color-decor-day-sun);
	}

	[data-tone='cloud'] {
		fill: var(--dd-color-decor-day-cloud);
	}

	[data-tone='hill'] {
		fill: var(--dd-color-decor-spring-hill);
	}

	[data-tone='grass'] {
		fill: var(--dd-color-decor-meadow-grass);
	}

	[data-tone='leaf'],
	[data-tone='green'] {
		fill: var(--dd-color-decor-valley-frond);
	}

	[data-tone='trunk'] {
		fill: var(--dd-color-decor-nest-twig);
	}

	[data-tone='wood'] {
		fill: var(--dd-color-recipe-wood);
	}

	[data-tone='wood-light'] {
		fill: var(--dd-color-recipe-wood-light);
	}

	[data-tone='wall'] {
		fill: var(--dd-color-world-stage-wall);
	}

	[data-tone='cream'] {
		fill: var(--dd-color-wear-cream);
	}

	[data-tone='red'] {
		fill: var(--dd-color-world-stage-red);
	}

	[data-tone='space'] {
		fill: var(--dd-color-sky-base);
	}

	[data-tone='star'] {
		fill: var(--dd-color-sky-star);
	}

	[data-tone='planet'] {
		fill: var(--dd-color-world-stage-planet);
	}

	[data-tone='planet-far'] {
		fill: var(--dd-color-world-stage-planet-far);
	}

	[data-tone='moon'] {
		fill: var(--dd-color-world-stage-moon);
	}

	[data-tone='crater'] {
		fill: var(--dd-color-world-stage-crater);
	}

	[data-tone='road'] {
		fill: var(--dd-color-world-stage-road);
	}

	[data-tone='line'] {
		fill: var(--dd-color-egg-line);
	}

	[data-open] {
		fill: transparent;
	}

	/* The joints of the tiles are hardly seen: nothing competes with the companion. */
	[data-tone='tile'] {
		stroke-opacity: var(--dd-opacity-recipe-tile);
	}
</style>
