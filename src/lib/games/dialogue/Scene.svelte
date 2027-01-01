<!--
	Floup asks, the companion answers: the question (then the reaction) in Floup's bubble, the
	answer typed so far in the companion's. The text to type stays in the text zone of the game.
-->
<script lang="ts">
	import type { VoicePlayer } from '$lib/audio/voice-types';
	import Companion from '$lib/ui/components/Companion.svelte';
	import ListenButton from '$lib/ui/components/ListenButton.svelte';
	import type { DecorOf } from '../shared/decor';
	import { isRewarded, type GameView } from '../shared/game-view';
	import { leaveFocusInField } from '../shared/leave-focus';
	import Backdrop from './Backdrop.svelte';
	import HostFigure from './HostFigure.svelte';
	import { HOST_FRAME } from './shapes';
	import { answerSoFar, hostFace, pickedQuestion, questionOf, reactionOf } from './talk';
	import { QUESTIONS, REACTIONS } from './texts';

	interface Props {
		view: GameView;
		decor?: DecorOf<'dialogue'>;
		/** Says what Floup says, on demand, once it is recorded (audit P-12). */
		voice?: VoicePlayer | undefined;
	}

	let { view, decor = 'garden', voice }: Props = $props();

	const rewarded = $derived(isRewarded(view));
	const question = $derived(pickedQuestion(view) ?? questionOf(QUESTIONS, view)?.() ?? '');
	const reaction = $derived(reactionOf(REACTIONS, view)?.line() ?? '');
	/** What Floup says now: the question while the answer is typed, then his reaction. */
	const said = $derived(rewarded ? reaction : question);
	const listenable = $derived(voice?.has(said) ?? false);
	const face = $derived(hostFace(REACTIONS, view));
	const answer = $derived(answerSoFar(view));
	const sceneId = $derived(rewarded && view.scene.kind === 'scene' ? view.scene.id : undefined);
	const entrance = $derived(rewarded && view.scene.kind === 'variant' ? view.scene.index : null);
	/** Grows with every good key: the companion has said one more character. */
	const probe = $derived([...answer].length);
</script>

<div
	class="dialogue-scene"
	data-decor={decor}
	data-probe={probe}
	data-still={view.reducedMotion || undefined}
>
	<Backdrop {decor} />

	<div class="host-line" data-listen={listenable || undefined}>
		{#if rewarded}
			<p
				class="bubble speech"
				aria-hidden="true"
				data-reward
				data-reward-variant="0"
				data-still={view.reducedMotion || undefined}
			>
				{reaction}
				{@render tail('host')}
			</p>
		{:else}
			<p class="speech question">
				{question}
				{@render tail('host')}
			</p>
		{/if}
		{#if listenable && voice}
			<!-- Beside the bubble, it leaves the keys in the field: the child goes on typing. -->
			<span class="listen" data-floup-listen {@attach leaveFocusInField}>
				<ListenButton text={said} player={voice} />
			</span>
		{/if}
	</div>

	<div class="cast">
		<svg
			class="host"
			viewBox="0 0 {HOST_FRAME.width} {HOST_FRAME.height}"
			focusable="false"
			aria-hidden="true"
			data-scene={sceneId}
		>
			<HostFigure {face} {entrance} {sceneId} still={view.reducedMotion} />
		</svg>

		<p class="speech answer" aria-hidden="true" data-said={answer === '' ? undefined : true}>
			{#if answer === ''}
				<span class="dots"><span></span><span></span><span></span></span>
			{:else}
				<span class="said">{answer}</span>
			{/if}
			{@render tail('companion')}
		</p>

		<div class="companion">
			<Companion mood={view.mood} />
		</div>
	</div>
</div>

{#snippet tail(side: 'host' | 'companion')}
	<svg class="tail" data-side={side} viewBox="0 0 16 16" focusable="false" aria-hidden="true">
		<path class="tail-fill" d="M0 0L5 15L16 0Z" />
		<path class="tail-line" d="M0 0L5 15L16 0" />
	</svg>
{/snippet}

<style>
	.dialogue-scene {
		position: relative;
		display: grid;
		grid-template-rows: auto auto;
		align-content: space-between;
		gap: var(--dd-space-sm);
		inline-size: 100%;
		max-inline-size: var(--dd-size-scene-fit);
		padding: var(--dd-space-md) var(--dd-space-md) var(--dd-space-xs);
		overflow: hidden;
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-dialogue-sky);
	}

	/*
	 * Three lines of room for what Floup says, in large letters: it is the heart of the game, never
	 * the smallest text of the screen (E-22), and nothing below moves from one question to the next.
	 * In front of Floup and the companion, whatever their scenes draw.
	 */
	.host-line {
		position: relative;
		z-index: var(--dd-z-index-bubble);
		display: grid;
		align-items: end;
		min-block-size: calc(
			var(--dd-font-size-lg) * var(--dd-line-height-tight) * 3 + var(--dd-space-sm) * 2 +
				var(--dd-border-width-thick) * 2
		);
	}

	.speech {
		position: relative;
		margin: 0;
		padding: var(--dd-space-sm) var(--dd-space-md);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-bubble-border);
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-bubble-surface);
		color: var(--dd-color-bubble-text);
		font-size: var(--dd-font-size-base);
		font-weight: var(--dd-font-weight-bold);
		line-height: var(--dd-line-height-tight);
	}

	/* « Écouter » beside the bubble, once what Floup says is recorded. */
	.host-line[data-listen] {
		grid-template-columns: minmax(0, max-content) auto;
		justify-content: start;
		column-gap: var(--dd-space-sm);
	}

	/* Short of the right edge: the sky of the decor shows beside it. */
	.host-line .speech {
		justify-self: start;
		max-inline-size: var(--dd-size-dialogue-question-max);
		font-size: var(--dd-font-size-lg);
	}

	.cast {
		position: relative;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: end;
		gap: var(--dd-space-sm);
	}

	.host,
	.companion {
		inline-size: var(--dd-size-dialogue-character);
		block-size: var(--dd-size-dialogue-character);
		overflow: visible;
	}

	.companion {
		--dd-size-companion: var(--dd-size-dialogue-character);
	}

	.answer {
		align-self: center;
		justify-self: end;
		min-inline-size: var(--dd-size-touch-target-min);
		border-color: var(--dd-color-dialogue-answer-border);
		background-color: var(--dd-color-dialogue-answer-surface);
		color: var(--dd-color-dialogue-answer-text);
		overflow-wrap: anywhere;
	}

	.said {
		white-space: pre-wrap;
	}

	/* The companion is thinking: three still dots, never blinking. */
	.dots {
		display: inline-flex;
		gap: var(--dd-space-xs);
		align-items: center;
		block-size: calc(var(--dd-font-size-base) * var(--dd-line-height-tight));
	}

	.dots span {
		inline-size: var(--dd-space-sm);
		block-size: var(--dd-space-sm);
		border-radius: var(--dd-radius-pill);
		background-color: var(--dd-color-dialogue-answer-dot);
	}

	.tail {
		position: absolute;
		inline-size: var(--dd-size-bubble-tail);
		block-size: var(--dd-size-bubble-tail);
		overflow: visible;
	}

	/* Under Floup's bubble, pointing down to Floup. */
	.tail[data-side='host'] {
		inset-block-end: calc(var(--dd-size-bubble-tail) * -1 + var(--dd-border-width-thick));
		inset-inline-start: var(--dd-space-xl);
	}

	/* On the right of the answer, halfway down, pointing to the companion. */
	.tail[data-side='companion'] {
		inset-block: 0;
		inset-inline-end: calc(var(--dd-size-bubble-tail) * -1 + var(--dd-border-width-thick));
		margin-block: auto;
		rotate: -90deg;
	}

	.tail-fill {
		fill: var(--dd-color-bubble-surface);
	}

	.answer .tail-fill {
		fill: var(--dd-color-dialogue-answer-surface);
	}

	.tail-line {
		fill: transparent;
		stroke: var(--dd-color-bubble-border);
		stroke-width: var(--dd-border-width-thick);
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}

	/* Surprise scenes (ADR-034): Floup's joy, a moment after the last key. */
	[data-scene] :global(.figure),
	[data-scene] :global(.antenna),
	[data-scene] :global(.flower),
	[data-scene] :global(.heart) {
		transform-box: fill-box;
		transform-origin: 50% 100%;
		animation-duration: var(--dd-duration-scene);
		animation-delay: var(--dd-duration-reward-delay);
		animation-timing-function: var(--dd-easing-standard);
		animation-fill-mode: both;
	}

	[data-scene='bounce'] :global(.figure) {
		animation-name: bounce;
	}

	[data-scene='spin'] :global(.figure) {
		transform-origin: 50% 50%;
		animation-name: spin;
	}

	[data-scene='flip'] :global(.figure) {
		transform-origin: 50% 50%;
		animation-name: flip;
	}

	[data-scene='flower'] :global(.flower) {
		transform-origin: 50% 50%;
		animation-name: bloom;
	}

	[data-scene='antenna-whirl'] :global(.figure) {
		animation-name: hover;
	}

	/* The antenna turns around the top of the head, where it grows. */
	[data-scene='antenna-whirl'] :global(.antenna) {
		transform-box: view-box;
		transform-origin: 60px 31px;
		animation-name: whirl;
	}

	[data-scene='hearts'] :global(.heart) {
		transform-origin: 50% 50%;
		animation-name: rise;
	}

	[data-scene='hearts'] :global(.heart[data-index='1']) {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-base));
	}

	[data-scene='hearts'] :global(.heart[data-index='2']) {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-slow));
	}

	/* The scenes of 2026-12-14: more of them, so that a lesson rarely shows the same joy twice. */
	[data-scene] :global(.moustache),
	[data-scene] :global(.puff),
	[data-scene] :global(.balls),
	[data-scene] :global(.ball),
	[data-scene] :global(.bird),
	[data-scene] :global(.note),
	[data-scene] :global(.helmet) {
		transform-box: fill-box;
		transform-origin: 50% 50%;
		animation-duration: var(--dd-duration-scene);
		animation-delay: var(--dd-duration-reward-delay);
		animation-timing-function: var(--dd-easing-standard);
		animation-fill-mode: both;
	}

	/* Floup stretches like a rubber band, then springs back. */
	[data-scene='stretch'] :global(.figure) {
		animation-name: stretch;
	}

	/* A grand moustache grows under the eyes, then wiggles, very proud of itself. */
	[data-scene='moustache'] :global(.moustache) {
		animation-name: moustache;
	}

	/* A visit from the space world: a glass helmet comes down, Floup floats in it. */
	[data-scene='space-helmet'] :global(.helmet) {
		transform-origin: 50% 100%;
		animation-name: helmet;
	}

	[data-scene='space-helmet'] :global(.figure) {
		transform-origin: 50% 50%;
		animation-name: weightless;
	}

	/* Atchoum: Floup leans back, sneezes away from the companion, the antenna jumps. */
	[data-scene='sneeze'] :global(.figure) {
		animation-name: sneeze;
	}

	[data-scene='sneeze'] :global(.antenna) {
		animation-name: antenna-jump;
	}

	[data-scene='sneeze'] :global(.puff) {
		transform-origin: 100% 50%;
		animation-name: puff;
	}

	/* Three balls juggled above the head, one after the other, twice round. */
	[data-scene='juggle'] :global(.balls) {
		animation-name: show-props;
	}

	[data-scene='juggle'] :global(.ball) {
		animation-name: toss;
		animation-duration: calc(var(--dd-duration-scene) / 2);
		animation-timing-function: var(--dd-easing-steady);
		animation-iteration-count: 2;
	}

	[data-scene='juggle'] :global(.ball[data-index='1']) {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-scene) / 6);
	}

	[data-scene='juggle'] :global(.ball[data-index='2']) {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-scene) / 3);
	}

	/* A bird lands on Floup's head and sings two notes. */
	[data-scene='bird-song'] :global(.bird) {
		animation-name: bird-lands;
		animation-timing-function: var(--dd-easing-land);
	}

	[data-scene='bird-song'] :global(.note) {
		animation-name: rise;
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-slow));
	}

	[data-scene='bird-song'] :global(.note[data-index='1']) {
		animation-delay: calc(
			var(--dd-duration-reward-delay) + var(--dd-duration-slow) + var(--dd-duration-base)
		);
	}

	@keyframes stretch {
		0%,
		70%,
		100% {
			scale: 1 1;
		}

		20% {
			scale: 0.82 1.4;
		}

		38% {
			scale: 1.18 0.78;
		}

		52% {
			scale: 0.94 1.1;
		}

		62% {
			scale: 1.04 0.96;
		}
	}

	@keyframes moustache {
		0% {
			scale: 0;
		}

		20% {
			scale: 1.25;
		}

		30% {
			rotate: 0deg;
			scale: 1;
		}

		42%,
		66% {
			rotate: -9deg;
		}

		54%,
		78% {
			rotate: 9deg;
		}

		90%,
		100% {
			rotate: 0deg;
			scale: 1;
		}
	}

	@keyframes helmet {
		0% {
			opacity: 0;
			translate: 0 -120%;
		}

		18% {
			opacity: 100%;
			translate: 0 0;
		}

		24% {
			scale: 1.04 0.96;
		}

		30%,
		82% {
			opacity: 100%;
			translate: 0 0;
			scale: 1;
		}

		100% {
			opacity: 0;
			translate: 0 -120%;
		}
	}

	@keyframes weightless {
		0%,
		24%,
		100% {
			translate: 0 0;
			rotate: 0deg;
		}

		42% {
			translate: 0 -10%;
			rotate: -12deg;
		}

		62% {
			translate: 0 -12%;
			rotate: 10deg;
		}

		80% {
			translate: 0 -6%;
			rotate: -4deg;
		}
	}

	@keyframes sneeze {
		0%,
		55%,
		100% {
			rotate: 0deg;
			scale: 1 1;
		}

		20% {
			rotate: 7deg;
			scale: 0.96 1.06;
		}

		27% {
			rotate: -12deg;
			scale: 1.06 0.94;
		}

		38% {
			rotate: -4deg;
			scale: 1;
		}
	}

	@keyframes antenna-jump {
		0%,
		25%,
		60%,
		100% {
			translate: 0 0;
		}

		34% {
			translate: 0 -45%;
		}

		48% {
			translate: 0 8%;
		}
	}

	@keyframes puff {
		0%,
		24% {
			opacity: 0;
			scale: 0;
			translate: 0 0;
		}

		32% {
			opacity: 100%;
			scale: 1.1;
		}

		60% {
			opacity: 100%;
			scale: 1;
		}

		85%,
		100% {
			opacity: 0;
			scale: 1.3;
			translate: -40% -20%;
		}
	}

	@keyframes show-props {
		0% {
			opacity: 0;
		}

		10%,
		90% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
		}
	}

	/* One round of a ball: up over the head from left to right, back underneath, in the hands. */
	@keyframes toss {
		0%,
		100% {
			translate: -160% 160%;
		}

		15% {
			translate: -110% -150%;
		}

		30% {
			translate: 0 -260%;
		}

		45% {
			translate: 110% -150%;
		}

		60% {
			translate: 160% 160%;
		}

		80% {
			translate: 0 220%;
		}
	}

	@keyframes bird-lands {
		0% {
			opacity: 0;
			translate: 260% -300%;
			rotate: -20deg;
		}

		10% {
			opacity: 100%;
		}

		30% {
			translate: 0 0;
			rotate: 0deg;
		}

		40%,
		60% {
			translate: 0 -30%;
		}

		50%,
		70%,
		100% {
			opacity: 100%;
			translate: 0 0;
			rotate: 0deg;
		}
	}

	@keyframes bounce {
		0%,
		30%,
		60%,
		90%,
		100% {
			translate: 0 0;
		}

		15% {
			translate: 0 -16%;
		}

		45% {
			translate: 0 -10%;
		}

		75% {
			translate: 0 -5%;
		}
	}

	@keyframes spin {
		0% {
			rotate: 0deg;
		}

		80%,
		100% {
			rotate: 360deg;
		}
	}

	@keyframes flip {
		0% {
			translate: 0 0;
			rotate: 0deg;
		}

		40% {
			translate: 0 -30%;
		}

		70% {
			translate: 0 0;
			rotate: -360deg;
		}

		100% {
			translate: 0 0;
			rotate: -360deg;
		}
	}

	@keyframes bloom {
		0% {
			scale: 0;
		}

		30% {
			scale: 1.3;
		}

		45%,
		100% {
			scale: 1;
		}
	}

	@keyframes hover {
		0%,
		100% {
			translate: 0 0;
		}

		30%,
		70% {
			translate: 0 -14%;
		}
	}

	@keyframes whirl {
		0% {
			rotate: 0deg;
		}

		100% {
			rotate: 1080deg;
		}
	}

	@keyframes rise {
		0% {
			opacity: 0;
			translate: 0 40%;
		}

		25% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: 0 -160%;
		}
	}
</style>
