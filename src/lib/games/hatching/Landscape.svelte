<svelte:options namespace="svg" />

<!-- The place where the eggs hatch (`shared/decor.ts`): a still landscape that fills the scene. -->
<script lang="ts">
	import type { DecorOf } from '../shared/decor';
	import { BEACH, NEST_SPRING, SCENE, SHELL, SNOW_NIGHT, VALLEY } from './decor';

	interface Props {
		decor: DecorOf<'hatching'>;
	}

	let { decor }: Props = $props();
</script>

{#snippet sunny(sun: { disc: string; light: string }, clouds: readonly string[])}
	<path class="sun outline" d={sun.disc} />
	<path class="light" d={sun.light} />
	{#each clouds as cloud (cloud)}
		<path class="cloud outline" d={cloud} />
	{/each}
{/snippet}

<g class="landscape" data-look={decor}>
	<rect class="sky" x="0" y="0" width={SCENE.width} height={SCENE.height} />
	{#if decor === 'valley'}
		{@render sunny(VALLEY.sun, VALLEY.clouds)}
		<path class="open fine" d={VALLEY.birds} />
		{#each VALLEY.smoke as puff (puff)}
			<path class="smoke fine" d={puff} />
		{/each}
		<path class="volcano outline" d={VALLEY.volcano} />
		<path class="lava fine" d={VALLEY.lava} />
		<path class="open fine" d={VALLEY.ridges} />
		<path class="hill-far outline" d={VALLEY.hillFar} />
		<path class="hill-near outline" d={VALLEY.hillNear} />
		<path class="open blade" d={VALLEY.tufts} />
		<path class="pebble outline" d={VALLEY.pebbles} />
		{#each VALLEY.fronds as frond (frond.leaf)}
			<path class="frond outline" d={frond.leaf} />
			<path class="open fine" d={frond.vein} />
		{/each}
	{:else if decor === 'nest'}
		{@render sunny(NEST_SPRING.sun, NEST_SPRING.clouds)}
		<path class="open fine" d={NEST_SPRING.birds} />
		<path class="hill-far outline" d={NEST_SPRING.hillFar} />
		<path class="hill-near outline" d={NEST_SPRING.hillNear} />
		<path class="open blade" d={NEST_SPRING.tufts} />
		{#each NEST_SPRING.flowers as flower (flower.heart)}
			{#each flower.petals as petal (petal)}
				<path class="petal-edge" d={petal} />
			{/each}
			{#each flower.petals as petal (petal)}
				<path class="petal" d={petal} />
			{/each}
			<path class="heart" d={flower.heart} />
		{/each}
	{:else if decor === 'beach'}
		{@render sunny(BEACH.sun, BEACH.clouds)}
		<path class="sea outline" d={BEACH.sea} />
		<path class="open foam" d={BEACH.waves} />
		<path class="wet" d={BEACH.wet} />
		<path class="sand outline" d={BEACH.sand} />
		<path class="open ripple" d={BEACH.ripples} />
		<g transform={BEACH.shell.place}>
			<path class="shell outline" d={SHELL.fan} />
			<path class="open fine" d={SHELL.ribs} />
		</g>
		<path class="starfish outline" d={BEACH.starfish} />
		<path class="dot" d={BEACH.starfishDots} />
	{:else}
		<path class="moon outline" d={SNOW_NIGHT.moon} />
		<path class="star" d={SNOW_NIGHT.stars} data-effect />
		<path class="star" d={SNOW_NIGHT.dots} />
		<path class="open flake" d={SNOW_NIGHT.flakes} />
		<path class="snow-far outline" d={SNOW_NIGHT.hillFar} />
		{#each SNOW_NIGHT.firs as fir (fir.tree)}
			<path class="trunk outline" d={fir.trunk} />
			<path class="fir outline" d={fir.tree} />
			<path class="snow fine" d={fir.snow} />
		{/each}
		<path class="snow outline" d={SNOW_NIGHT.hillNear} />
	{/if}
</g>

<style>
	path {
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	.outline,
	.fine {
		stroke: var(--dd-color-egg-line);
		stroke-width: var(--dd-border-width-thick);
	}

	.fine {
		stroke-width: var(--dd-border-width-thin);
	}

	.open {
		fill: transparent;
	}

	.light {
		fill: var(--dd-color-egg-light);
		fill-opacity: var(--dd-opacity-egg-light);
	}

	.sky {
		fill: var(--dd-color-decor-spring-sky);
	}

	[data-look='beach'] .sky {
		fill: var(--dd-color-decor-beach-sky);
	}

	[data-look='snow'] .sky {
		fill: var(--dd-color-decor-night-sky);
	}

	.sun {
		fill: var(--dd-color-decor-day-sun);
	}

	.cloud {
		fill: var(--dd-color-decor-day-cloud);
	}

	.volcano {
		fill: var(--dd-color-decor-valley-volcano);
	}

	.lava {
		fill: var(--dd-color-decor-valley-lava);
	}

	.smoke {
		fill: var(--dd-color-decor-valley-smoke);
	}

	.frond {
		fill: var(--dd-color-decor-valley-frond);
	}

	.hill-far {
		fill: var(--dd-color-decor-spring-hill);
	}

	.hill-near {
		fill: var(--dd-color-decor-meadow-grass);
	}

	.blade {
		stroke: var(--dd-color-decor-meadow-blade);
		stroke-width: var(--dd-border-width-thick);
	}

	.pebble {
		fill: var(--dd-color-decor-beach-pebble);
	}

	.petal-edge {
		fill: var(--dd-color-egg-line);
		stroke: var(--dd-color-egg-line);
		stroke-width: calc(var(--dd-border-width-thin) * 2);
	}

	.petal {
		fill: var(--dd-color-decor-meadow-petal);
	}

	.heart {
		fill: var(--dd-color-decor-meadow-heart);
	}

	.sea {
		fill: var(--dd-color-decor-beach-sea);
	}

	.wet {
		fill: var(--dd-color-decor-beach-wet);
	}

	.foam {
		stroke: var(--dd-color-decor-beach-foam);
		stroke-width: var(--dd-border-width-thick);
	}

	.sand {
		fill: var(--dd-color-decor-beach-sand);
	}

	.ripple {
		stroke: var(--dd-color-decor-beach-ripple);
		stroke-width: var(--dd-border-width-thick);
	}

	.shell {
		fill: var(--dd-color-decor-beach-shell);
	}

	.starfish {
		fill: var(--dd-color-decor-beach-starfish);
	}

	.dot {
		fill: var(--dd-color-egg-light);
	}

	.moon {
		fill: var(--dd-color-decor-night-moon);
	}

	.star {
		fill: var(--dd-color-decor-winter-flake);
	}

	.flake {
		stroke: var(--dd-color-decor-winter-flake);
		stroke-width: var(--dd-border-width-thin);
	}

	.snow-far {
		fill: var(--dd-color-decor-winter-snow-far);
	}

	.snow {
		fill: var(--dd-color-decor-winter-snow);
	}

	.fir {
		fill: var(--dd-color-decor-winter-evergreen);
	}

	.trunk {
		fill: var(--dd-color-decor-nest-twig);
	}
</style>
