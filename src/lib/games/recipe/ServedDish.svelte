<svelte:options namespace="svg" />

<!-- The dish served at the end (V-06): on its big plate, everything the child has prepared. -->
<script lang="ts">
	import { ovalShape, starShape } from '../shared/decor-art';
	import IngredientShape from './IngredientShape.svelte';
	import { PLATE, pileOf } from './pile';

	interface Props {
		total: number;
		/** Rank of the first ingredient of this play. */
		offset: number;
	}

	let { total, offset }: Props = $props();

	const pile = $derived(pileOf(total, offset));
	const top = $derived(pile[0] ?? { x: PLATE.x, y: PLATE.y });

	const SHADOW = ovalShape(PLATE.x, PLATE.y + 17, PLATE.rx - 16, 6);
	const RIM = ovalShape(PLATE.x, PLATE.y, PLATE.rx, PLATE.ry);
	const FOOT = `M${PLATE.x - 62} ${PLATE.y + 10}Q${PLATE.x} ${PLATE.y + 24} ${PLATE.x + 62} ${PLATE.y + 10}L${PLATE.x + 52} ${PLATE.y + 18}Q${PLATE.x} ${PLATE.y + 25} ${PLATE.x - 52} ${PLATE.y + 18}Z`;
	const WELL = ovalShape(PLATE.x, PLATE.y - 1, PLATE.rx - 20, PLATE.ry - 5);
	const SAUCE = `M${PLATE.x - 98} ${PLATE.y - 2}C${PLATE.x - 90} ${PLATE.y - 12} ${PLATE.x + 90} ${PLATE.y - 12} ${PLATE.x + 98} ${PLATE.y - 2}C${PLATE.x + 100} ${PLATE.y + 5} ${PLATE.x + 74} ${PLATE.y + 5} ${PLATE.x + 60} ${PLATE.y + 5}C${PLATE.x + 48} ${PLATE.y + 13} ${PLATE.x + 34} ${PLATE.y + 7} ${PLATE.x + 12} ${PLATE.y + 7}C${PLATE.x - 10} ${PLATE.y + 14} ${PLATE.x - 40} ${PLATE.y + 7} ${PLATE.x - 62} ${PLATE.y + 5}C${PLATE.x - 82} ${PLATE.y + 7} ${PLATE.x - 100} ${PLATE.y + 5} ${PLATE.x - 98} ${PLATE.y - 2}Z`;
	const POLE = 'M0 6V-46';
	const PENNON = 'M0 -46L32 -36L0 -26Z';
	const PENNON_STAR = starShape(10, -36, 5);
</script>

<path class="shadow" d={SHADOW} />
<path class="china line" d={FOOT} />
<path class="china line" d={RIM} />
<path class="china-low" d={WELL} />
<path class="sauce fine" d={SAUCE} />
<g data-reward data-reward-variant="4" data-served>
	<g transform="translate({top.x} {top.y - 18})">
		<path class="open line" d={POLE} />
		<path class="pennon line" d={PENNON} />
		<path class="star" d={PENNON_STAR} />
	</g>
	{#each pile as item (item.variant)}
		<g transform="translate({item.x} {item.y}) scale({item.scale})">
			<IngredientShape variant={item.variant} stage={0} />
		</g>
	{/each}
</g>

<style>
	path {
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	.line,
	.fine {
		stroke: var(--dd-color-recipe-line);
		stroke-width: var(--dd-border-width-thick);
	}

	.fine {
		stroke-width: var(--dd-border-width-thin);
	}

	.open {
		fill: transparent;
	}

	.shadow {
		fill: var(--dd-color-recipe-line);
		fill-opacity: var(--dd-opacity-recipe-shadow);
	}

	.china {
		fill: var(--dd-color-wear-cream);
	}

	.china-low {
		fill: var(--dd-color-recipe-line);
		fill-opacity: var(--dd-opacity-recipe-tile);
	}

	.sauce,
	.pennon {
		fill: var(--dd-color-recipe-soup);
	}

	.star {
		fill: var(--dd-color-star-fill);
	}
</style>
