<!--
	The end of the drawing (V-06): coloured, in a golden frame on the wall, under its little lamp.
	The companion admires it; the magic pencil and the eraser came too. The frame lands around it.
-->
<script lang="ts">
	import StoryDino from '$lib/ui/story/StoryDino.svelte';
	import DrawingArt from './DrawingArt.svelte';
	import Figure from './Figure.svelte';
	import { ERASER, PENCIL, SCENE, SPARK_HEART, SPARK_PATH } from './scenery';
	import {
		BENCH,
		BENCH_LEGS,
		FLOOR,
		FLOOR_SEAMS,
		FRAME,
		GALLERY_SPARKS,
		HANGER,
		LAMP,
		RAIL,
		WALL_STRIPES
	} from './gallery';
	import type { DrawingPicture } from './shapes';

	interface Props {
		picture: DrawingPicture;
		/** Calm motion: the frame fades in around the drawing. */
		still: boolean;
	}

	let { picture, still }: Props = $props();

	const uid = $props.id();
</script>

<svg
	class="gallery"
	viewBox="0 0 {SCENE.width} {SCENE.height}"
	focusable="false"
	aria-hidden="true"
	data-picture={picture.id}
	data-gallery
	data-still={still || undefined}
>
	<rect class="wall" x="0" y="0" width={SCENE.width} height={SCENE.height} />
	<path class="stripe" d={WALL_STRIPES} />
	<path class="floor" d={FLOOR} />
	<path class="seam" d={FLOOR_SEAMS} />
	<path class="rail line" d={RAIL} />

	<linearGradient id="{uid}-beam" x1="0" y1="0" x2="0" y2="1">
		<stop class="beam" offset="0" />
		<stop class="beam" offset="1" stop-opacity="0" />
	</linearGradient>
	<path d={LAMP.beam} fill="url(#{uid}-beam)" data-effect />

	<path class="shadow" d={FRAME.shadow} />
	<path class="mat" d={FRAME.mat} />
	<g transform={FRAME.picturePlace}>
		<DrawingArt {picture} share={1} colored still={true} />
	</g>

	<g class="frame" data-reward data-reward-variant="4">
		<path class="open string" d={HANGER} />
		<path class="gold" fill-rule="evenodd" d={FRAME.border} />
		<path class="shade" fill-rule="evenodd" d={FRAME.lowSide} />
		<path class="light" d={FRAME.gleam} />
		<path class="open fine" d={FRAME.groove} />
		<path class="open line" d={FRAME.outer} />
		<path class="open line" d={FRAME.inner} />
		{#each FRAME.corners as corner (corner)}
			<path class="gold-dark line" d={corner} />
		{/each}
	</g>

	<path class="shade-metal line" d={LAMP.shade} />

	{#each GALLERY_SPARKS as spark, index (spark.x)}
		<g transform="translate({spark.x} {spark.y}) scale({spark.scale})">
			<g data-reward data-reward-variant={index % 2 === 0 ? 3 : 1} data-effect>
				<path class="spark line" d={SPARK_PATH} />
				<path class="light" d={SPARK_HEART} />
			</g>
		</g>
	{/each}

	<StoryDino x={26} y={118} size={112} mood="cheer" />

	<path class="wood line" d={BENCH_LEGS} />
	<path class="wood line" d={BENCH} />
	<g transform="translate(418 187) scale(0.62)"><Figure figure={ERASER} /></g>
	<g transform="translate(456 200) rotate(-72) scale(0.72)"><Figure figure={PENCIL} /></g>
</svg>

<style>
	.gallery {
		display: block;
		inline-size: 100%;
		max-inline-size: var(--dd-size-scene-fit);
		block-size: auto;
		overflow: hidden;
		border-radius: var(--dd-radius-lg);
	}

	.wall {
		fill: var(--dd-color-drawing-gallery-wall);
	}

	.stripe {
		fill: var(--dd-color-drawing-gallery-stripe);
	}

	.floor {
		fill: var(--dd-color-drawing-wood);
	}

	.rail {
		fill: var(--dd-color-drawing-cream);
	}

	.line,
	.fine,
	.string,
	.seam {
		stroke: var(--dd-color-drawing-pencil);
		stroke-linejoin: round;
		stroke-linecap: round;
		stroke-width: calc(var(--dd-border-width-drawing-bold) * 0.5);
	}

	.fine,
	.string,
	.seam {
		stroke-width: calc(var(--dd-border-width-drawing-bold) * 0.3);
	}

	.open,
	.seam {
		fill: transparent;
	}

	.beam {
		stop-color: var(--dd-color-drawing-light);
		stop-opacity: var(--dd-opacity-drawing-light);
	}

	.shadow,
	.shade {
		fill: var(--dd-color-drawing-shade);
		fill-opacity: var(--dd-opacity-drawing-shade);
	}

	.light {
		fill: var(--dd-color-drawing-light);
		fill-opacity: var(--dd-opacity-drawing-light);
	}

	.mat {
		fill: var(--dd-color-drawing-paper);
	}

	.gold,
	.spark {
		fill: var(--dd-color-drawing-gold);
	}

	.gold-dark {
		fill: var(--dd-color-drawing-gold-dark);
	}

	.shade-metal {
		fill: var(--dd-color-drawing-metal);
	}

	.wood {
		fill: var(--dd-color-drawing-wood);
	}
</style>
