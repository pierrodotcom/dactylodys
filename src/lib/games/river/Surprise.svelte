<svelte:options namespace="svg" />

<!--
	The surprise scenes of the river (ADR-034): something happens on the water a moment after the
	object is caught, then goes away. Never with calm motion: the game then gives no scene.
-->
<script lang="ts">
	import { dotPath, ovalShape } from '../shared/decor-art';
	import { DOCK } from './river';

	interface Props {
		sceneId: string;
	}

	let { sceneId }: Props = $props();

	const WATER_Y = DOCK.y + 12;
	const DROPS = [-2, -1, 0, 1, 2].map((step) => ({
		step,
		d: ovalShape(DOCK.x + step * 9, WATER_Y - 8, 3, 4.5)
	}));
	const RING = ovalShape(DOCK.x, WATER_Y, 30, 6);
	const FISH = 'M-16 0C-10 -9 6 -10 12 0C6 10 -10 9 -16 0ZM12 0L22 -8L20 0L22 8Z';
	const FISH_EYE = dotPath(-8, -2, 1.6);
	const BUBBLES = [-34, 0, 30].map((dx, index) => ({
		index,
		d: dotPath(DOCK.x + dx, WATER_Y + 14, 5 + index)
	}));
	const FROG = {
		body: ovalShape(0, 0, 14, 10),
		belly: ovalShape(0, 3, 8, 5),
		eyes: dotPath(-7, -9, 4.4) + dotPath(7, -9, 4.4),
		pupils: dotPath(-7, -9, 1.6) + dotPath(7, -9, 1.6),
		smile: 'M-5 1Q0 5 5 1',
		legs: 'M-13 6Q-20 10 -16 12M13 6Q20 10 16 12'
	};
	const ARCS = [
		{ band: 'a', r: 118 },
		{ band: 'b', r: 110 },
		{ band: 'c', r: 102 },
		{ band: 'd', r: 94 }
	].map(
		(arc) =>
			({
				band: arc.band,
				d: `M${DOCK.x - arc.r} ${WATER_Y - 6}A${arc.r} ${arc.r} 0 0 1 ${DOCK.x + arc.r} ${WATER_Y - 6}`
			}) as const
	);
	const DRAGONFLY = {
		body: 'M-14 0H12',
		head: dotPath(14, 0, 3),
		wings: ovalShape(-2, -7, 9, 3.6) + ovalShape(-2, 7, 9, 3.6)
	};

	/* The scenes of 2026-12-14. */
	const DUCK = {
		body: ovalShape(0, 0, 13, 8),
		tail: 'M-11 -3L-19 -9L-13 1Z',
		head: dotPath(10, -10, 6.5),
		beak: 'M15.5 -11.5L23 -9.5L15.5 -7Z',
		eye: dotPath(12, -12, 1.3),
		wing: 'M-6 -2Q0 5 6 -1'
	};
	/** A duck and her ducklings, the last one late: place and size of each. */
	const PARADE = [
		{ id: 'mother', x: 0, y: 0, scale: 1.5 },
		{ id: 'first', x: -42, y: 4, scale: 0.8 },
		{ id: 'second', x: -70, y: 4, scale: 0.8 },
		{ id: 'late', x: -110, y: 4, scale: 0.8 }
	] as const;
	const PEBBLE = ovalShape(60, 170, 7, 4.2);
	/** Where the pebble touches the water, one ring each time. */
	const SKIPS = [140, 220, 300, 380].map((x, index) => ({ index, d: ovalShape(x, 173, 16, 3.4) }));
	const NESSIE = {
		tail: 'M-64 2C-60 -6 -52 -8 -48 2Z',
		back: 'M-42 2C-38 -16 -22 -16 -18 2Z',
		neck: 'M-9 2C-10 -24 -6 -44 4 -58L16 -54C8 -42 6 -22 9 2Z',
		head: ovalShape(16, -62, 14, 9),
		spots: dotPath(-2, -18, 2.6) + dotPath(3, -36, 2.2) + dotPath(-30, -6, 2.4),
		eye: dotPath(18, -65, 1.8),
		nostril: dotPath(27, -64, 0.9),
		smile: 'M21 -57Q26 -55 29 -59',
		ripples: ovalShape(0, 3, 20, 3) + ovalShape(-30, 3, 15, 2.6)
	};
	const WHALE = {
		hump: 'M-32 0C-30 -28 22 -32 32 0Z',
		belly: 'M-24 0C-14 -6 14 -7 26 0Z',
		fluke: 'M-30 -2C-38 -10 -46 -12 -50 -8C-46 -6 -42 -4 -40 0Z',
		eye: dotPath(16, -9, 1.8),
		smile: 'M20 -4Q24 -2 28 -5',
		spout: 'M8 -20C6 -30 2 -38 -4 -42M10 -20C10 -32 12 -40 18 -44M9 -20V-46',
		spray: dotPath(-6, -44, 2.4) + dotPath(9, -50, 2.8) + dotPath(20, -46, 2.4)
	};
	const BOAT = {
		hull: 'M-26 -6L26 -6L16 8L-16 8Z',
		sail: 'M-14 -6L0 -34L14 -6Z',
		shade: 'M0 -34L14 -6L0 -6Z',
		fold: 'M0 -34L0 -6',
		mast: 'M0 -34V-44',
		flag: 'M0 -44L12 -40L0 -36Z'
	};
	const SURFER = {
		board: ovalShape(0, 4, 30, 4.4),
		stripe: 'M-24 4H24',
		wave: 'M-60 10C-40 10 -36 -22 -14 -24C-26 -16 -24 -4 -10 2C10 10 40 8 60 10Z',
		shell: 'M-14 -6C-14 -22 14 -22 14 -6Z',
		plates: 'M-6 -6L-4 -15L4 -15L6 -6M-4 -15L0 -19L4 -15',
		head: dotPath(18, -12, 5),
		eye: dotPath(20, -13.5, 1.2),
		flippers: 'M-10 -6L-18 -14M10 -6L14 -16M-8 -4L-12 2M8 -4L12 2'
	};
</script>

<g class="surprise" data-scene={sceneId}>
	{#if sceneId === 'splash'}
		<path class="foam ring" d={RING} />
		{#each DROPS as drop (drop.step)}
			<path class="water-drop" data-step={drop.step} d={drop.d} />
		{/each}
	{:else if sceneId === 'fish-leap'}
		<g transform="translate(150 {WATER_Y})">
			<g class="fish">
				<path class="fish-body" d={FISH} />
				<path class="line" d={FISH} />
				<path class="dot" d={FISH_EYE} />
			</g>
		</g>
	{:else if sceneId === 'bubbles'}
		{#each BUBBLES as bubble (bubble.index)}
			<path class="air" data-index={bubble.index} d={bubble.d} />
		{/each}
	{:else if sceneId === 'frog-hop'}
		<g transform="translate(86 222)">
			<g class="frog">
				<path class="frog-skin" d={FROG.legs} />
				<path class="frog-skin" d={FROG.body} />
				<path class="line" d={FROG.body} />
				<path class="frog-belly" d={FROG.belly} />
				<path class="frog-skin" d={FROG.eyes} />
				<path class="line" d={FROG.eyes} />
				<path class="dot" d={FROG.pupils} />
				<path class="line" d={FROG.smile} />
				<path class="line" d={FROG.legs} />
			</g>
		</g>
	{:else if sceneId === 'rainbow'}
		<g class="rainbow">
			{#each ARCS as arc (arc.band)}
				<path class="arc" data-band={arc.band} d={arc.d} />
			{/each}
		</g>
	{:else if sceneId === 'dragonfly'}
		<g transform="translate(70 70)">
			<g class="dragonfly">
				<path class="wing" d={DRAGONFLY.wings} />
				<path class="fine" d={DRAGONFLY.wings} />
				<path class="dragonfly-body" d={DRAGONFLY.body} />
				<path class="dragonfly-head" d={DRAGONFLY.head} />
			</g>
		</g>
	{:else if sceneId === 'duck-parade'}
		<g transform="translate(-30 178)">
			<g class="parade">
				{#each PARADE as duck (duck.id)}
					<g transform="translate({duck.x} {duck.y}) scale({duck.scale})">
						<g class="duck" data-id={duck.id}>
							<path class="duck-skin" d={DUCK.tail} />
							<path class="line" d={DUCK.tail} />
							<path class="duck-skin" d={DUCK.body} />
							<path class="line" d={DUCK.body} />
							<path class="line" d={DUCK.wing} />
							<path class="beak" d={DUCK.beak} />
							<path class="line" d={DUCK.beak} />
							<path class="duck-skin" d={DUCK.head} />
							<path class="line" d={DUCK.head} />
							<path class="dot" d={DUCK.eye} />
						</g>
					</g>
				{/each}
			</g>
		</g>
	{:else if sceneId === 'stone-skip'}
		{#each SKIPS as skip (skip.index)}
			<path class="foam skip-ring" data-index={skip.index} d={skip.d} />
		{/each}
		<path class="pebble" d={PEBBLE} />
	{:else if sceneId === 'dino-nessie'}
		<g transform="translate(420 158)">
			<path class="foam ripple" d={NESSIE.ripples} />
			<g class="nessie">
				<path class="nessie-skin" d={NESSIE.tail} />
				<path class="line" d={NESSIE.tail} />
				<path class="nessie-skin" d={NESSIE.back} />
				<path class="line" d={NESSIE.back} />
				<path class="nessie-skin" d={NESSIE.neck} />
				<path class="line" d={NESSIE.neck} />
				<path class="nessie-skin" d={NESSIE.head} />
				<path class="line" d={NESSIE.head} />
				<path class="nessie-spot" d={NESSIE.spots} />
				<path class="dot" d={NESSIE.eye} />
				<path class="dot" d={NESSIE.nostril} />
				<path class="line" d={NESSIE.smile} />
			</g>
		</g>
	{:else if sceneId === 'whale-spout'}
		<g transform="translate(436 180)">
			<g class="spout">
				<path class="foam" d={WHALE.spout} />
				<path class="water-drop" d={WHALE.spray} />
			</g>
			<g class="whale">
				<path class="whale-skin" d={WHALE.fluke} />
				<path class="line" d={WHALE.fluke} />
				<path class="whale-skin" d={WHALE.hump} />
				<path class="whale-belly" d={WHALE.belly} />
				<path class="line" d={WHALE.hump} />
				<path class="dot" d={WHALE.eye} />
				<path class="line" d={WHALE.smile} />
			</g>
		</g>
	{:else if sceneId === 'paper-boat'}
		<g transform="translate(560 178)">
			<g class="boat">
				<path class="line" d={BOAT.mast} />
				<path class="flag" d={BOAT.flag} />
				<path class="fine" d={BOAT.flag} />
				<path class="paper" d={BOAT.sail} />
				<path class="paper-fold" d={BOAT.shade} />
				<path class="line" d={BOAT.sail} />
				<path class="fine" d={BOAT.fold} />
				<path class="paper-fold" d={BOAT.hull} />
				<path class="line" d={BOAT.hull} />
			</g>
		</g>
	{:else if sceneId === 'turtle-surf'}
		<g transform="translate(-80 184) scale(1.3)">
			<g class="surfer">
				<path class="wave" d={SURFER.wave} />
				<path class="fine" d={SURFER.wave} />
				<path class="flipper-line" d={SURFER.flippers} />
				<path class="flipper" d={SURFER.flippers} />
				<path class="turtle-skin" d={SURFER.head} />
				<path class="line" d={SURFER.head} />
				<path class="dot" d={SURFER.eye} />
				<path class="shell" d={SURFER.shell} />
				<path class="shell-plate" d={SURFER.plates} />
				<path class="line" d={SURFER.shell} />
				<path class="board" d={SURFER.board} />
				<path class="board-stripe" d={SURFER.stripe} />
				<path class="line" d={SURFER.board} />
			</g>
		</g>
	{/if}
</g>

<style>
	path {
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	.surprise
		:is(
			.ring,
			.water-drop,
			.fish,
			.air,
			.frog,
			.rainbow,
			.dragonfly,
			.parade,
			.duck,
			.pebble,
			.skip-ring,
			.ripple,
			.nessie,
			.spout,
			.whale,
			.boat,
			.surfer
		) {
		transform-box: fill-box;
		transform-origin: 50% 50%;
		animation-duration: var(--dd-duration-scene);
		animation-delay: var(--dd-duration-reward-delay);
		animation-timing-function: var(--dd-easing-standard);
		animation-fill-mode: both;
	}

	.line,
	.fine {
		fill: transparent;
		stroke: var(--dd-color-river-line);
		stroke-width: var(--dd-border-width-thick);
	}

	.fine {
		stroke-width: var(--dd-border-width-thin);
	}

	.dot {
		fill: var(--dd-color-river-line);
	}

	.foam {
		fill: transparent;
		stroke: var(--dd-color-river-foam);
		stroke-width: var(--dd-border-width-target);
	}

	.water-drop {
		fill: var(--dd-color-river-foam);
		stroke: var(--dd-color-river-line);
		stroke-width: var(--dd-border-width-thin);
	}

	.fish-body {
		fill: var(--dd-color-river-fish);
	}

	.air {
		fill: transparent;
		stroke: var(--dd-color-river-foam);
		stroke-width: var(--dd-border-width-thick);
	}

	.frog-skin {
		fill: var(--dd-color-river-frog);
	}

	.frog-belly {
		fill: var(--dd-color-river-frog-belly);
	}

	.arc {
		fill: transparent;
		stroke-width: var(--dd-border-width-drawing-bold);
		stroke-linecap: butt;
	}

	.arc[data-band='a'] {
		stroke: var(--dd-color-river-rainbow-a);
	}

	.arc[data-band='b'] {
		stroke: var(--dd-color-river-rainbow-b);
	}

	.arc[data-band='c'] {
		stroke: var(--dd-color-river-rainbow-c);
	}

	.arc[data-band='d'] {
		stroke: var(--dd-color-river-rainbow-d);
	}

	.wing {
		fill: var(--dd-color-river-wing);
	}

	.dragonfly-body {
		fill: transparent;
		stroke: var(--dd-color-river-dragonfly);
		stroke-width: var(--dd-border-width-target);
	}

	.dragonfly-head {
		fill: var(--dd-color-river-dragonfly);
	}

	.duck-skin {
		fill: var(--dd-color-river-duck);
	}

	.beak {
		fill: var(--dd-color-river-beak);
	}

	.pebble {
		fill: var(--dd-color-river-pebble);
		stroke: var(--dd-color-river-line);
		stroke-width: var(--dd-border-width-thin);
	}

	.nessie-skin {
		fill: var(--dd-color-river-nessie);
	}

	.nessie-spot {
		fill: var(--dd-color-river-nessie-spot);
	}

	.whale-skin {
		fill: var(--dd-color-river-whale);
	}

	.whale-belly {
		fill: var(--dd-color-river-whale-belly);
	}

	.paper {
		fill: var(--dd-color-river-paper);
	}

	.paper-fold {
		fill: var(--dd-color-river-paper-fold);
	}

	.flag {
		fill: var(--dd-color-river-flag);
	}

	.wave {
		fill: var(--dd-color-river-foam);
	}

	.flipper-line,
	.flipper {
		fill: transparent;
	}

	.flipper-line {
		stroke: var(--dd-color-river-line);
		stroke-width: calc(var(--dd-border-width-thick) * 4);
	}

	.flipper {
		stroke: var(--dd-color-river-turtle-skin);
		stroke-width: calc(var(--dd-border-width-thick) * 2);
	}

	.turtle-skin {
		fill: var(--dd-color-river-turtle-skin);
	}

	.shell {
		fill: var(--dd-color-river-turtle-shell);
	}

	.shell-plate {
		fill: transparent;
		stroke: var(--dd-color-river-turtle-plate);
		stroke-width: var(--dd-border-width-thick);
	}

	.board {
		fill: var(--dd-color-river-board);
	}

	.board-stripe {
		fill: transparent;
		stroke: var(--dd-color-river-board-stripe);
		stroke-width: var(--dd-border-width-target);
	}

	[data-scene='splash'] .ring {
		animation-name: ring;
	}

	/* A duck crosses with her ducklings; the last one, late, hops to catch up. */
	[data-scene='duck-parade'] .parade {
		animation-name: parade;
		animation-timing-function: var(--dd-easing-steady);
	}

	[data-scene='duck-parade'] .duck {
		transform-origin: 50% 100%;
		animation-name: waddle;
		animation-duration: calc(var(--dd-duration-scene) / 4);
		animation-iteration-count: 4;
	}

	[data-scene='duck-parade'] .duck[data-id='late'] {
		animation-name: hurry;
	}

	/* A pebble skips four times on the water, a ring where it touches. */
	[data-scene='stone-skip'] .pebble {
		animation-name: skip;
		animation-timing-function: var(--dd-easing-steady);
	}

	[data-scene='stone-skip'] .skip-ring {
		animation-name: skip-ring;
		animation-duration: calc(var(--dd-duration-scene) / 3);
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-scene) / 4);
	}

	[data-scene='stone-skip'] .skip-ring[data-index='1'] {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-scene) * 0.49);
	}

	[data-scene='stone-skip'] .skip-ring[data-index='2'] {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-scene) * 0.69);
	}

	[data-scene='stone-skip'] .skip-ring[data-index='3'] {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-scene) * 0.85);
	}

	/* A visit from the world of the dinosaurs: a long neck rises from the river, smiles, sinks. */
	[data-scene='dino-nessie'] .nessie {
		transform-origin: 50% 100%;
		animation-name: emerge;
	}

	[data-scene='dino-nessie'] .ripple {
		animation-name: ripple;
	}

	/* A whale in a river: it comes up, blows, goes down again. */
	[data-scene='whale-spout'] .whale {
		transform-origin: 50% 100%;
		animation-name: emerge;
	}

	[data-scene='whale-spout'] .spout {
		transform-origin: 50% 100%;
		animation-name: blow;
	}

	/* A paper boat sails upstream, rocking on the water. */
	[data-scene='paper-boat'] .boat {
		transform-origin: 50% 100%;
		animation-name: sail;
		animation-timing-function: var(--dd-easing-steady);
	}

	/* A turtle surfs on its wave across the river. */
	[data-scene='turtle-surf'] .surfer {
		transform-origin: 50% 100%;
		animation-name: surf;
		animation-timing-function: var(--dd-easing-steady);
	}

	@keyframes parade {
		0% {
			opacity: 0;
			translate: 0 0;
		}

		8%,
		92% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: 480% 0;
		}
	}

	/* Like the ring of the splash, but nothing shows before the pebble touches the water. */
	@keyframes skip-ring {
		0% {
			opacity: 0;
			scale: 0.3;
		}

		10% {
			opacity: 100%;
			scale: 0.4;
		}

		100% {
			opacity: 0;
			scale: 1.6;
		}
	}

	@keyframes waddle {
		0%,
		100% {
			rotate: -5deg;
		}

		50% {
			rotate: 5deg;
		}
	}

	@keyframes hurry {
		0%,
		100% {
			translate: 0 0;
		}

		40% {
			translate: 40% -70%;
		}

		70% {
			translate: 70% 0;
		}
	}

	@keyframes skip {
		0% {
			opacity: 0;
			translate: 0 0;
		}

		5% {
			opacity: 100%;
		}

		15% {
			translate: 286% -476%;
		}

		25% {
			translate: 571% 0;
		}

		37% {
			translate: 857% -333%;
		}

		49% {
			translate: 1143% 0;
		}

		59% {
			translate: 1429% -214%;
		}

		69% {
			translate: 1714% 0;
		}

		77% {
			translate: 2000% -119%;
		}

		85% {
			opacity: 100%;
			translate: 2286% 0;
		}

		100% {
			opacity: 0;
			translate: 2286% 150%;
		}
	}

	@keyframes emerge {
		0% {
			scale: 1 0;
		}

		22%,
		78% {
			scale: 1 1;
			rotate: 0deg;
		}

		40% {
			rotate: -6deg;
		}

		58% {
			rotate: 4deg;
		}

		100% {
			scale: 1 0;
		}
	}

	@keyframes ripple {
		0%,
		100% {
			opacity: 0;
			scale: 0.4 1;
		}

		20%,
		80% {
			opacity: 100%;
			scale: 1 1;
		}
	}

	@keyframes blow {
		0%,
		28% {
			opacity: 0;
			scale: 1 0;
		}

		40% {
			opacity: 100%;
			scale: 1 1.15;
		}

		62% {
			opacity: 100%;
			scale: 1 1;
		}

		75%,
		100% {
			opacity: 0;
			scale: 1 0.6;
		}
	}

	@keyframes sail {
		0% {
			opacity: 0;
			translate: 0 0;
			rotate: 0deg;
		}

		8% {
			opacity: 100%;
		}

		25% {
			rotate: -7deg;
		}

		50% {
			rotate: 6deg;
		}

		75% {
			rotate: -5deg;
		}

		92% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: -1150% 0;
			rotate: 0deg;
		}
	}

	@keyframes surf {
		0% {
			opacity: 0;
			translate: 0 0;
			rotate: 0deg;
		}

		8% {
			opacity: 100%;
		}

		30% {
			translate: 150% -20%;
			rotate: -6deg;
		}

		55% {
			translate: 300% 0;
			rotate: 5deg;
		}

		80% {
			translate: 450% -20%;
			rotate: -4deg;
		}

		92% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: 560% 0;
			rotate: 0deg;
		}
	}

	[data-scene='splash'] .water-drop {
		animation-name: drop-middle;
	}

	[data-scene='splash'] .water-drop[data-step='-2'],
	[data-scene='splash'] .water-drop[data-step='-1'] {
		animation-name: drop-left;
	}

	[data-scene='splash'] .water-drop[data-step='1'],
	[data-scene='splash'] .water-drop[data-step='2'] {
		animation-name: drop-right;
	}

	[data-scene='fish-leap'] .fish {
		animation-name: leap;
	}

	[data-scene='bubbles'] .air {
		animation-name: rise;
	}

	[data-scene='bubbles'] .air[data-index='1'] {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-base));
	}

	[data-scene='bubbles'] .air[data-index='2'] {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-slow));
	}

	[data-scene='frog-hop'] .frog {
		transform-origin: 50% 100%;
		animation-name: hop;
	}

	[data-scene='rainbow'] .rainbow {
		transform-origin: 50% 100%;
		animation-name: arch;
	}

	[data-scene='dragonfly'] .dragonfly {
		animation-name: fly;
	}

	@keyframes ring {
		0% {
			opacity: 100%;
			scale: 0.3;
		}

		100% {
			opacity: 0;
			scale: 1.6;
		}
	}

	@keyframes drop-middle {
		0% {
			opacity: 0;
			translate: 0 0;
		}

		15% {
			opacity: 100%;
		}

		45% {
			translate: 0 -500%;
		}

		100% {
			opacity: 0;
			translate: 0 0;
		}
	}

	@keyframes drop-left {
		0% {
			opacity: 0;
			translate: 0 0;
		}

		15% {
			opacity: 100%;
		}

		45% {
			translate: -300% -360%;
		}

		100% {
			opacity: 0;
			translate: -500% 0;
		}
	}

	@keyframes drop-right {
		0% {
			opacity: 0;
			translate: 0 0;
		}

		15% {
			opacity: 100%;
		}

		45% {
			translate: 300% -360%;
		}

		100% {
			opacity: 0;
			translate: 500% 0;
		}
	}

	/* From the water on the left, over the objects, back into the water on the right. */
	@keyframes leap {
		0% {
			opacity: 0;
			translate: 0 0;
			rotate: -30deg;
		}

		10% {
			opacity: 100%;
		}

		50% {
			translate: 300% -380%;
			rotate: 0deg;
		}

		90% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: 600% 0;
			rotate: 30deg;
		}
	}

	@keyframes rise {
		0% {
			opacity: 0;
			translate: 0 0;
		}

		20% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: 0 -600%;
		}
	}

	@keyframes hop {
		0% {
			opacity: 0;
			scale: 0.4;
			translate: 0 0;
		}

		15% {
			opacity: 100%;
			scale: 1;
			translate: 0 0;
		}

		30% {
			translate: 60% -90%;
		}

		45% {
			translate: 120% 0;
		}

		60% {
			translate: 180% -90%;
		}

		75% {
			translate: 240% 0;
		}

		90% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: 240% 0;
		}
	}

	@keyframes arch {
		0% {
			opacity: 0;
			scale: 0.8;
		}

		25%,
		75% {
			opacity: 100%;
			scale: 1;
		}

		100% {
			opacity: 0;
			scale: 1;
		}
	}

	@keyframes fly {
		0% {
			opacity: 0;
			translate: 0 0;
		}

		10% {
			opacity: 100%;
		}

		40% {
			translate: 450% 60%;
		}

		55% {
			translate: 550% -40%;
		}

		70% {
			translate: 600% 40%;
		}

		90% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: 1100% 0;
		}
	}
</style>
