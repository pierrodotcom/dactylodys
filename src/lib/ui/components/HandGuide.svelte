<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import {
		HAND_STROKES,
		fingerAngle,
		fingerMoves,
		fingerPoses,
		keyboardSize,
		restingHands,
		type FingerMove,
		type FingerShape,
		type Point
	} from '$lib/keyboard/hands';
	import type { FingeringProfile, KeyboardGeometryDefinition, KeyPress } from '$lib/keyboard/types';
	import type { HandDrawing } from '$lib/state/types';
	import { readDurationToken } from '../motion';
	import { handFill } from './hand-fill';

	interface Props {
		geometry: KeyboardGeometryDefinition;
		fingering: FingeringProfile;
		/** Key presses to show, one after the other; none: the hands only rest on the keyboard. */
		presses: readonly KeyPress[];
		/** The presses are shown again each time it changes. */
		trigger: string;
		/** How the hands rest, as the child chose (version 20): filled, or only their contour. */
		drawing: HandDrawing;
		/** Calm motion: the finger lights up where it rests, it does not move. */
		still: boolean;
		/** Shows the presses again and again, after a pause, for a child whose eyes wander. */
		repeat?: boolean;
	}

	const MOVE_TOKEN = '--dd-duration-guide-move';
	const HOLD_TOKEN = '--dd-duration-guide-hold';
	const EASING_TOKEN = '--dd-easing-standard';
	const PAUSE_TOKEN = '--dd-duration-guide-pause';
	const OUTLINE_WIDTH = HAND_STROKES.finger + HAND_STROKES.outline * 2;
	/** The inside reaches under the middle of the contour: no gap shows between the two. */
	const FILL_WIDTH = HAND_STROKES.finger + HAND_STROKES.outline;

	let { geometry, fingering, presses, trigger, drawing, still, repeat = false }: Props = $props();

	const uid = $props.id();
	const maskId = `hands-inside-${uid}`;
	const hands = $derived(restingHands(geometry, fingering));
	const fill = $derived(handFill(hands, drawing));
	const size = $derived(keyboardSize(geometry));
	/** The fingers showing a press; `step` makes them new ones each time, which start from their rest. */
	let shown = $state.raw<{ readonly step: number; readonly moves: readonly FingerMove[] }>({
		step: 0,
		moves: []
	});
	let steps = 0;

	function sleep(ms: number, signal: AbortSignal): Promise<void> {
		return new Promise((resolve) => {
			const timer = setTimeout(resolve, ms);
			signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
		});
	}

	function showFingers(moves: readonly FingerMove[]) {
		steps += 1;
		shown = { step: steps, moves };
	}

	async function show(
		sequence: readonly (readonly FingerMove[])[],
		again: boolean,
		signal: AbortSignal
	) {
		showFingers([]);
		if (sequence.length === 0) return;
		const duration = readDurationToken(MOVE_TOKEN) * 2 + readDurationToken(HOLD_TOKEN);
		do {
			for (const fingers of sequence) {
				showFingers(fingers);
				await sleep(duration, signal);
				if (signal.aborted) return;
			}
			if (!again) return;
			showFingers([]);
			await sleep(readDurationToken(PAUSE_TOKEN), signal);
		} while (!signal.aborted);
	}

	/**
	 * Animated by the browser alone, its frames drawn once: the page computes nothing while the
	 * finger goes to the key, waits there, then comes back to its rest.
	 */
	function animated(transforms: readonly string[]) {
		const attach: Attachment<SVGElement> = (element) => {
			if (still || transforms.length === 0) return;
			const duration = readDurationToken(MOVE_TOKEN);
			const easing = getComputedStyle(element).getPropertyValue(EASING_TOKEN).trim();
			const frames = transforms.map((transform) => ({ transform }));
			const fill = 'forwards';
			let way = element.animate(frames, { duration, easing, fill });
			// One way at a time, the wait on the key between them: with two animations on it, or an end
			// delay, a box goes back to being moved by the page.
			const leave = setTimeout(
				() => {
					way.cancel();
					way = element.animate(frames.toReversed(), { duration, easing, fill });
				},
				duration + readDurationToken(HOLD_TOKEN)
			);
			return () => {
				clearTimeout(leave);
				way.cancel();
			};
		};
		return attach;
	}

	/** In parts of the keyboard, as the browser moves a box: it needs no size from the page. */
	function place({ x, y }: Point): string {
		return `${(x / size.width) * 100}%, ${(y / size.height) * 100}%`;
	}

	$effect(() => {
		void trigger;
		const sequence = presses
			.map((press) => fingerMoves(geometry, fingering, press))
			.filter((step) => step.length > 0);
		const controller = new AbortController();
		void show(sequence, repeat, controller.signal);
		return () => controller.abort();
	});

	/*
	 * The hands at rest are drawn once: only the finger that shows a key moves, in its own drawing.
	 * It covers all that this finger draws at rest (they are as wide as its contour), so it is
	 * hidden there meanwhile, rather than moved in the mask, the inside and the contour at once.
	 */
	const activeShapes = $derived(
		hands
			.flatMap((hand) => hand.fingers)
			.flatMap((shape) => {
				const move = shown.moves.find((candidate) => candidate.finger === shape.finger);
				return move === undefined ? [] : [{ shape, move }];
			})
	);
	const activeFingers = $derived(new Set(activeShapes.map(({ shape }) => shape.finger)));

	function isActive(shape: FingerShape): boolean {
		return activeFingers.has(shape.finger);
	}

	function pointsOf(points: readonly Point[]): string {
		return points.map((point) => `${point.x},${point.y}`).join(' ');
	}
</script>

<div class="hands" data-hand-guide data-hand-drawing={drawing} data-still={still || undefined}>
	<svg
		viewBox="0 0 {size.width} {size.height}"
		preserveAspectRatio="none"
		focusable="false"
		aria-hidden="true"
	>
		<!--
			The contour of the hands at rest: their inside is cut out of their outline, whole, so that no
			seam shows where a finger meets the palm. In contour, nothing else: the letters of the home
			row stay as legible as the others (E-11).
		-->
		<mask
			id={maskId}
			maskUnits="userSpaceOnUse"
			x="0"
			y="0"
			width={size.width}
			height={size.height}
		>
			<rect class="keep" x="0" y="0" width={size.width} height={size.height} />
			{#each hands as hand (hand.hand)}
				<g class="hand-cut">
					<polygon
						points={pointsOf(hand.palm)}
						stroke-width={HAND_STROKES.finger}
						stroke-linejoin="round"
					/>
					{#each hand.fingers as shape (shape.finger)}
						<line
							x1={shape.base.x}
							y1={shape.base.y}
							x2={shape.tip.x}
							y2={shape.tip.y}
							stroke-width={HAND_STROKES.finger}
							stroke-linecap="round"
							data-moving={isActive(shape) || undefined}
						/>
					{/each}
				</g>
			{/each}
		</mask>
		<!--
			Filled, the default (version 20): the inside, under the contour, as the hands were first
			drawn; a folded finger fainter, as its contour.
		-->
		{#if fill}
			<g class="hand-fill folded" data-hand-fill="folded">
				{#each fill.folded as shape (shape.finger)}
					<line
						x1={shape.base.x}
						y1={shape.base.y}
						x2={shape.tip.x}
						y2={shape.tip.y}
						stroke-width={FILL_WIDTH}
						stroke-linecap="round"
					/>
				{/each}
			</g>
			<g class="hand-fill" data-hand-fill="resting">
				{#each fill.palms as palm, index (index)}
					<polygon points={pointsOf(palm)} stroke-width={FILL_WIDTH} stroke-linejoin="round" />
				{/each}
				{#each fill.fingers as shape (shape.finger)}
					<line
						x1={shape.base.x}
						y1={shape.base.y}
						x2={shape.tip.x}
						y2={shape.tip.y}
						stroke-width={FILL_WIDTH}
						stroke-linecap="round"
						data-moving={isActive(shape) || undefined}
					/>
				{/each}
			</g>
		{/if}
		<g class="outline" mask="url(#{maskId})">
			{#each hands as hand (hand.hand)}
				<polygon
					points={pointsOf(hand.palm)}
					stroke-width={OUTLINE_WIDTH}
					stroke-linejoin="round"
				/>
				{#each hand.fingers.filter((shape) => !shape.folded) as shape (shape.finger)}
					<line
						x1={shape.base.x}
						y1={shape.base.y}
						x2={shape.tip.x}
						y2={shape.tip.y}
						stroke-width={OUTLINE_WIDTH}
						stroke-linecap="round"
						data-finger={shape.finger}
						data-moving={isActive(shape) || undefined}
					/>
				{/each}
			{/each}
		</g>
		<!--
			A reduced fingering (ADR-075, choice 6): the fingers it does not use are folded, short and
			faded. The hand keeps its shape and shows what to do with them; they never show a key.
		-->
		<g class="outline folded" mask="url(#{maskId})">
			{#each hands as hand (hand.hand)}
				{#each hand.fingers.filter((shape) => shape.folded) as shape (shape.finger)}
					<line
						x1={shape.base.x}
						y1={shape.base.y}
						x2={shape.tip.x}
						y2={shape.tip.y}
						stroke-width={OUTLINE_WIDTH}
						stroke-linecap="round"
						data-finger={shape.finger}
						data-folded
					/>
				{/each}
			{/each}
		</g>
	</svg>
	<!--
		Only the finger that shows a key is filled; it says which finger it is. Drawings of their own,
		above the hands at rest, which stay as they are while it moves: its knuckle stays, its body
		turns and stretches from there, its tip goes straight to the key, always round. Each moving
		part is a whole box, never a shape inside a drawing: only a box moves without the page.
	-->
	{#each activeShapes as { shape, move } (`${shown.step} ${shape.finger}`)}
		{@const poses = fingerPoses(shape.base, move)}
		{@const length = poses[0]?.length ?? 0}
		{@const angle = fingerAngle(shape)}
		<div class="active" data-active={shape.finger}>
			{@render part([shape.tip, shape.tip], 'tip', [
				'translate(0%, 0%)',
				`translate(${place({ x: move.to.x - move.from.x, y: move.to.y - move.from.y })})`
			])}
			{@render part([shape.base, shape.base], 'knuckle', [])}
			{@render part(
				[shape.base, shape.tip],
				'body',
				poses.map(
					(pose) =>
						`translate(${place(shape.base)}) rotate(${angle + pose.turn}deg) scaleX(${pose.length / length}) rotate(${-angle}deg) translate(${place({ x: -shape.base.x, y: -shape.base.y })})`
				)
			)}
		</div>
	{/each}
</div>

{#snippet part([from, to]: readonly [Point, Point], name: string, frames: readonly string[])}
	<svg
		class="part"
		data-part={name}
		viewBox="0 0 {size.width} {size.height}"
		preserveAspectRatio="none"
		focusable="false"
		aria-hidden="true"
		{@attach animated(frames)}
	>
		{#each [{ layer: 'outline', width: OUTLINE_WIDTH }, { layer: 'fill', width: HAND_STROKES.finger }] as { layer, width } (layer)}
			<line
				class={name === 'body' ? `active-${layer}` : undefined}
				x1={from.x}
				y1={from.y}
				x2={to.x}
				y2={to.y}
				stroke-width={width}
				stroke-linecap={name === 'body' ? 'butt' : 'round'}
			/>
		{/each}
	</svg>
{/snippet}

<style>
	/* Covers the keys of KeyboardView exactly: its padding, less half a gap on each side. */
	.hands {
		position: absolute;
		inset: calc(var(--dd-space-sm) - var(--dd-size-key-gap) / 2);
		z-index: var(--dd-z-index-guide);
		opacity: var(--dd-opacity-hand);
		pointer-events: none;
	}

	svg {
		display: block;
		inline-size: 100%;
		block-size: 100%;
		overflow: hidden;
	}

	.active {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}

	/* What is out of the keyboard at rest may come in with the movement: `.active` cuts it. */
	.part {
		position: absolute;
		inset: 0;
		overflow: visible;
		transform-origin: top left;
		will-change: transform;
	}

	/* Light and shade of a mask, never a colour on screen: the theme and the system leave them. */
	mask {
		forced-color-adjust: none;
	}

	.keep {
		fill: var(--dd-color-hand-mask-keep);
	}

	/* Its own name: a game draws `.cut` too (the cuts of the recipe), and the tests look for them. */
	.hand-cut polygon,
	.hand-cut line {
		fill: var(--dd-color-hand-mask-cut);
		stroke: var(--dd-color-hand-mask-cut);
	}

	/* Its own name, as `hand-cut`: `.fill` is a common word for a drawing. */
	.hand-fill polygon,
	.hand-fill line {
		fill: var(--dd-color-hand-fill);
		stroke: var(--dd-color-hand-fill);
	}

	.outline polygon,
	.outline line,
	[data-part] line:first-child {
		fill: var(--dd-color-hand-outline);
		stroke: var(--dd-color-hand-outline);
	}

	/* Drawn by the finger that moves (`.active`). */
	[data-moving] {
		visibility: hidden;
	}

	.folded {
		opacity: var(--dd-opacity-hand-folded);
	}

	[data-part] line:last-child {
		stroke: var(--dd-color-hand-active);
	}
</style>
