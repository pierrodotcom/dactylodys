<!--
	The guest of the world of the lesson (2026-12-14): once a play, with the reward of one group, a
	figure of the world comes by in a corner of the scene, does one funny thing and goes. Its own
	drawing for each theme of world; nothing for a theme it does not know. Decorative: a light effect
	(ADR-063), never in calm motion (the game gives no guest then).
-->
<script lang="ts">
	import { isGuestTheme } from './guests';

	interface Props {
		/** The theme of the world of the lesson. */
		theme: string;
	}

	let { theme }: Props = $props();
</script>

{#if isGuestTheme(theme)}
	<svg
		class="guest"
		viewBox="0 0 100 100"
		focusable="false"
		aria-hidden="true"
		data-effect
		data-guest={theme}
	>
		{#if theme === 'dinos'}
			<!-- A long neck slides in from the side, in a party hat that jumps off its head. -->
			<g class="mover">
				<path class="neck-line" d="M112 112 Q84 74 64 46" />
				<path class="neck" d="M112 112 Q84 74 64 46" />
				<ellipse class="skin line" cx="56" cy="40" rx="16" ry="11" />
				<path class="fine" d="M70 44 Q76 52 82 60" />
				<circle class="white line" cx="52" cy="35" r="4" />
				<circle class="ink" cx="51" cy="35" r="2" />
				<circle class="ink" cx="43" cy="40" r="1.2" />
				<path class="fine" d="M44 45 Q52 50 60 46" />
				<g class="hat">
					<path class="hat-fill line" d="M48 30 L58 8 L66 28 Z" />
					<path class="fine" d="M51 24 L63 20" />
					<circle class="pompom line" cx="58" cy="8" r="4" />
				</g>
			</g>
		{:else if theme === 'cuisine'}
			<!-- A pan comes up and flips its pancake, twice, the second time a little too high. -->
			<g class="mover">
				<path class="handle line" d="M72 80 L98 74 L99 79 L74 85 Z" />
				<ellipse class="pan line" cx="48" cy="82" rx="26" ry="8" />
				<g class="cake">
					<ellipse class="cake-fill line" cx="48" cy="76" rx="17" ry="5" />
					<rect class="butter line" x="44" y="70" width="7" height="4" rx="1" />
				</g>
			</g>
		{:else if theme === 'espace'}
			<!-- A goldfish in a space helmet floats by, waving its fin. -->
			<g class="mover">
				<circle class="helmet line" cx="48" cy="48" r="24" />
				<rect class="collar line" x="34" y="68" width="28" height="8" rx="3" />
				<path class="fine" d="M48 24 L48 12" />
				<circle class="bulb line" cx="48" cy="10" r="4" />
				<g class="fish">
					<path class="fish-fill line" d="M66 50 L76 42 L76 58 Z" />
					<ellipse class="fish-fill line" cx="50" cy="50" rx="15" ry="10" />
					<path class="fin line" d="M48 46 Q52 36 58 44 Z" />
					<circle class="white line" cx="42" cy="47" r="3.5" />
					<circle class="ink" cx="41" cy="47" r="1.8" />
					<path class="fine" d="M37 54 Q40 56 43 54" />
				</g>
				<circle class="bubble" cx="36" cy="34" r="2.5" />
				<circle class="bubble late" cx="31" cy="42" r="1.8" />
				<path class="gleam" d="M32 34 Q36 26 44 26" />
			</g>
		{:else if theme === 'animaux'}
			<!-- A monkey drops on its tail from the top, swings and waves upside down. -->
			<g class="mover">
				<path class="tail" d="M50 -4 Q66 14 54 26 Q46 32 50 40" />
				<ellipse class="fur line" cx="50" cy="52" rx="12" ry="14" />
				<ellipse class="cream" cx="50" cy="54" rx="7" ry="9" />
				<g class="arm">
					<path class="fur line" d="M60 54 Q74 58 78 70 L72 72 Q68 62 58 60 Z" />
				</g>
				<path class="fur line" d="M40 54 Q30 60 28 70 L34 71 Q36 62 42 60 Z" />
				<circle class="fur line" cx="50" cy="76" r="12" />
				<circle class="cream line" cx="38" cy="76" r="4" />
				<circle class="cream line" cx="62" cy="76" r="4" />
				<ellipse class="cream" cx="50" cy="80" rx="8" ry="6" />
				<circle class="ink" cx="45" cy="73" r="1.8" />
				<circle class="ink" cx="55" cy="73" r="1.8" />
				<path class="fine" d="M46 83 Q50 80 54 83" />
			</g>
		{:else if theme === 'vehicules'}
			<!-- A little racing car shoots in, skids to a stop, hops, and shoots off. -->
			<g class="mover">
				<path class="speed" d="M2 58 L16 58 M0 66 L12 66 M4 74 L14 74" />
				<g class="car">
					<path
						class="car-body line"
						d="M16 76 Q16 64 28 62 L40 52 Q48 48 58 50 L72 60 Q86 62 88 72 L88 78 L16 78 Z"
					/>
					<path class="glass line" d="M42 56 Q48 53 56 54 L66 61 L38 62 Z" />
					<circle class="cream line" cx="28" cy="70" r="5" />
					<circle class="tire line" cx="32" cy="80" r="8" />
					<circle class="hub" cx="32" cy="80" r="3" />
					<circle class="tire line" cx="74" cy="80" r="8" />
					<circle class="hub" cx="74" cy="80" r="3" />
				</g>
			</g>
		{:else if theme === 'general'}
			<!-- A paper plane brings an envelope, loops the loop with it, and flies on. -->
			<g class="mover">
				<g class="plane">
					<path class="paper line" d="M12 46 L90 30 L46 54 Z" />
					<path class="fold line" d="M46 54 L90 30 L52 66 Z" />
					<path class="fine" d="M56 72 L60 58" />
					<rect class="paper line" x="46" y="70" width="24" height="16" rx="2" />
					<path class="fine" d="M46 70 L58 80 L70 70" />
				</g>
			</g>
		{/if}
	</svg>
{/if}

<style>
	.guest {
		position: absolute;
		inset-block-start: 0;
		inset-inline-end: 0;
		z-index: var(--dd-z-index-raised);
		inline-size: var(--dd-size-world-guest);
		block-size: var(--dd-size-world-guest);
		overflow: hidden;
		pointer-events: none;
	}

	.line,
	.fine,
	.tail,
	.speed,
	.neck-line,
	.neck {
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}

	.line {
		stroke: var(--dd-color-companion-line);
		stroke-width: var(--dd-border-width-thick);
	}

	.fine {
		fill: transparent;
		stroke: var(--dd-color-companion-line);
		stroke-width: var(--dd-border-width-thin);
	}

	.ink {
		fill: var(--dd-color-companion-line);
	}

	.white {
		fill: var(--dd-color-companion-eye);
	}

	.cream {
		fill: var(--dd-color-wear-cream);
	}

	/* Two strokes for a neck of one piece: the outline, then the skin over it. */
	.neck-line,
	.neck {
		fill: transparent;
	}

	.neck-line {
		stroke: var(--dd-color-companion-line);
		stroke-width: calc(var(--dd-border-width-thick) * 7);
	}

	.neck {
		stroke: var(--dd-color-baby-b);
		stroke-width: calc(var(--dd-border-width-thick) * 5);
	}

	.skin {
		fill: var(--dd-color-baby-b);
	}

	.hat-fill {
		fill: var(--dd-color-wear-blue);
	}

	.pompom {
		fill: var(--dd-color-wear-gold);
	}

	.pan,
	.handle,
	.tire {
		fill: var(--dd-color-wear-ink);
	}

	.cake-fill {
		fill: var(--dd-color-recipe-cheese);
	}

	.butter {
		fill: var(--dd-color-wear-cream);
	}

	.helmet {
		fill: var(--dd-color-wear-glass);
		fill-opacity: var(--dd-opacity-glass);
	}

	.collar,
	.hub {
		fill: var(--dd-color-wear-metal);
	}

	.bulb {
		fill: var(--dd-color-wear-jewel);
	}

	.fish-fill {
		fill: var(--dd-color-river-fish);
	}

	.fin {
		fill: var(--dd-color-recipe-carrot);
	}

	.bubble {
		fill: var(--dd-color-wear-glass);
	}

	.gleam {
		fill: transparent;
		stroke: var(--dd-color-egg-light);
		stroke-width: var(--dd-border-width-thick);
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	.fur {
		fill: var(--dd-color-wear-leather);
	}

	.tail {
		fill: transparent;
		stroke: var(--dd-color-wear-leather);
		stroke-width: calc(var(--dd-border-width-thick) * 2);
	}

	.car-body {
		fill: var(--dd-color-wear-red);
	}

	.glass {
		fill: var(--dd-color-wear-glass);
	}

	.speed {
		fill: transparent;
		stroke: var(--dd-color-companion-line);
		stroke-width: var(--dd-border-width-thick);
	}

	.paper {
		fill: var(--dd-color-river-paper);
	}

	.fold {
		fill: var(--dd-color-river-paper-fold);
	}

	/* Each guest comes, plays and goes within one scene, a moment after the last key. */
	.mover,
	.hat,
	.cake,
	.fish,
	.bubble,
	.arm,
	.car,
	.speed,
	.plane {
		transform-box: fill-box;
		transform-origin: 50% 50%;
		animation-duration: var(--dd-duration-scene);
		animation-delay: var(--dd-duration-reward-delay);
		animation-timing-function: var(--dd-easing-standard);
		animation-fill-mode: both;
	}

	[data-guest='dinos'] .mover {
		animation-name: neck-peek;
	}

	[data-guest='dinos'] .hat {
		transform-origin: 50% 100%;
		animation-name: hat-hop;
	}

	[data-guest='cuisine'] .mover {
		animation-name: from-below;
	}

	[data-guest='cuisine'] .cake {
		animation-name: pancake-flips;
	}

	[data-guest='espace'] .mover {
		animation-name: float-across;
		animation-timing-function: var(--dd-easing-steady);
	}

	[data-guest='espace'] .fish {
		animation-name: swim;
	}

	[data-guest='espace'] .bubble {
		animation-name: bubble-up;
	}

	[data-guest='espace'] .bubble.late {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-slow));
	}

	[data-guest='animaux'] .mover {
		transform-box: view-box;
		transform-origin: 50px 0;
		animation-name: hang-and-swing;
	}

	[data-guest='animaux'] .arm {
		transform-origin: 0 0;
		animation-name: wave;
	}

	[data-guest='vehicules'] .car {
		transform-origin: 50% 100%;
		animation-name: race-stop-go;
	}

	[data-guest='vehicules'] .speed {
		animation-name: trail;
	}

	[data-guest='general'] .plane {
		animation-name: loop-the-loop;
	}

	@keyframes neck-peek {
		0% {
			opacity: 0;
			translate: 60% 40%;
		}

		25%,
		75% {
			opacity: 100%;
			translate: 0 0;
		}

		100% {
			opacity: 0;
			translate: 60% 40%;
		}
	}

	@keyframes hat-hop {
		0%,
		35% {
			translate: 0 0;
			rotate: 0deg;
		}

		50% {
			translate: 0 -40%;
			rotate: -30deg;
		}

		65%,
		100% {
			translate: 0 0;
			rotate: 0deg;
		}
	}

	@keyframes from-below {
		0% {
			opacity: 0;
			translate: 0 40%;
		}

		20%,
		80% {
			opacity: 100%;
			translate: 0 0;
		}

		100% {
			opacity: 0;
			translate: 0 40%;
		}
	}

	@keyframes pancake-flips {
		0%,
		20% {
			translate: 0 0;
			rotate: 0deg;
		}

		35% {
			translate: 0 -260%;
			rotate: 180deg;
		}

		48% {
			translate: 0 0;
			rotate: 360deg;
		}

		64% {
			translate: 0 -520%;
			rotate: 540deg;
		}

		80%,
		100% {
			translate: 0 0;
			rotate: 720deg;
		}
	}

	@keyframes float-across {
		0% {
			opacity: 0;
			translate: -50% 10%;
			rotate: -10deg;
		}

		20% {
			opacity: 100%;
		}

		50% {
			translate: 0 -6%;
			rotate: 6deg;
		}

		80% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: 50% 4%;
			rotate: -6deg;
		}
	}

	@keyframes swim {
		0%,
		100% {
			translate: 0 0;
		}

		25% {
			translate: -8% 4%;
		}

		50% {
			translate: 6% -4%;
		}

		75% {
			translate: -4% 2%;
		}
	}

	@keyframes bubble-up {
		0% {
			opacity: 0;
			translate: 0 0;
		}

		30% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: 0 -500%;
		}
	}

	@keyframes hang-and-swing {
		0% {
			translate: 0 -100%;
			rotate: 0deg;
		}

		20% {
			translate: 0 0;
			rotate: 0deg;
		}

		35% {
			rotate: 14deg;
		}

		50% {
			rotate: -12deg;
		}

		65% {
			rotate: 8deg;
		}

		80% {
			translate: 0 0;
			rotate: 0deg;
		}

		100% {
			translate: 0 -100%;
			rotate: 0deg;
		}
	}

	@keyframes wave {
		0%,
		30%,
		70%,
		100% {
			rotate: 0deg;
		}

		40%,
		60% {
			rotate: -25deg;
		}

		50% {
			rotate: 10deg;
		}
	}

	@keyframes race-stop-go {
		0% {
			opacity: 0;
			translate: -120% 0;
			rotate: 0deg;
		}

		25% {
			opacity: 100%;
			translate: 4% 0;
			rotate: -8deg;
		}

		35% {
			translate: 0 0;
			rotate: 0deg;
		}

		45% {
			translate: 0 -14%;
		}

		55%,
		75% {
			translate: 0 0;
			rotate: 0deg;
		}

		100% {
			opacity: 0;
			translate: 140% 0;
			rotate: 0deg;
		}
	}

	@keyframes trail {
		0%,
		20% {
			opacity: 100%;
		}

		30%,
		75% {
			opacity: 0;
		}

		85% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
		}
	}

	@keyframes loop-the-loop {
		0% {
			opacity: 0;
			translate: -90% 20%;
			rotate: 0deg;
		}

		20% {
			opacity: 100%;
			translate: -20% 0;
			rotate: 0deg;
		}

		60% {
			translate: 10% -10%;
			rotate: -360deg;
		}

		80% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: 90% -20%;
			rotate: -360deg;
		}
	}
</style>
