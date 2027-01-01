<svelte:options namespace="svg" />

<!-- The nest of straw: its back, drawn before what it holds, or its front rim, drawn after. -->
<script lang="ts">
	import { NEST } from './decor';

	interface Props {
		layer: 'back' | 'front';
	}

	let { layer }: Props = $props();

	const uid = $props.id();
</script>

{#if layer === 'back'}
	<path class="straw outline" d={NEST.back} />
	<path class="open straw-line" d={NEST.backStraws} />
{:else}
	<clipPath id="{uid}-rim"><path d={NEST.front} /></clipPath>
	<path class="straw" d={NEST.front} />
	<g clip-path="url(#{uid}-rim)">
		<path class="shade" d={NEST.frontShade} />
	</g>
	<path class="open straw-line" d={NEST.straws} />
	<path class="open outline" d={NEST.front} />
{/if}

<style>
	path {
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	.outline {
		stroke: var(--dd-color-egg-line);
		stroke-width: var(--dd-border-width-thick);
	}

	.open {
		fill: transparent;
	}

	.straw {
		fill: var(--dd-color-decor-nest-straw);
	}

	.shade {
		fill: var(--dd-color-egg-shade);
		fill-opacity: var(--dd-opacity-egg-shade);
	}

	.straw-line {
		stroke: var(--dd-color-decor-nest-twig);
		stroke-width: var(--dd-border-width-thin);
	}
</style>
