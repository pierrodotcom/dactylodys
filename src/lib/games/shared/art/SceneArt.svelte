<svelte:options namespace="svg" />

<!--
	Draws a scene kept as data (`art.ts`): every form with its outline, its shade and its lights, every
	part with its move. A move ends on the drawing as it is written, so that the scene stays, whole,
	until the next key.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { BABY_VARIANTS } from '../../hatching/shapes';
	import type { Form, Node } from './art';

	interface Props {
		nodes: readonly Node[];
		/** What the game itself draws in a slot of the scene. */
		slotted?: Snippet;
		/** Which baby dino of the egg game it is about: its colours cycle. */
		look?: number;
	}

	let { nodes, slotted, look = 0 }: Props = $props();

	const uid = $props.id();
</script>

{#snippet filled(shape: Form, id: string, outlined: boolean)}
	<path class="fill" data-tone={shape.tone} data-clear={shape.clear || undefined} d={shape.d} />
	{#if shape.shade !== '' || shape.marks.length > 0 || shape.lights.length > 0}
		<clipPath {id}><path d={shape.d} /></clipPath>
		<g clip-path="url(#{id})">
			{#each shape.marks as inner, index (index)}
				{@render filled(inner, `${id}-${index}`, true)}
			{/each}
			{#if shape.shade !== ''}
				<path class="shade" fill-rule="evenodd" d={shape.shade} />
			{/if}
			{#each shape.lights as light (light)}
				<path class="light" d={light} />
			{/each}
		</g>
	{/if}
	{#if outlined && shape.edge !== 'none'}
		<path class="stroke" data-tone="ink" data-width={shape.edge} d={shape.d} />
	{/if}
{/snippet}

{#snippet drawn(list: readonly Node[], id: string)}
	{#each list as node, index (index)}
		{@const name = `${id}-${index}`}
		{#if 'nodes' in node}
			<g transform={node.place}>
				{#if node.move}
					<g class="part" data-move={node.move} data-beat={node.beat ?? 0}>
						{@render drawn(node.nodes, name)}
					</g>
				{:else}
					{@render drawn(node.nodes, name)}
				{/if}
			</g>
		{:else if 'line' in node}
			<path class="stroke" data-tone={node.tone} data-width={node.width} d={node.line} />
		{:else if 'joined' in node}
			{#each node.joined as shape (shape.d)}
				<path class="underlay" d={shape.d} />
			{/each}
			{#each node.joined as shape, part (shape.d)}
				{@render filled(shape, `${name}-${part}`, false)}
			{/each}
		{:else if 'slot' in node}
			{@render slotted?.()}
		{:else}
			{@render filled(node, name, true)}
		{/if}
	{/each}
{/snippet}

<g class="art" data-look={Math.abs(look) % BABY_VARIANTS}>{@render drawn(nodes, uid)}</g>

<style>
	.art {
		--dd-baby-body: var(--dd-color-baby-a);
		--dd-baby-belly: var(--dd-color-baby-a-belly);
		--dd-baby-plate: var(--dd-color-baby-a-plate);
		--dd-baby-cheek: var(--dd-color-baby-a-cheek);
	}

	.art[data-look='1'] {
		--dd-baby-body: var(--dd-color-baby-b);
		--dd-baby-belly: var(--dd-color-baby-b-belly);
		--dd-baby-plate: var(--dd-color-baby-b-plate);
		--dd-baby-cheek: var(--dd-color-baby-b-cheek);
	}

	.art[data-look='2'] {
		--dd-baby-body: var(--dd-color-baby-c);
		--dd-baby-belly: var(--dd-color-baby-c-belly);
		--dd-baby-plate: var(--dd-color-baby-c-plate);
		--dd-baby-cheek: var(--dd-color-baby-c-cheek);
	}

	.art[data-look='3'] {
		--dd-baby-body: var(--dd-color-baby-d);
		--dd-baby-belly: var(--dd-color-baby-d-belly);
		--dd-baby-plate: var(--dd-color-baby-d-plate);
		--dd-baby-cheek: var(--dd-color-baby-d-cheek);
	}

	.stroke,
	.underlay {
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	.fill {
		fill: var(--dd-art-tone);
	}

	.fill[data-clear] {
		fill-opacity: var(--dd-opacity-scene-clear);
	}

	.stroke {
		fill: none;
		stroke: var(--dd-art-tone);
		stroke-width: var(--dd-border-width-thick);
	}

	.stroke[data-width='thin'] {
		stroke-width: var(--dd-border-width-thin);
	}

	.stroke[data-width='wide'] {
		stroke-width: var(--dd-border-width-target);
	}

	/* Under joined forms: only its outer half shows, one outline around them all. */
	.underlay {
		fill: var(--dd-color-scene-ink);
		stroke: var(--dd-color-scene-ink);
		stroke-width: calc(var(--dd-border-width-thick) * 2);
	}

	.shade {
		fill: var(--dd-color-scene-ink);
		fill-opacity: var(--dd-opacity-egg-shade);
	}

	.light {
		fill: var(--dd-color-scene-white);
		fill-opacity: var(--dd-opacity-egg-light);
	}

	[data-tone='ink'] {
		--dd-art-tone: var(--dd-color-scene-ink);
	}

	[data-tone='white'] {
		--dd-art-tone: var(--dd-color-scene-white);
	}

	[data-tone='cream'] {
		--dd-art-tone: var(--dd-color-scene-cream);
	}

	[data-tone='sand'] {
		--dd-art-tone: var(--dd-color-scene-sand);
	}

	[data-tone='grey'] {
		--dd-art-tone: var(--dd-color-scene-grey);
	}

	[data-tone='steel'] {
		--dd-art-tone: var(--dd-color-scene-steel);
	}

	[data-tone='slate'] {
		--dd-art-tone: var(--dd-color-scene-slate);
	}

	[data-tone='night'] {
		--dd-art-tone: var(--dd-color-scene-night);
	}

	[data-tone='glass'] {
		--dd-art-tone: var(--dd-color-scene-glass);
	}

	[data-tone='red'] {
		--dd-art-tone: var(--dd-color-scene-red);
	}

	[data-tone='coral'] {
		--dd-art-tone: var(--dd-color-scene-coral);
	}

	[data-tone='blush'] {
		--dd-art-tone: var(--dd-color-scene-blush);
	}

	[data-tone='pink'] {
		--dd-art-tone: var(--dd-color-scene-pink);
	}

	[data-tone='rose'] {
		--dd-art-tone: var(--dd-color-scene-rose);
	}

	[data-tone='orange'] {
		--dd-art-tone: var(--dd-color-scene-orange);
	}

	[data-tone='rust'] {
		--dd-art-tone: var(--dd-color-scene-rust);
	}

	[data-tone='peach'] {
		--dd-art-tone: var(--dd-color-scene-peach);
	}

	[data-tone='yellow'] {
		--dd-art-tone: var(--dd-color-scene-yellow);
	}

	[data-tone='gold'] {
		--dd-art-tone: var(--dd-color-scene-gold);
	}

	[data-tone='green'] {
		--dd-art-tone: var(--dd-color-scene-green);
	}

	[data-tone='leaf'] {
		--dd-art-tone: var(--dd-color-scene-leaf);
	}

	[data-tone='mint'] {
		--dd-art-tone: var(--dd-color-scene-mint);
	}

	[data-tone='moss'] {
		--dd-art-tone: var(--dd-color-scene-moss);
	}

	[data-tone='sea'] {
		--dd-art-tone: var(--dd-color-scene-sea);
	}

	[data-tone='sky'] {
		--dd-art-tone: var(--dd-color-scene-sky);
	}

	[data-tone='blue'] {
		--dd-art-tone: var(--dd-color-scene-blue);
	}

	[data-tone='lilac'] {
		--dd-art-tone: var(--dd-color-scene-lilac);
	}

	[data-tone='violet'] {
		--dd-art-tone: var(--dd-color-scene-violet);
	}

	[data-tone='wood'] {
		--dd-art-tone: var(--dd-color-scene-wood);
	}

	[data-tone='brown'] {
		--dd-art-tone: var(--dd-color-scene-brown);
	}

	[data-tone='soup'] {
		--dd-art-tone: var(--dd-color-recipe-soup);
	}

	[data-tone='shell'] {
		--dd-art-tone: var(--dd-color-egg-shell);
	}

	[data-tone='shell-spot'] {
		--dd-art-tone: var(--dd-color-egg-spot);
	}

	[data-tone='baby'] {
		--dd-art-tone: var(--dd-baby-body);
	}

	[data-tone='baby-belly'] {
		--dd-art-tone: var(--dd-baby-belly);
	}

	[data-tone='baby-plate'] {
		--dd-art-tone: var(--dd-baby-plate);
	}

	[data-tone='baby-cheek'] {
		--dd-art-tone: var(--dd-baby-cheek);
	}

	/* Each part moves for less than half of the scene, at once, a quarter or a half of it later. */
	.part {
		transform-box: fill-box;
		transform-origin: 50% 100%;
		animation-duration: calc(var(--dd-duration-scene) * 0.45);
		animation-delay: var(--dd-duration-reward-delay);
		animation-timing-function: var(--dd-easing-standard);
		animation-fill-mode: both;
	}

	.part[data-beat='1'] {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-scene) * 0.25);
	}

	.part[data-beat='2'] {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-scene) * 0.5);
	}

	.part[data-move='spin'],
	.part[data-move='shake'],
	.part[data-move='inflate'],
	.part[data-move='pop'] {
		transform-origin: 50% 50%;
	}

	[data-move='rise'] {
		animation-name: art-rise;
	}

	[data-move='drop'] {
		animation-name: art-drop;
	}

	[data-move='from-left'] {
		animation-name: art-from-left;
	}

	[data-move='from-right'] {
		animation-name: art-from-right;
	}

	[data-move='pop'] {
		animation-name: art-pop;
	}

	[data-move='inflate'] {
		animation-name: art-inflate;
	}

	[data-move='swing'] {
		animation-name: art-swing;
	}

	[data-move='shake'] {
		animation-name: art-shake;
	}

	[data-move='nod'] {
		animation-name: art-nod;
	}

	[data-move='hop'] {
		animation-name: art-hop;
	}

	[data-move='spin'] {
		animation-name: art-spin;
	}

	[data-move='float'] {
		animation-name: art-float;
	}

	[data-move='fade'] {
		animation-name: art-fade;
	}

	[data-move='part-left'] {
		animation-name: art-part-left;
	}

	[data-move='part-right'] {
		animation-name: art-part-right;
	}

	[data-move='stand'] {
		animation-name: art-stand;
	}

	[data-move='squash'] {
		animation-name: art-squash;
	}

	/* The doors of the lift: each shrinks toward its own side. */
	.part[data-move='part-left'] {
		transform-origin: 0 50%;
	}

	.part[data-move='part-right'] {
		transform-origin: 100% 50%;
	}

	@keyframes art-rise {
		0% {
			opacity: 0;
			translate: 0 90%;
		}

		20% {
			opacity: 100%;
		}

		70% {
			translate: 0 -5%;
		}

		100% {
			opacity: 100%;
			translate: 0 0;
		}
	}

	@keyframes art-drop {
		0% {
			opacity: 0;
			translate: 0 -120%;
			scale: 1;
		}

		20% {
			opacity: 100%;
		}

		55% {
			translate: 0 0;
			scale: 1.08 0.9;
		}

		75% {
			translate: 0 -8%;
			scale: 1;
		}

		100% {
			opacity: 100%;
			translate: 0 0;
			scale: 1;
		}
	}

	@keyframes art-from-left {
		0% {
			opacity: 0;
			translate: -110% 0;
			rotate: 0deg;
		}

		15% {
			opacity: 100%;
		}

		40% {
			translate: -45% -4%;
			rotate: -3deg;
		}

		80% {
			translate: 3% 0;
			rotate: 2deg;
		}

		100% {
			opacity: 100%;
			translate: 0 0;
			rotate: 0deg;
		}
	}

	@keyframes art-from-right {
		0% {
			opacity: 0;
			translate: 110% 0;
			rotate: 0deg;
		}

		15% {
			opacity: 100%;
		}

		40% {
			translate: 45% -4%;
			rotate: 3deg;
		}

		80% {
			translate: -3% 0;
			rotate: -2deg;
		}

		100% {
			opacity: 100%;
			translate: 0 0;
			rotate: 0deg;
		}
	}

	@keyframes art-pop {
		0% {
			opacity: 0;
			scale: 0.2;
		}

		40% {
			opacity: 100%;
		}

		65% {
			scale: 1.15;
		}

		100% {
			opacity: 100%;
			scale: 1;
		}
	}

	@keyframes art-inflate {
		0% {
			opacity: 0;
			scale: 0.1;
		}

		10% {
			opacity: 100%;
		}

		40% {
			scale: 0.5;
		}

		55% {
			scale: 0.45;
		}

		85% {
			scale: 1.06;
		}

		100% {
			opacity: 100%;
			scale: 1;
		}
	}

	@keyframes art-swing {
		0% {
			rotate: 0deg;
		}

		25% {
			rotate: -9deg;
		}

		50% {
			rotate: 7deg;
		}

		75% {
			rotate: -4deg;
		}

		100% {
			rotate: 0deg;
		}
	}

	@keyframes art-shake {
		0% {
			rotate: 0deg;
			translate: 0 0;
		}

		20% {
			rotate: -3deg;
			translate: -2% 0;
		}

		40% {
			rotate: 3deg;
			translate: 2% 0;
		}

		60% {
			rotate: -3deg;
			translate: -2% 0;
		}

		80% {
			rotate: 2deg;
			translate: 1% 0;
		}

		100% {
			rotate: 0deg;
			translate: 0 0;
		}
	}

	@keyframes art-nod {
		0% {
			rotate: 0deg;
		}

		35% {
			rotate: 5deg;
		}

		70% {
			rotate: -3deg;
		}

		100% {
			rotate: 0deg;
		}
	}

	@keyframes art-hop {
		0% {
			translate: 0 0;
			scale: 1;
		}

		12% {
			scale: 1.06 0.92;
		}

		35% {
			translate: 0 -14%;
			scale: 0.97 1.04;
		}

		55% {
			translate: 0 0;
			scale: 1.05 0.94;
		}

		75% {
			translate: 0 -6%;
			scale: 1;
		}

		100% {
			translate: 0 0;
			scale: 1;
		}
	}

	@keyframes art-spin {
		0% {
			rotate: 0deg;
		}

		100% {
			rotate: 360deg;
		}
	}

	@keyframes art-float {
		0% {
			translate: 0 0;
			rotate: 0deg;
		}

		35% {
			translate: 0 -8%;
			rotate: -3deg;
		}

		70% {
			translate: 0 4%;
			rotate: 2deg;
		}

		100% {
			translate: 0 0;
			rotate: 0deg;
		}
	}

	@keyframes art-fade {
		0% {
			opacity: 0;
		}

		100% {
			opacity: 100%;
		}
	}

	@keyframes art-part-left {
		0% {
			scale: 5 1;
		}

		100% {
			scale: 1;
		}
	}

	@keyframes art-part-right {
		0% {
			scale: 5 1;
		}

		100% {
			scale: 1;
		}
	}

	@keyframes art-stand {
		0% {
			opacity: 0;
			rotate: -80deg;
		}

		15% {
			opacity: 100%;
		}

		70% {
			rotate: 5deg;
		}

		100% {
			opacity: 100%;
			rotate: 0deg;
		}
	}

	@keyframes art-squash {
		0% {
			scale: 1;
		}

		25% {
			scale: 1.07 0.93;
		}

		50% {
			scale: 0.95 1.05;
		}

		75% {
			scale: 1.03 0.97;
		}

		100% {
			scale: 1;
		}
	}
</style>
