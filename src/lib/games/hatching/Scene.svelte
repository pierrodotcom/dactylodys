<!--
	The egg in its landscape (V-16): framed like the other games, so that the visitors and the scenes
	come in from the edge of a picture. At the end of the play, every baby hatched is in one big nest.
-->
<script lang="ts">
	import Companion from '$lib/ui/components/Companion.svelte';
	import BabyDino from '../rocket/BabyDino.svelte';
	import SceneArt from '../shared/art/SceneArt.svelte';
	import type { DecorOf } from '../shared/decor';
	import { isOver, isRewarded, type GameView } from '../shared/game-view';
	import { stageFor } from '../shared/stage';
	import { EGG_PLACE, FAMILY_NEST_PLACE, NEST_PLACE, SCENE } from './decor';
	import { HATCHING_ENCORE } from './encore';
	import HatchEgg from './HatchEgg.svelte';
	import Landscape from './Landscape.svelte';
	import { nestPlaces, type NestPlace } from './nest';
	import NestArt from './NestArt.svelte';
	import { BABY_VARIANTS, CRACK_COUNT } from './shapes';

	interface Props {
		view: GameView;
		decor?: DecorOf<'hatching'>;
	}

	/** The middle of the feet of a baby, in its own 120 x 150 drawing. */
	const BABY_FEET = { x: 60, y: 128 } as const;

	let { view, decor = 'valley' }: Props = $props();

	const over = $derived(isOver(view));
	const rewarded = $derived(isRewarded(view));
	const stage = $derived(rewarded ? 0 : stageFor(view.position, view.group.length, CRACK_COUNT));

	/** A scene of the second set takes the place of the egg (ADR-116). */
	const encore = $derived(
		rewarded && !view.reducedMotion && view.scene.kind === 'scene'
			? HATCHING_ENCORE[view.scene.id]
			: undefined
	);

	function babyPlace({ x, y, scale }: NestPlace): string {
		return `translate(${x - BABY_FEET.x * scale} ${y - BABY_FEET.y * scale}) scale(${scale})`;
	}
</script>

<div class="hatch-scene" data-decor={decor} data-still={view.reducedMotion || undefined}>
	<svg
		class="picture"
		viewBox="0 0 {SCENE.width} {SCENE.height}"
		focusable="false"
		aria-hidden="true"
	>
		<Landscape {decor} />
		{#if over}
			<g transform={FAMILY_NEST_PLACE}><NestArt layer="back" /></g>
			{#each nestPlaces(view.total) as place (place.index)}
				<g transform={babyPlace(place)}>
					<g class="baby" data-reward data-reward-variant="7" data-nest-baby>
						<BabyDino look={(view.playOffset + place.index) % BABY_VARIANTS} />
					</g>
				</g>
			{/each}
			<g transform={FAMILY_NEST_PLACE}><NestArt layer="front" /></g>
		{:else if encore && view.scene.kind === 'scene'}
			<g data-scene={view.scene.id}><SceneArt nodes={encore} look={view.rewardIndex} /></g>
		{:else}
			{#if decor === 'nest'}
				<g transform={NEST_PLACE}><NestArt layer="back" /></g>
			{/if}
			<svg {...EGG_PLACE} overflow="visible">
				<HatchEgg
					{stage}
					hatched={rewarded}
					variant={view.rewardIndex}
					still={view.reducedMotion}
					scene={view.scene}
					big
				/>
			</svg>
			{#if decor === 'nest'}
				<g transform={NEST_PLACE}><NestArt layer="front" /></g>
			{/if}
		{/if}
	</svg>
	<div class="companion">
		<Companion mood={view.mood} />
	</div>
</div>

<style>
	.hatch-scene {
		position: relative;
		inline-size: 100%;
		max-inline-size: var(--dd-size-scene-fit);
		overflow: hidden;
		border-radius: var(--dd-radius-lg);
	}

	.picture {
		display: block;
		inline-size: 100%;
		block-size: auto;
	}

	/* On the near ground, right of the egg: it looks on, and shows how a key went. */
	.companion {
		position: absolute;
		inset-block-end: var(--dd-space-xs);
		inset-inline-end: var(--dd-space-xs);
		inline-size: var(--dd-size-hatching-companion);
		aspect-ratio: 1;
		--dd-size-companion: var(--dd-size-river-companion-fill);
	}
</style>
