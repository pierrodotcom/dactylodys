<svelte:options namespace="svg" />

<!--
	The surprise scenes of 2026-12-14 on the wagon just hooked (ADR-034): what they draw behind the
	wagon (`back`) or on its load (`front`). The wagon's own movements stay in `Car.svelte`.
-->
<script lang="ts">
	import Cloud from './Cloud.svelte';
	import { CAT, GIRAFFE, GLOVE, HICCUP_BUBBLE, JACK, MUSIC_NOTES, POPCORN, RAIN } from './shapes';

	interface Props {
		play: string | undefined;
		layer: 'back' | 'front';
	}

	let { play, layer }: Props = $props();
</script>

{#if layer === 'back'}
	{#if play === 'giraffe-peek'}
		<g class="giraffe">
			<path class="part skin" d={GIRAFFE.neck} />
			<path class="spot" d={GIRAFFE.spots} />
			<path class="part fine" d={GIRAFFE.horns} />
			<path class="part spot thin" d={GIRAFFE.hornTips} />
			<path class="part skin" d={GIRAFFE.ear} />
			<g class="chew">
				<path class="part skin" d={GIRAFFE.head} />
				<path class="ink" d={GIRAFFE.eye} />
				<path class="ink" d={GIRAFFE.nostril} />
				<path class="part fine" d={GIRAFFE.smile} />
			</g>
		</g>
	{/if}
{:else if play === 'hiccup'}
	{#each [0, 1, 2] as index (index)}
		<path class="part bubble thin" data-index={index} d={HICCUP_BUBBLE} />
	{/each}
{:else if play === 'popcorn'}
	{#each POPCORN as piece (piece.index)}
		<path class="part corn" data-index={piece.index} d={piece.d} />
	{/each}
{:else if play === 'accordion'}
	{#each MUSIC_NOTES as note (note.index)}
		<g class="note" data-index={note.index}>
			<path class="ink" d={note.head} />
			<path class="stem" d={note.stem} />
		</g>
	{/each}
{:else if play === 'rain-umbrella'}
	<g class="rain-cloud">
		<Cloud puffs={RAIN.cloud} tone="sky" />
		{#each RAIN.drops as drop (drop.index)}
			<path class="drop" data-index={drop.index} d={drop.d} />
		{/each}
	</g>
	<g class="umbrella">
		<path class="stem" d={RAIN.handle} />
		<path class="part canopy" d={RAIN.canopy} />
		<path class="part fine" d={RAIN.ribs} />
	</g>
{:else if play === 'jack-in-box'}
	<g class="jack">
		<path class="spring" d={JACK.spring} />
		<g class="jack-head">
			<path class="part face" d={JACK.head} />
			<path class="cheek" d={JACK.cheeks} />
			<path class="ink" d={JACK.eyes} />
			<path class="part nose thin" d={JACK.nose} />
			<path class="part fine" d={JACK.smile} />
			<path class="part hat" d={JACK.hat} />
			<path class="part pompom thin" d={JACK.pompom} />
		</g>
	</g>
{:else if play === 'cat-nap'}
	<g class="cat">
		<path class="tail-line" d={CAT.tail} />
		<path class="tail" d={CAT.tail} />
		<path class="part fur" d={CAT.body} />
		<path class="part fine" d={CAT.stripes} />
		<path class="part fur" d={CAT.ears} />
		<path class="part fur" d={CAT.head} />
		<path class="part fine" d={CAT.eyes} />
		<path class="ink" d={CAT.nose} />
	</g>
	{#each CAT.snores as snore (snore.index)}
		<path class="snore" data-index={snore.index} d={snore.d} />
	{/each}
{:else if play === 'hand-wave'}
	<g class="glove">
		<path class="part sleeve" d={GLOVE.sleeve} />
		<g class="hand">
			<path class="part white" d={GLOVE.fingers} />
			<path class="part white" d={GLOVE.thumb} />
			<path class="part white" d={GLOVE.palm} />
			<path class="part fine" d={GLOVE.creases} />
		</g>
		<path class="part white" d={GLOVE.cuff} />
	</g>
{/if}

<style>
	.part,
	.stem,
	.spring,
	.tail-line {
		stroke: var(--dd-color-train-line);
		stroke-width: var(--dd-border-width-thick);
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	.thin,
	.fine {
		stroke-width: var(--dd-border-width-thin);
	}

	.fine,
	.stem,
	.spring,
	.tail-line,
	.tail,
	.drop,
	.snore {
		fill: transparent;
	}

	.ink {
		fill: var(--dd-color-train-line);
	}

	.skin {
		fill: var(--dd-color-train-giraffe);
	}

	.spot {
		fill: var(--dd-color-train-giraffe-spot);
	}

	.bubble {
		fill: var(--dd-color-train-glass);
	}

	.corn {
		fill: var(--dd-color-train-popcorn);
	}

	.canopy {
		fill: var(--dd-color-train-umbrella);
	}

	.drop {
		stroke: var(--dd-color-train-rain);
		stroke-width: var(--dd-border-width-target);
		stroke-linecap: round;
	}

	.spring {
		stroke: var(--dd-color-train-steel);
		stroke-width: var(--dd-border-width-target);
	}

	.face,
	.white {
		fill: var(--dd-color-train-light);
	}

	.cheek {
		fill: var(--dd-color-train-cheek);
	}

	.nose,
	.hat {
		fill: var(--dd-color-train-paint);
	}

	.pompom {
		fill: var(--dd-color-train-glow);
	}

	.fur,
	.tail {
		fill: var(--dd-color-train-cat);
	}

	.tail-line,
	.tail {
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	.tail-line {
		stroke-width: calc(var(--dd-border-width-thick) * 4);
	}

	.tail {
		stroke: var(--dd-color-train-cat);
		stroke-width: calc(var(--dd-border-width-thick) * 2);
	}

	.sleeve {
		fill: var(--dd-color-train-paint);
	}

	.snore {
		stroke: var(--dd-color-train-snore);
		stroke-width: var(--dd-border-width-target);
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	/* Every prop waits for the reward, like the scenes of the wagon. */
	.giraffe,
	.chew,
	.bubble,
	.corn,
	.note,
	.rain-cloud,
	.drop,
	.umbrella,
	.jack,
	.jack-head,
	.cat,
	.snore,
	.glove,
	.hand {
		transform-box: fill-box;
		transform-origin: 50% 100%;
		animation-duration: var(--dd-duration-scene);
		animation-delay: var(--dd-duration-reward-delay);
		animation-timing-function: var(--dd-easing-standard);
		animation-fill-mode: both;
	}

	/* A visit from the animal world: a giraffe looks over the wagon and chews, then goes down. */
	.giraffe {
		animation-name: grow-up;
	}

	.chew {
		transform-origin: 0 50%;
		animation-name: chew;
	}

	.bubble {
		transform-origin: 50% 50%;
		animation-name: hic;
		animation-duration: calc(var(--dd-duration-scene) / 3);
	}

	.bubble[data-index='1'] {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-scene) / 4);
	}

	.bubble[data-index='2'] {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-scene) / 2);
	}

	.corn {
		transform-origin: 50% 50%;
		animation-name: pop;
		animation-duration: calc(var(--dd-duration-scene) / 2);
	}

	.corn[data-index='1'] {
		animation-name: pop-high;
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-base));
	}

	.corn[data-index='2'] {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-slow));
	}

	.corn[data-index='3'] {
		animation-name: pop-high;
		animation-delay: calc(
			var(--dd-duration-reward-delay) + var(--dd-duration-slow) + var(--dd-duration-base)
		);
	}

	.note {
		animation-name: note-rises;
	}

	.note[data-index='1'] {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-slow));
	}

	.rain-cloud {
		transform-origin: 50% 50%;
		animation-name: cloud-comes;
	}

	.drop {
		animation-name: drip;
		animation-duration: calc(var(--dd-duration-scene) / 4);
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-scene) / 5);
		animation-iteration-count: 3;
	}

	.drop[data-index='1'] {
		animation-delay: calc(
			var(--dd-duration-reward-delay) + var(--dd-duration-scene) / 5 + var(--dd-duration-fast)
		);
	}

	.drop[data-index='2'] {
		animation-delay: calc(
			var(--dd-duration-reward-delay) + var(--dd-duration-scene) / 5 + var(--dd-duration-base)
		);
	}

	.umbrella {
		animation-name: umbrella-opens;
	}

	.jack {
		animation-name: spring-out;
	}

	.jack-head {
		transform-origin: 50% 100%;
		animation-name: head-bobs;
	}

	.cat {
		animation-name: cat-lands;
	}

	.snore {
		transform-box: fill-box;
		animation-name: note-rises;
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-scene) / 2);
	}

	.snore[data-index='1'] {
		animation-delay: calc(
			var(--dd-duration-reward-delay) + var(--dd-duration-scene) / 2 + var(--dd-duration-base)
		);
	}

	.glove {
		animation-name: grow-up;
	}

	.hand {
		animation-name: wave;
	}

	@keyframes grow-up {
		0% {
			scale: 1 0;
		}

		20%,
		80% {
			scale: 1 1;
		}

		100% {
			scale: 1 0;
		}
	}

	@keyframes chew {
		0%,
		25%,
		75%,
		100% {
			rotate: 0deg;
		}

		35%,
		55% {
			rotate: -6deg;
		}

		45%,
		65% {
			rotate: 4deg;
		}
	}

	@keyframes hic {
		0% {
			opacity: 0;
			scale: 0.3;
			translate: 0 0;
		}

		20% {
			opacity: 100%;
			scale: 1;
		}

		100% {
			opacity: 0;
			scale: 1.2;
			translate: 0 -200%;
		}
	}

	@keyframes pop {
		0% {
			opacity: 0;
			translate: 0 0;
			rotate: 0deg;
		}

		10% {
			opacity: 100%;
		}

		40% {
			translate: -60% -260%;
			rotate: -90deg;
		}

		80%,
		100% {
			opacity: 100%;
			translate: 0 0;
			rotate: -180deg;
		}
	}

	@keyframes pop-high {
		0% {
			opacity: 0;
			translate: 0 0;
			rotate: 0deg;
		}

		10% {
			opacity: 100%;
		}

		40% {
			translate: 60% -360%;
			rotate: 120deg;
		}

		80%,
		100% {
			opacity: 100%;
			translate: 0 0;
			rotate: 240deg;
		}
	}

	@keyframes note-rises {
		0% {
			opacity: 0;
			translate: 0 0;
		}

		20% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: 0 -120%;
		}
	}

	@keyframes cloud-comes {
		0% {
			opacity: 0;
			scale: 0.4;
		}

		15%,
		80% {
			opacity: 100%;
			scale: 1;
		}

		100% {
			opacity: 0;
			scale: 1;
		}
	}

	@keyframes drip {
		0% {
			opacity: 0;
			translate: 0 0;
		}

		20% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: 0 160%;
		}
	}

	@keyframes umbrella-opens {
		0%,
		22% {
			opacity: 0;
			scale: 0.1 0.6;
		}

		32% {
			opacity: 100%;
			scale: 1.1 1;
		}

		40%,
		88% {
			opacity: 100%;
			scale: 1;
		}

		100% {
			opacity: 0;
			scale: 0.3 1;
		}
	}

	@keyframes spring-out {
		0% {
			scale: 1 0;
		}

		16% {
			scale: 1 1.2;
		}

		26% {
			scale: 1 0.85;
		}

		36% {
			scale: 1 1.08;
		}

		46%,
		80% {
			scale: 1 1;
		}

		100% {
			scale: 1 0;
		}
	}

	@keyframes head-bobs {
		0%,
		40%,
		80%,
		100% {
			rotate: 0deg;
		}

		52% {
			rotate: -12deg;
		}

		66% {
			rotate: 10deg;
		}
	}

	@keyframes cat-lands {
		0% {
			opacity: 0;
			translate: 160% -160%;
			scale: 1;
		}

		10% {
			opacity: 100%;
		}

		28% {
			translate: 0 0;
			scale: 1;
		}

		34% {
			scale: 1.12 0.86;
		}

		44%,
		100% {
			opacity: 100%;
			translate: 0 0;
			scale: 1;
		}
	}

	@keyframes wave {
		0%,
		20%,
		80%,
		100% {
			rotate: 0deg;
		}

		30%,
		50%,
		70% {
			rotate: -18deg;
		}

		40%,
		60% {
			rotate: 18deg;
		}
	}
</style>
