<svelte:options namespace="svg" />

<!--
	The surprise scenes of 2026-12-14 (ADR-034): on the desk and over the sheet (`desk`, in scene
	units), or at the tip of the line just drawn (`tip`, in the units of the picture).
-->
<script lang="ts">
	import { ellipsePath as oval } from './geometry';

	interface Props {
		sceneId: string | undefined;
		layer: 'desk' | 'tip';
	}

	let { sceneId, layer }: Props = $props();

	/** The pads of a cat's paw, around (x, y). */
	function pads(x: number, y: number, size: number): string {
		return (
			oval(x, y + size * 0.5, size, size * 0.8) +
			oval(x - size * 1.1, y - size * 0.6, size * 0.42, size * 0.5) +
			oval(x - size * 0.38, y - size * 1.1, size * 0.42, size * 0.5) +
			oval(x + size * 0.38, y - size * 1.1, size * 0.42, size * 0.5) +
			oval(x + size * 1.1, y - size * 0.6, size * 0.42, size * 0.5)
		);
	}

	const PAW = {
		arm: 'M540 134C500 130 440 132 404 138C394 140 392 160 404 162C440 168 500 170 540 166Z',
		toes: oval(390, 137, 10, 9) + oval(383, 150, 10, 9) + oval(390, 163, 10, 9),
		pad: pads(398, 150, 5.4),
		print: pads(356, 150, 7.4)
	};
	const PLANE = {
		top: 'M0 0L-34 -6L-22 2Z',
		under: 'M0 0L-22 2L-28 10Z',
		fold: 'M0 0L-22 2'
	};
	const BLOB = {
		body: 'M-14 -2C-18 -12 -8 -20 0 -16C8 -22 18 -14 14 -4C20 4 12 14 2 12C-6 18 -18 10 -14 -2Z',
		eyes: oval(-5, -6, 4, 4.6) + oval(6, -6, 4, 4.6),
		pupils: oval(-4, -5, 1.8, 2.2) + oval(7, -5, 1.8, 2.2),
		smile: 'M-6 3Q1 9 8 3'
	};
	const STAMP = {
		knob: oval(360, 140, 9, 7),
		neck: 'M356 146L357 160L363 160L364 146Z',
		block: 'M344 160L376 160L378 172L342 172Z',
		rubber: 'M342 172L378 172L378 177L342 177Z',
		ring: oval(360, 196, 17, 17),
		star: 'M360 184L363.5 191.5L371.4 192.3L365.4 197.6L367.2 205.4L360 201.4L352.8 205.4L354.6 197.6L348.6 192.3L356.5 191.5Z'
	};
	const BEE = {
		body: oval(0, 0, 9, 6.4),
		stripes: 'M-2 -6L-2 6M3 -5.4L3 5.4',
		wings: oval(-2, -9, 4.6, 5.6) + oval(3, -8.4, 4, 5),
		sting: 'M9 0L13 0',
		eye: oval(-6, -1.4, 1.1, 1.3)
	};
	const EYES = [
		{ side: 'left', white: oval(-11, -8, 8.4, 8.4), pupil: oval(-9, -7, 3.8, 3.8) },
		{ side: 'right', white: oval(9, -10, 9.4, 9.4), pupil: oval(11, -9, 4.2, 4.2) }
	] as const;
	const FRAME = {
		outer: 'M160 34L360 34L360 230L160 230Z',
		inner: 'M172 46L348 46L348 218L172 218Z',
		corners: oval(160, 34, 5, 5) + oval(360, 34, 5, 5) + oval(160, 230, 5, 5) + oval(360, 230, 5, 5)
	};
	const BREEZE = {
		lines: 'M500 150Q470 144 446 152M508 172Q476 166 452 176M496 194Q474 190 454 198',
		corner: 'M410 232L410 178Q388 194 352 232Z',
		cornerBack: 'M410 178Q388 194 352 232L410 232Z'
	};
</script>

{#if layer === 'desk'}
	{#if sceneId === 'cat-paw'}
		<path class="stunt print" d={PAW.print} />
		<g class="stunt paw">
			<path class="fur" d={PAW.arm} />
			<path class="fur" d={PAW.toes} />
			<path class="ink-line" d={PAW.toes} />
			<path class="ink-line" d={PAW.arm} />
			<path class="pad" d={PAW.pad} />
		</g>
	{:else if sceneId === 'paper-plane'}
		<g transform="translate(-20 70) scale(1.6)">
			<g class="stunt plane">
				<path class="paper-fill" d={PLANE.under} />
				<path class="ink-line" d={PLANE.under} />
				<path class="paper-fill" d={PLANE.top} />
				<path class="ink-line" d={PLANE.top} />
				<path class="ink-line" d={PLANE.fold} />
			</g>
		</g>
	{:else if sceneId === 'stamp-star'}
		<g class="stunt seal">
			<path class="seal-ink" d={STAMP.ring} />
			<path class="seal-star" d={STAMP.star} />
		</g>
		<g class="stunt stamp">
			<path class="wood" d={STAMP.knob} />
			<path class="ink-line" d={STAMP.knob} />
			<path class="wood" d={STAMP.neck} />
			<path class="ink-line" d={STAMP.neck} />
			<path class="wood" d={STAMP.block} />
			<path class="ink-line" d={STAMP.block} />
			<path class="rubber" d={STAMP.rubber} />
			<path class="ink-line" d={STAMP.rubber} />
		</g>
	{:else if sceneId === 'bee-buzz'}
		<g transform="translate(40 40) scale(1.6)">
			<g class="stunt bee">
				<path class="wing" d={BEE.wings} />
				<path class="ink-line" d={BEE.wings} />
				<path class="ink-line" d={BEE.sting} />
				<path class="bee-body" d={BEE.body} />
				<path class="stripe" d={BEE.stripes} />
				<path class="ink-line" d={BEE.body} />
				<path class="ink-dot" d={BEE.eye} />
			</g>
		</g>
	{:else if sceneId === 'museum-frame'}
		<g class="stunt frame">
			<path class="gilt" fill-rule="evenodd" d={FRAME.outer + FRAME.inner} />
			<path class="ink-line" d={FRAME.outer} />
			<path class="ink-line" d={FRAME.inner} />
			<path class="gilt-dark" d={FRAME.corners} />
			<path class="ink-line" d={FRAME.corners} />
		</g>
	{:else if sceneId === 'breeze-flap'}
		<path class="stunt breeze" d={BREEZE.lines} />
		<g class="stunt flap">
			<path class="desk-fill" d={BREEZE.cornerBack} />
			<path class="paper-back" d={BREEZE.corner} />
			<path class="ink-line" d={BREEZE.corner} />
		</g>
	{/if}
{:else if sceneId === 'ink-blob'}
	<g transform="scale(1.5)">
		<g class="stunt blob">
			<path class="blob-body" d={BLOB.body} />
			<path class="ink-line" d={BLOB.body} />
			<g class="stunt face">
				<path class="paper-fill" d={BLOB.eyes} />
				<path class="ink-dot" d={BLOB.pupils} />
				<path class="smile" d={BLOB.smile} />
			</g>
		</g>
	</g>
{:else if sceneId === 'googly-eyes'}
	<g transform="scale(1.6)">
		{#each EYES as eye (eye.side)}
			<g class="stunt googly" data-side={eye.side}>
				<path class="paper-fill" d={eye.white} />
				<path class="ink-line" d={eye.white} />
				<path class="stunt pupil ink-dot" data-side={eye.side} d={eye.pupil} />
			</g>
		{/each}
	</g>
{/if}

<style>
	path {
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	.ink-line,
	.smile,
	.breeze {
		fill: transparent;
		stroke: var(--dd-color-drawing-ink);
		stroke-width: var(--dd-border-width-thick);
	}

	.breeze {
		stroke: var(--dd-color-drawing-line);
	}

	.ink-dot {
		fill: var(--dd-color-drawing-ink);
	}

	.fur {
		fill: var(--dd-color-drawing-fur);
	}

	.pad {
		fill: var(--dd-color-drawing-pink);
	}

	.print {
		fill: var(--dd-color-drawing-print);
	}

	.paper-fill {
		fill: var(--dd-color-drawing-white);
	}

	.paper-back {
		fill: var(--dd-color-drawing-stone);
	}

	.desk-fill {
		fill: var(--dd-color-drawing-desk);
	}

	.wood {
		fill: var(--dd-color-drawing-wood);
	}

	.rubber,
	.seal-star {
		fill: var(--dd-color-drawing-hull);
	}

	.seal-ink {
		fill: transparent;
		stroke: var(--dd-color-drawing-hull);
		stroke-width: var(--dd-border-width-target);
	}

	.bee-body {
		fill: var(--dd-color-drawing-gold);
	}

	.stripe {
		fill: transparent;
		stroke: var(--dd-color-drawing-ink);
		stroke-width: var(--dd-border-width-target);
	}

	.wing {
		fill: var(--dd-color-drawing-bubble);
	}

	.blob-body {
		fill: var(--dd-color-drawing-blob);
	}

	.gilt {
		fill: var(--dd-color-drawing-gold);
	}

	.gilt-dark {
		fill: var(--dd-color-drawing-gold-dark);
	}

	/* Like the other scenes of the game: a moment after the last key, long enough to be seen. */
	.stunt {
		transform-box: fill-box;
		transform-origin: 50% 50%;
		animation-duration: var(--dd-duration-scene);
		animation-delay: var(--dd-duration-reward-delay);
		animation-timing-function: var(--dd-easing-standard);
		animation-fill-mode: both;
	}

	/* A visit from the animal world: a cat's paw pats the sheet twice and leaves its mark. */
	:global([data-scene='cat-paw']) .paw {
		transform-origin: 100% 50%;
		animation-name: paw-pats;
	}

	:global([data-scene='cat-paw']) .print {
		animation-name: print-stays;
	}

	/* A paper plane crosses over the sheet with a loop. */
	:global([data-scene='paper-plane']) .plane {
		animation-name: plane-flies;
		animation-timing-function: var(--dd-easing-steady);
	}

	/* A drop of ink falls at the tip of the line and becomes a happy little creature. */
	:global([data-scene='ink-blob']) .blob {
		animation-name: blob-splats;
	}

	:global([data-scene='ink-blob']) .face {
		animation-name: face-shows;
	}

	/* A rubber stamp comes down on the corner of the sheet and leaves a star. */
	:global([data-scene='stamp-star']) .stamp {
		transform-origin: 50% 100%;
		animation-name: stamp-presses;
	}

	:global([data-scene='stamp-star']) .seal {
		animation-name: seal-stays;
	}

	/* A bee buzzes around the sheet. */
	:global([data-scene='bee-buzz']) .bee {
		animation-name: bee-flies;
		animation-timing-function: var(--dd-easing-steady);
	}

	/* Two googly eyes stick at the tip of the line and roll. */
	:global([data-scene='googly-eyes']) .googly {
		animation-name: eyes-stick;
	}

	:global([data-scene='googly-eyes']) .pupil {
		animation-name: pupil-rolls;
		animation-duration: calc(var(--dd-duration-scene) / 2);
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-slow));
		animation-iteration-count: 2;
		animation-timing-function: var(--dd-easing-steady);
	}

	:global([data-scene='googly-eyes']) .pupil[data-side='right'] {
		animation-direction: reverse;
	}

	/* A gold frame closes around the drawing, as in a museum. */
	:global([data-scene='museum-frame']) .frame {
		animation-name: frame-closes;
	}

	/* A breeze lifts the corner of the sheet, which flaps and lies down again. */
	:global([data-scene='breeze-flap']) .breeze {
		animation-name: breeze-blows;
	}

	:global([data-scene='breeze-flap']) .flap {
		transform-origin: 100% 100%;
		animation-name: corner-flaps;
	}

	@keyframes paw-pats {
		0% {
			translate: 100% 0;
		}

		18%,
		50% {
			translate: 0 0;
		}

		30%,
		62% {
			translate: 30% 0;
		}

		38% {
			translate: 0 0;
		}

		75% {
			translate: 0 0;
		}

		100% {
			translate: 100% 0;
		}
	}

	@keyframes print-stays {
		0%,
		17% {
			opacity: 0;
		}

		20%,
		100% {
			opacity: 100%;
		}
	}

	@keyframes plane-flies {
		0% {
			opacity: 0;
			translate: 0 0;
			rotate: 10deg;
		}

		8% {
			opacity: 100%;
		}

		35% {
			translate: 375% 50%;
			rotate: 0deg;
		}

		48% {
			translate: 500% -75%;
			rotate: -120deg;
		}

		58% {
			translate: 475% 38%;
			rotate: -270deg;
		}

		70% {
			translate: 625% 75%;
			rotate: -360deg;
		}

		92% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: 940% -50%;
			rotate: -370deg;
		}
	}

	@keyframes blob-splats {
		0% {
			opacity: 0;
			translate: 0 -300%;
			scale: 0.4;
		}

		16% {
			opacity: 100%;
			translate: 0 0;
			scale: 0.6;
		}

		24% {
			scale: 1.3 0.8;
		}

		34%,
		60% {
			translate: 0 0;
			scale: 1;
		}

		68% {
			translate: 0 -40%;
		}

		76%,
		100% {
			opacity: 100%;
			translate: 0 0;
			scale: 1;
		}
	}

	@keyframes face-shows {
		0%,
		36% {
			opacity: 0;
			scale: 0.4;
		}

		46%,
		100% {
			opacity: 100%;
			scale: 1;
		}
	}

	@keyframes stamp-presses {
		0% {
			opacity: 0;
			translate: 0 -120%;
		}

		12% {
			opacity: 100%;
		}

		28% {
			translate: 0 0;
			scale: 1;
		}

		36% {
			translate: 0 40%;
			scale: 1.06 0.9;
		}

		48% {
			translate: 0 0;
			scale: 1;
		}

		80% {
			opacity: 100%;
			translate: 0 -40%;
		}

		100% {
			opacity: 0;
			translate: 0 -120%;
		}
	}

	@keyframes seal-stays {
		0%,
		34% {
			opacity: 0;
			scale: 0.8;
		}

		38% {
			opacity: 100%;
			scale: 1.05;
		}

		46%,
		100% {
			opacity: 100%;
			scale: 1;
		}
	}

	@keyframes bee-flies {
		0% {
			opacity: 0;
			translate: 0 0;
			rotate: 0deg;
		}

		8% {
			opacity: 100%;
		}

		22% {
			translate: 625% 139%;
			rotate: 10deg;
		}

		34% {
			translate: 903% -35%;
			rotate: -10deg;
		}

		44% {
			translate: 764% -104%;
			rotate: -170deg;
		}

		54% {
			translate: 625% -13%;
			rotate: -340deg;
		}

		66% {
			translate: 1181% 69%;
			rotate: -360deg;
		}

		80% {
			translate: 1493% -35%;
			rotate: -350deg;
		}

		92% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: 1806% -69%;
			rotate: -360deg;
		}
	}

	@keyframes eyes-stick {
		0% {
			opacity: 0;
			scale: 0;
		}

		14% {
			opacity: 100%;
			scale: 1.25;
		}

		22%,
		100% {
			opacity: 100%;
			scale: 1;
		}
	}

	@keyframes pupil-rolls {
		0%,
		100% {
			translate: 0 0;
		}

		25% {
			translate: -45% 30%;
		}

		50% {
			translate: -80% -10%;
		}

		75% {
			translate: -30% -45%;
		}
	}

	@keyframes frame-closes {
		0% {
			opacity: 0;
			scale: 1.3;
		}

		22% {
			opacity: 100%;
			scale: 0.97;
		}

		30%,
		100% {
			opacity: 100%;
			scale: 1;
		}
	}

	@keyframes breeze-blows {
		0% {
			opacity: 0;
			translate: 30% 0;
		}

		15%,
		60% {
			opacity: 100%;
		}

		80%,
		100% {
			opacity: 0;
			translate: -30% 0;
		}
	}

	@keyframes corner-flaps {
		0%,
		12% {
			opacity: 0;
			scale: 0;
		}

		24% {
			opacity: 100%;
			scale: 1;
		}

		36% {
			scale: 0.5;
		}

		48% {
			scale: 1.1;
		}

		60% {
			scale: 0.6;
		}

		72% {
			opacity: 100%;
			scale: 0.9;
		}

		90%,
		100% {
			opacity: 0;
			scale: 0;
		}
	}
</style>
