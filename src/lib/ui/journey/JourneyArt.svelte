<script lang="ts">
	/*
	 * The place of a stop of « Le grand voyage », in the 160 × 100 view box of the story pictures, with
	 * the child's own companion in it. `done`: what the stop asked for is set right (the lamp shines,
	 * the plates are empty, the radio plays, the star has answered). Still, and decorative: the text
	 * of the story is always written beside it. An unknown `artId` leaves the page blank.
	 */
	import type { Component } from 'svelte';
	import StoryDino from '$lib/ui/story/StoryDino.svelte';
	import Cave from './art/Cave.svelte';
	import Oasis from './art/Oasis.svelte';
	import Playground from './art/Playground.svelte';
	import Station from './art/Station.svelte';
	import Submarine from './art/Submarine.svelte';
	import Theatre from './art/Theatre.svelte';
	import Volcano from './art/Volcano.svelte';
	import Workshop from './art/Workshop.svelte';

	interface Props {
		artId: string;
		done?: boolean;
	}

	let { artId, done = false }: Props = $props();

	/** The places drawn in a file of their own; the styles of every one are here. */
	const PLACES: Readonly<Record<string, Component<{ done: boolean }>>> = {
		station: Station,
		submarine: Submarine,
		theatre: Theatre,
		playground: Playground,
		cave: Cave,
		oasis: Oasis,
		volcano: Volcano,
		workshop: Workshop
	};
	const Place = $derived(PLACES[artId]);
	const CORNER = 6;
	const uid = $props.id();

	const STARS: readonly (readonly [number, number, number])[] = [
		[14, 14, 0.9],
		[30, 30, 0.7],
		[46, 9, 0.8],
		[66, 24, 0.7],
		[88, 8, 0.9],
		[104, 30, 0.7],
		[146, 44, 0.8],
		[150, 12, 0.7]
	];
	const WAVES = [70, 80, 91];
	const PLATES = [62, 86, 110, 134];
	const GULLS: readonly (readonly [number, number])[] = [
		[20, 20],
		[40, 32],
		[126, 24]
	];

	function wave(y: number): string {
		return `M-4 ${y}q7 -4 14 0t14 0t14 0t14 0t14 0t14 0t14 0t14 0t14 0t14 0t14 0t14 0`;
	}
</script>

{#snippet note(x: number, y: number)}
	<g transform="translate({x} {y})">
		<path class="line open" d="M2.6 0V-10L9.6 -12V-2" />
		<ellipse class="ink" cx="0.6" cy="0" rx="2.6" ry="2" />
		<ellipse class="ink" cx="7.6" cy="-2" rx="2.6" ry="2" />
	</g>
{/snippet}

<!-- A penguin standing, its feet at (0, 0). -->
{#snippet penguin(x: number, y: number, scale: number)}
	<g transform="translate({x} {y}) scale({scale})">
		<ellipse class="line beak" cx="-3.4" cy="-0.6" rx="3" ry="1.3" />
		<ellipse class="line beak" cx="3.4" cy="-0.6" rx="3" ry="1.3" />
		<path
			class="line ink"
			d="M0 -27C8 -27 10 -16 10 -10C10 -3 6 -1 0 -1C-6 -1 -10 -3 -10 -10C-10 -16 -8 -27 0 -27Z"
		/>
		<path
			class="white"
			d="M0 -18C5 -18 6.6 -12 6.6 -9C6.6 -4 4 -2.4 0 -2.4C-4 -2.4 -6.6 -4 -6.6 -9C-6.6 -12 -5 -18 0 -18Z"
		/>
		<circle class="white" cx="-2.6" cy="-21.4" r="1.5" />
		<circle class="white" cx="2.6" cy="-21.4" r="1.5" />
		<path class="line thin beak" d="M-2 -19.4H2L0 -16.6Z" />
	</g>
{/snippet}

<svg
	class="journey-art"
	viewBox="0 0 160 100"
	focusable="false"
	aria-hidden="true"
	data-journey-art={artId}
	data-done={done || undefined}
>
	<defs>
		<clipPath id="{uid}-page"><rect width="160" height="100" rx={CORNER} /></clipPath>
	</defs>
	<g clip-path="url(#{uid}-page)">
		<rect class="paper" width="160" height="100" />
		{#if artId === 'lighthouse'}
			<rect class="night" width="160" height="100" />
			{#each STARS as [x, y, r] (x)}<circle class="star" cx={x} cy={y} {r} />{/each}
			{#if done}
				<path class="beam" d="M104 23L-10 2V46Z" />
				<path class="beam" d="M112 23L170 8V40Z" />
			{/if}
			{#each GULLS as [x, y] (x)}
				<path class="gull" d="M{x - 6} {y - 2}q3 -4 6 0q3 -4 6 0" />
			{/each}
			<path class="water" d="{wave(68)}V100H-4Z" />
			<path class="line rock" d="M76 84C80 70 92 66 108 66C126 66 140 72 146 86Z" />
			<path class="line white" d="M101 31H115L120 68H96Z" />
			<path class="red" d="M100 39H116L117.6 50H98.4Z" />
			<path class="red" d="M97.4 58H118.6L119.8 67H96.2Z" />
			<path class="line open" d="M101 31H115L120 68H96Z" />
			<rect class="line {done ? 'lit' : 'glass'}" x="103" y="17" width="10" height="12" />
			<path class="line metal" d="M98 28H118V32H98Z" />
			<path class="line red" d="M100 18L108 9L116 18Z" />
			<path class="line wood" d="M18 73H56L49 84H26Z" />
			<path class="line white" d="M37 47V69H21Z" />
			<path class="line thin white" d="M40 52V69H52Z" />
			<path class="line open" d="M38.5 44V73" />
			{#each WAVES.slice(1) as y (y)}<path class="foam" d={wave(y)} />{/each}
			<StoryDino x={122} y={42} size={32} flip mood={done ? 'cheer' : 'happy'} />
		{:else if artId === 'inn'}
			<rect class="wall" width="160" height="100" />
			<path class="floor" d="M0 84H160V100H0Z" />
			<rect class="line night" x="112" y="10" width="34" height="28" rx="2" />
			<path class="line open" d="M129 10V38M112 24H146" />
			<circle class="star" cx="120" cy="17" r="1.1" />
			<circle class="star" cx="138" cy="31" r="1" />
			<path class="line open" d="M44 16H100" />
			{#each [52, 70, 90] as x, i (x)}
				<path class="line open" d="M{x} 16V22" />
				<path
					class="line {i === 1 ? 'red' : 'metal'}"
					d="M{x - 7} 22H{x + 7}V{28 + i}C{x + 7} {34 + i} {x - 7} {34 + i} {x - 7} {28 + i}Z"
				/>
			{/each}
			<StoryDino x={2} y={24} size={58} mood={done ? 'cheer' : 'happy'} />
			<path
				class="line white"
				d="M17 29C10 27 11 17 20 19C21 11 35 11 36 19C45 17 46 27 39 29L38 35H18Z"
			/>
			<path class="line wood" d="M44 66H156V75H44Z" />
			<path class="line wood" d="M52 75H59V96H52ZM141 75H148V96H141Z" />
			{#each PLATES as x (x)}
				<ellipse class="line white" cx={x} cy="65" rx="10.5" ry="3.4" />
				{#if done}
					<path class="crumbs" d="M{x - 4} 64.6h1M{x + 1} 65.4h1M{x + 4} 64.2h1" />
				{:else}
					<path class="line soup" d="M{x - 7.5} 63C{x - 7.5} 54 {x + 7.5} 54 {x + 7.5} 63Z" />
					<path class="steam" d="M{x - 2} 50q-3 -3 0 -6t0 -6M{x + 4} 51q-3 -3 0 -6" />
				{/if}
			{/each}
		{:else if artId === 'ice'}
			<rect class="sky" width="160" height="100" />
			<circle class="sun" cx="132" cy="18" r="8" />
			<path class="line ice" d="M0 56L16 34L28 46L42 26L60 56Z" />
			<path class="line ice" d="M108 56L124 40L134 48L146 32L170 56Z" />
			<path class="water" d="M0 55H160V74H0Z" />
			<path class="foam" d={wave(63)} />
			<path class="line white" d="M-4 74C30 66 124 66 164 73V104H-4Z" />
			<path class="snow-shade" d="M10 88q16 -5 34 0M96 92q20 -5 42 0" />
			<path class="line open" d="M76 46L70 18" />
			<circle class="line red" cx="70" cy="17" r="2.2" />
			<rect class="line radio" x="62" y="46" width="38" height="28" rx="4" />
			<circle class="line paper" cx="73" cy="61" r="7.4" />
			<circle class="ink" cx="73" cy="61" r="2.4" />
			<path class="line thin {done ? 'lit' : 'glass'}" d="M84 52H96V58H84Z" />
			<circle class="line thin paper" cx="86.5" cy="66.4" r="2.4" />
			<circle class="line thin paper" cx="94" cy="66.4" r="2.4" />
			{#if done}
				{@render note(106, 40)}
				{@render note(52, 36)}
				{@render note(88, 32)}
			{/if}
			{@render penguin(116, 82, 1)}
			{@render penguin(133, 88, 0.86)}
			{@render penguin(149, 81, 0.66)}
			<StoryDino x={8} y={38} size={50} mood={done ? 'cheer' : 'happy'} />
			<g transform="rotate(14 54 72)">
				<path class="line metal" d="M52 72H56L55.4 86H52.6Z" />
				<circle class="line red" cx="54" cy="68" r="5" />
			</g>
		{:else if artId === 'observatory'}
			<rect class="night" width="160" height="100" />
			{#each STARS as [x, y, r] (x)}<circle class="star" cx={x} cy={y} {r} />{/each}
			<path
				class="line thin {done ? 'lit' : 'star'}"
				d="M126 8L128.4 16.6L137 19L128.4 21.4L126 30L123.6 21.4L115 19L123.6 16.6Z"
			/>
			{#if done}
				<path class="foam" d="M108 9q-4 9 0 19M144 9q4 9 0 19M102 5q-6 13 0 27M150 5q6 13 0 27" />
			{:else}
				<path class="foam" d="M110 12q-3 7 0 14M142 12q3 7 0 14" />
			{/if}
			<path class="hill" d="M-6 104C18 72 52 64 84 66C120 68 146 82 168 104Z" />
			<path class="line white" d="M46 62H98V84H46Z" />
			<path class="line metal" d="M46 62C46 32 98 32 98 62Z" />
			<path class="dark" d="M72 40L83 41L94 60H78Z" />
			<g transform="rotate(-38 82 52)">
				<rect class="line violet" x="70" y="46" width="36" height="12" rx="1.6" />
				<rect class="line lit" x="103" y="43.6" width="6" height="16.8" rx="1.4" />
			</g>
			<path class="line wood" d="M54 84V72C54 67 64 67 64 72V84Z" />
			<circle class="line lit" cx="88" cy="73" r="4.4" />
			<StoryDino x={108} y={54} size={42} flip mood={done ? 'cheer' : 'happy'} />
		{:else if Place}
			<Place {done} />
		{/if}
	</g>
	<rect class="edge" width="160" height="100" rx={CORNER} />
</svg>

<style>
	.journey-art {
		display: block;
		inline-size: 100%;
		block-size: auto;
	}

	.journey-art :global(.line) {
		stroke: var(--dd-color-story-line);
		stroke-width: var(--dd-border-width-thick);
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	.journey-art :global(.thin) {
		stroke-width: var(--dd-border-width-thin);
	}

	.journey-art :global(.open) {
		fill: none;
	}

	.journey-art :global(.edge) {
		fill: none;
		stroke: var(--dd-color-border-strong);
		stroke-width: var(--dd-border-width-thick);
		vector-effect: non-scaling-stroke;
	}

	.journey-art :global(.paper) {
		fill: var(--dd-color-story-paper);
	}

	.journey-art :global(.night),
	.journey-art :global(.glass) {
		fill: var(--dd-color-story-night);
	}

	.journey-art :global(.sky) {
		fill: var(--dd-color-story-sky);
	}

	.journey-art :global(.water) {
		fill: var(--dd-color-story-water-deep);
	}

	.journey-art :global(.ice) {
		fill: var(--dd-color-story-water);
	}

	.journey-art :global(.white) {
		fill: var(--dd-color-story-white);
	}

	.journey-art :global(.rock) {
		fill: var(--dd-color-story-rock);
	}

	.journey-art :global(.hill) {
		fill: var(--dd-color-story-k);
	}

	.journey-art :global(.wood) {
		fill: var(--dd-color-story-wood);
	}

	.journey-art :global(.metal) {
		fill: var(--dd-color-story-metal);
	}

	.journey-art :global(.red) {
		fill: var(--dd-color-story-j);
	}

	.journey-art :global(.soup),
	.journey-art :global(.beak) {
		fill: var(--dd-color-story-g);
	}

	.journey-art :global(.violet) {
		fill: var(--dd-color-story-m);
	}

	.journey-art :global(.radio) {
		fill: var(--dd-color-story-e);
	}

	.journey-art :global(.wall) {
		fill: var(--dd-color-story-sand);
	}

	.journey-art :global(.floor) {
		fill: var(--dd-color-story-spot);
	}

	.journey-art :global(.ink),
	.journey-art :global(.dark) {
		fill: var(--dd-color-story-dark);
	}

	.journey-art :global(.blue) {
		fill: none;
		stroke: var(--dd-color-story-i);
	}

	.journey-art :global(.e) {
		fill: var(--dd-color-story-e);
	}

	.journey-art :global(.g) {
		fill: var(--dd-color-story-g);
	}

	.journey-art :global(.j) {
		fill: var(--dd-color-story-j);
	}

	.journey-art :global(.k) {
		fill: var(--dd-color-story-k);
	}

	.journey-art :global(.m) {
		fill: var(--dd-color-story-m);
	}

	.journey-art :global(.n) {
		fill: var(--dd-color-story-n);
	}

	.journey-art :global(.p) {
		fill: var(--dd-color-story-p);
	}

	.journey-art :global(.soil) {
		fill: var(--dd-color-story-soil);
	}

	.journey-art :global(.sea-light),
	.journey-art :global(.gloom) {
		fill: var(--dd-color-story-light);
		fill-opacity: var(--dd-opacity-story-shade);
	}

	.journey-art :global(.gloom) {
		fill: var(--dd-color-story-night);
		fill-opacity: var(--dd-opacity-story-light);
	}

	.journey-art :global(.open-light) {
		fill: none;
		stroke: var(--dd-color-story-light);
	}

	.journey-art :global(.star),
	.journey-art :global(.sun),
	.journey-art :global(.lit) {
		fill: var(--dd-color-story-star);
	}

	.journey-art :global(.beam) {
		fill: var(--dd-color-story-star);
		fill-opacity: var(--dd-opacity-companion-light);
	}

	.journey-art :global(.foam),
	.journey-art :global(.gull),
	.journey-art :global(.chalk),
	.journey-art :global(.gust),
	.journey-art :global(.gold),
	.journey-art :global(.stain),
	.journey-art :global(.bison),
	.journey-art :global(.written),
	.journey-art :global(.steam),
	.journey-art :global(.crumbs),
	.journey-art :global(.snow-shade) {
		fill: none;
		stroke-width: var(--dd-border-width-thick);
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	.journey-art :global(.foam),
	.journey-art :global(.chalk),
	.journey-art :global(.gull) {
		stroke: var(--dd-color-story-light);
	}

	.journey-art :global(.steam),
	.journey-art :global(.gust),
	.journey-art :global(.snow-shade) {
		stroke: var(--dd-color-story-metal);
	}

	.journey-art :global(.gold) {
		stroke: var(--dd-color-story-star);
	}

	.journey-art :global(.bison) {
		stroke: var(--dd-color-story-p);
	}

	.journey-art :global(.written) {
		stroke: var(--dd-color-story-j);
	}

	.journey-art :global(.stain),
	.journey-art :global(.crumbs) {
		stroke: var(--dd-color-story-soil);
	}
</style>
