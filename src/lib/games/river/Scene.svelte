<!--
	The river: objects float in from the left, one behind the other; the first one waits at the dock,
	above the companion, until its group is typed; then the companion fishes it out into the crate.
	Nothing ever floats away. The text to type stays in the text zone of the game.
-->
<script lang="ts">
	import Companion from '$lib/ui/components/Companion.svelte';
	import Bubble from '../shared/Bubble.svelte';
	import type { DecorOf } from '../shared/decor';
	import { isOver, isRewarded, pickCyclic, type GameView } from '../shared/game-view';
	import { BLANKET, BLANKET_ROWS, BLANKET_STRIPES } from './decor';
	import Floater from './Floater.svelte';
	import ObjectArt from './ObjectArt.svelte';
	import Riverbank from './Riverbank.svelte';
	import { SCENE, catchPlace, objectOf, probeOf, riverObjects } from './river';
	import { OBJECT_ARTS } from './shapes';
	import Surprise from './Surprise.svelte';
	import type { AgeBand } from '$lib/engine/progression/types';
	import { QUIPS } from './texts';

	interface Props {
		view: GameView;
		decor?: DecorOf<'river'>;
		/** Age group of the child: a bubble may have a variant for the older children. */
		ageBand?: AgeBand;
	}

	let { view, decor = 'day', ageBand }: Props = $props();

	const ENTRANCES = 4;

	const over = $derived(isOver(view));
	const rewarded = $derived(isRewarded(view));
	const objects = $derived(riverObjects(view));
	const sceneId = $derived(rewarded && view.scene.kind === 'scene' ? view.scene.id : undefined);
	const quip = $derived(pickCyclic(QUIPS, view.rewardIndex)?.(ageBand) ?? '');
</script>

<div
	class="river-scene"
	data-decor={decor}
	data-probe={probeOf(view)}
	data-still={view.reducedMotion || undefined}
>
	<svg
		class="river"
		viewBox="0 0 {SCENE.width} {SCENE.height}"
		focusable="false"
		aria-hidden="true"
	>
		<Riverbank {decor} near={over} />
		{#if over}
			<!-- The whole catch of the play, laid out on a blanket (V-06). -->
			<path class="cloth" d={BLANKET} />
			<path class="stripe" d={BLANKET_STRIPES} />
			<path class="stripe" d={BLANKET_ROWS} />
			<path class="hem" d={BLANKET} />
			{#each { length: view.total }, index (index)}
				{@const art = objectOf(OBJECT_ARTS, view, index)}
				{@const place = catchPlace(index, view.total)}
				{#if art}
					<g transform="translate({place.x} {place.y}) scale({place.scale})">
						<g data-reward data-reward-variant={index % ENTRANCES} data-catch>
							<ObjectArt {art} />
						</g>
					</g>
				{/if}
			{/each}
		{:else}
			{#each objects as object (object.index)}
				{@const art = objectOf(OBJECT_ARTS, view, object.index)}
				{#if art}
					<Floater {art} place={object.place} role={object.role} still={view.reducedMotion} />
				{/if}
			{/each}
			{#if sceneId}
				<Surprise {sceneId} />
			{/if}
		{/if}
	</svg>

	<div class="companion" data-beside={over || undefined}>
		<Companion mood={view.mood} />
	</div>

	{#if view.phase === 'celebrating'}
		<div class="bubble-row">
			<Bubble still={view.reducedMotion} compact>{quip}</Bubble>
		</div>
	{/if}
</div>

<style>
	.river-scene {
		position: relative;
		inline-size: 100%;
		max-inline-size: var(--dd-size-scene-fit);
		overflow: hidden;
		border-radius: var(--dd-radius-lg);
	}

	.river {
		display: block;
		inline-size: 100%;
		block-size: auto;
	}

	/* On the near bank, under the dock, in the middle of the scene. */
	.companion {
		position: absolute;
		inset-block-end: 0;
		inset-inline: 0;
		margin-inline: auto;
		inline-size: var(--dd-size-river-companion);
		aspect-ratio: 1;
		--dd-size-companion: var(--dd-size-river-companion-fill);
	}

	/* Beside the blanket, at the end. */
	.companion[data-beside] {
		margin-inline: auto var(--dd-space-xs);
	}

	.cloth,
	.stripe {
		fill: var(--dd-color-wear-cream);
	}

	.stripe {
		fill: var(--dd-color-river-blanket);
		fill-opacity: var(--dd-opacity-river-blanket);
	}

	.hem {
		fill: transparent;
		stroke: var(--dd-color-river-line);
		stroke-width: var(--dd-border-width-thick);
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}

	.bubble-row {
		position: absolute;
		inset-block-start: var(--dd-space-sm);
		inset-inline-start: var(--dd-space-sm);
		z-index: var(--dd-z-index-bubble);
	}
</style>
