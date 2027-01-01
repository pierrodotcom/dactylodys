<script lang="ts">
	/*
	 * The hideout (ADR-057, proposal 18): one room of it, what the child set down there, and the
	 * companion. An empty place is only its furniture: nothing to win is shown. Decorative for screen
	 * readers: the objects and the places are named by the buttons laid over it. While an object is
	 * held, the places it may go to, and the companion when it can wear it, are outlined (`lit`), the
	 * one under the hand more (`aimed`). By the mood chosen, or the dark theme, night falls and the
	 * lights glow; they breathe and the leaves sway, unless motion is reduced or `still` is set (while
	 * the child moves an object).
	 */
	import type { Component } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import type { HideoutAmbience } from '$lib/state/types';
	import type { Frame } from '$lib/ui/companion/geometry';
	import StoryDino from '$lib/ui/story/StoryDino.svelte';
	import { DECORATION_ARTS } from './decorations';
	import HideoutDecoration from './HideoutDecoration.svelte';
	import type { Pose } from './layout';
	import { COMPANION_GROUND, COMPANION_SPOT, ROOMS, SCENE_HEIGHT, SCENE_WIDTH } from './places';
	import { reactionOf } from './reactions';
	import { round } from './rooms/drawing';
	import './rooms/paints.css';
	import { ROOM_DRAWINGS } from './rooms/registry';

	export interface SceneObject {
		readonly id: string;
		readonly artId: string;
		/** For a trophy of keys: its keys (`trophyKeys`). */
		readonly keys?: readonly string[];
		readonly pose: Pose;
		/** Away from a marked place: a nail holds what hangs. */
		readonly free: boolean;
	}

	export interface SceneMark {
		readonly id: string;
		readonly frame: Frame;
		readonly aimed: boolean;
	}

	interface Props {
		roomId: string;
		/** What is set down in the room, from the back to the front. */
		objects: readonly SceneObject[];
		/** Where the object held may go, outlined; none: nothing is held. */
		marks?: readonly SceneMark[];
		/** The object held: it rises a little, and fades while it is dragged away. */
		held?: string | null;
		dragging?: boolean;
		/** The object just set down; a new `run` makes it land again. */
		landed?: { readonly id: string; readonly run: number } | null;
		/** The object touched; a new `run` makes it react again. */
		reacting?: { readonly id: string; readonly run: number } | null;
		ambience?: HideoutAmbience | null;
		/** Where the companion stands, and whether it looks to the left. */
		companion?: { readonly x: number; readonly flip: boolean };
		/** No movement at all: the child is moving an object. */
		still?: boolean;
	}

	let {
		roomId,
		objects,
		marks = [],
		held = null,
		dragging = false,
		landed = null,
		reacting = null,
		ambience = null,
		companion = { x: COMPANION_SPOT.x, flip: false },
		still = false
	}: Props = $props();

	const uid = $props.id();

	/** Corner of an outlined zone, in units of the cabin. */
	const MARK_CORNER = 6;

	const room = $derived(ROOMS[roomId]);
	const Room = $derived<Component<{ uid: string }> | undefined>(ROOM_DRAWINGS[roomId]);
	const floorTop = $derived(room?.floor[1] ?? SCENE_HEIGHT);
	/** On the walls and the furniture first, then on the floor, from the back to the front. */
	const onFloor = $derived(
		objects
			.filter((one) => one.pose.point[1] >= floorTop && standing(one))
			.sort((a, b) => a.pose.point[1] - b.pose.point[1])
	);
	const behind = $derived([
		...objects.filter((one) => !onFloor.includes(one)),
		...onFloor.filter((one) => one.pose.point[1] < COMPANION_GROUND)
	]);
	const inFront = $derived(onFloor.filter((one) => one.pose.point[1] >= COMPANION_GROUND));

	function standing({ artId }: SceneObject): boolean {
		return DECORATION_ARTS[artId]?.mount === 'stand';
	}

	function transformOf({ pose }: SceneObject): string {
		const scale = Math.round(pose.scale * 1000) / 1000;
		return `translate(${pose.point[0]} ${pose.point[1]}) scale(${pose.flipped ? -scale : scale} ${scale})`;
	}

	/** Where the companion goes, in units of the drawing: a position computed from it (rule 7). */
	function walkTo(x: number): Attachment<SVGElement> {
		return (node) => {
			node.style.setProperty('--dd-hideout-companion-x', `${x - COMPANION_SPOT.x}px`);
		};
	}

	/** The little lights along the beam, and the colour of each, in turn. */
	const FAIRY_PINS = [64, 152, 240, 328, 420];
	const FAIRY_SAG = 14;
	const fairyPath = FAIRY_PINS.slice(1)
		.map((x, i) => {
			const from = FAIRY_PINS[i] ?? 0;
			return `${i === 0 ? `M${from} 20` : ''}Q${(from + x) / 2} ${20 + FAIRY_SAG * 2} ${x} 20`;
		})
		.join('');
	const FAIRY_BULBS = FAIRY_PINS.slice(1).flatMap((x, i) => {
		const from = FAIRY_PINS[i] ?? 0;
		return [0.25, 0.5, 0.75].map((t, j) => ({
			x: round(from + (x - from) * t),
			y: round(20 + FAIRY_SAG * 2 * 2 * t * (1 - t)),
			tone: (i * 3 + j) % 3
		}));
	});

	/** The flags of the party, along the beam, and their colour in turn. */
	const FLAG = 24;
	const FLAGS = Array.from({ length: Math.floor(SCENE_WIDTH / FLAG) }, (_, i) => ({
		x: i * FLAG + 4,
		y: round(21 + Math.sin((((i % 8) + 0.5) / 8) * Math.PI) * 9),
		tone: i % 3
	}));
	const LANTERNS = [36, 268, 524];
	/** Paper confetti on the floor: where, and its colour in turn. */
	const CONFETTI = Array.from({ length: 34 }, (_, i) => ({
		x: (i * 97) % 552,
		y: 256 + ((i * 41) % 60),
		turn: (i * 53) % 180,
		tone: i % 3
	}));
</script>

{#snippet drawn(object: SceneObject)}
	{@const art = DECORATION_ARTS[object.artId]}
	{#if art}
		{@const landing = landed?.id === object.id ? landed.run : 0}
		{@const reaction = reacting?.id === object.id ? reacting.run : 0}
		{#key landing}
			<g
				class="placed"
				data-placed-object={object.id}
				data-held={held === object.id || undefined}
				data-dragging={(held === object.id && dragging) || undefined}
				data-landed={landing > 0 || undefined}
			>
				{#key reaction}
					<g
						class="reacts"
						data-mount={art.mount}
						data-reaction={reaction > 0 ? reactionOf(object.artId, art) : undefined}
					>
						{#if object.free && art.mount === 'hang'}
							<circle class="nail" cx={object.pose.point[0]} cy={object.pose.point[1]} r="2" />
						{/if}
						<g transform={transformOf(object)}>
							<HideoutDecoration artId={object.artId} {art} keys={object.keys ?? []} />
						</g>
					</g>
				{/key}
			</g>
		{/key}
	{/if}
{/snippet}

<svg
	class="hideout"
	viewBox="0 0 {SCENE_WIDTH} {SCENE_HEIGHT}"
	aria-hidden="true"
	focusable="false"
	data-room={roomId}
	data-ambience={ambience ?? undefined}
	data-still={still || undefined}
>
	<defs>
		<linearGradient id="{uid}-sky" x1="0" y1="0" x2="0" y2="1">
			<stop class="sky-high" offset="0" />
			<stop class="sky-low" offset="1" />
		</linearGradient>
		<radialGradient id="{uid}-glow">
			<stop class="glow-stop" offset="0" />
			<stop class="glow-stop end" offset="1" />
		</radialGradient>
		{#each [0, 1, 2] as tone (tone)}
			<radialGradient id="{uid}-fairy-{tone}">
				<stop class="fairy-stop tone-{tone}" offset="0.25" />
				<stop class="fairy-stop tone-{tone} end" offset="1" />
			</radialGradient>
		{/each}
		<linearGradient id="{uid}-depth" x1="0" y1="0" x2="0" y2="1">
			<stop class="depth-stop" offset="0" />
			<stop class="depth-stop end" offset="0.45" />
		</linearGradient>
		<linearGradient id="{uid}-beam" x1="0" y1="0" x2="0" y2="1">
			<stop class="glow-stop" offset="0" />
			<stop class="glow-stop end" offset="1" />
		</linearGradient>
	</defs>

	{#if Room}
		<Room {uid} />
	{/if}

	<path class="fairy-string" d={fairyPath} />
	{#if ambience === 'party'}
		<g data-party>
			{#each CONFETTI as scrap, index (index)}
				<rect
					class="confetti tone-{scrap.tone}"
					x={scrap.x}
					y={scrap.y}
					width="5"
					height="2.6"
					transform="rotate({scrap.turn} {scrap.x} {scrap.y})"
				/>
			{/each}
			{#each FLAGS as flag, index (index)}
				<path
					class="flag tone-{flag.tone}"
					d="M{flag.x} {flag.y}H{flag.x + FLAG - 6}L{flag.x + FLAG / 2 - 3} {flag.y + 15}Z"
				/>
			{/each}
		</g>
	{/if}

	{#each behind as object (object.id)}
		{@render drawn(object)}
	{/each}

	<g class="companion-spot" data-companion-at={companion.x} {@attach walkTo(companion.x)}>
		<ellipse
			class="cast"
			cx={COMPANION_SPOT.x + COMPANION_SPOT.size / 2}
			cy={COMPANION_GROUND}
			rx="34"
			ry="4.4"
		/>
		<StoryDino
			x={COMPANION_SPOT.x}
			y={COMPANION_SPOT.y}
			size={COMPANION_SPOT.size}
			flip={companion.flip}
			mood="happy"
		/>
	</g>

	{#each inFront as object (object.id)}
		{@render drawn(object)}
	{/each}

	<!-- Night falls on the whole room, by the theme or the mood; the lights then glow above it. -->
	<rect class="night" x="0" y="0" width={SCENE_WIDTH} height={SCENE_HEIGHT} />
	{#if room}
		<circle
			class="lamp-night"
			cx={room.lamp[0]}
			cy={room.lamp[1]}
			r="60"
			fill="url(#{uid}-glow)"
			data-effect
			data-lamp
		/>
	{/if}
	{#if ambience === 'party'}
		{#each LANTERNS as x, index (x)}
			<circle
				class="fairy-glow tone-{index}"
				cx={x}
				cy="52"
				r="26"
				fill="url(#{uid}-fairy-{index})"
				data-effect
			/>
			<path class="lantern-string" d="M{x} 20V38" />
			<ellipse class="lantern tone-{index}" cx={x} cy="52" rx="13" ry="14" />
			<path
				class="lantern-string"
				d="M{x - 7} 40Q{x - 10} 52 {x - 7} 64M{x + 7} 40Q{x + 10} 52 {x + 7} 64M{x} 38V66"
			/>
		{/each}
	{/if}
	{#each FAIRY_BULBS as bulb, index (index)}
		<circle
			class="fairy-glow tone-{bulb.tone}"
			cx={bulb.x}
			cy={bulb.y + 5}
			r="9"
			fill="url(#{uid}-fairy-{bulb.tone})"
			data-effect
			data-twinkle={index % 3}
		/>
	{/each}
	{#each FAIRY_BULBS as bulb, index (index)}
		<path
			class="fairy-cap"
			d="M{bulb.x - 1.4} {bulb.y}H{bulb.x + 1.4}V{bulb.y + 2}H{bulb.x - 1.4}Z"
		/>
		<path
			class="fairy tone-{bulb.tone}"
			d="M{bulb.x} {bulb.y + 1.6}C{bulb.x + 3} {bulb.y + 3} {bulb.x + 2.6} {bulb.y +
				7.4} {bulb.x} {bulb.y + 8}C{bulb.x - 2.6} {bulb.y + 7.4} {bulb.x - 3} {bulb.y +
				3} {bulb.x} {bulb.y + 1.6}Z"
			data-index={index}
		/>
	{/each}

	{#each marks as mark (mark.id)}
		<rect
			class="mark"
			x={mark.frame[0]}
			y={mark.frame[1]}
			width={mark.frame[2]}
			height={mark.frame[3]}
			rx={MARK_CORNER}
			data-mark={mark.id}
			data-aimed={mark.aimed || undefined}
		/>
	{/each}
</svg>

<style>
	.hideout {
		display: block;
		inline-size: 100%;
		block-size: auto;
	}

	.companion-spot {
		translate: var(--dd-hideout-companion-x) 0;
		transition-property: translate;
		transition-duration: var(--dd-duration-hideout-walk);
		transition-timing-function: var(--dd-easing-standard);
	}

	.flag,
	.lantern {
		stroke: var(--dd-color-hideout-ink);
		stroke-width: var(--dd-border-width-thin);
		vector-effect: non-scaling-stroke;
	}

	.lantern-string {
		fill: transparent;
		stroke: var(--dd-color-hideout-cord);
		stroke-width: var(--dd-border-width-thin);
		vector-effect: non-scaling-stroke;
	}

	.flag.tone-0,
	.confetti.tone-0,
	.lantern.tone-0 {
		fill: var(--dd-color-hideout-fairy-a);
	}

	.flag.tone-1,
	.confetti.tone-1,
	.lantern.tone-1 {
		fill: var(--dd-color-hideout-fairy-b);
	}

	.flag.tone-2,
	.confetti.tone-2,
	.lantern.tone-2 {
		fill: var(--dd-color-hideout-fairy-c);
	}

	/* Touched, an object answers once: what hangs swings, what stands hops, shakes or floats up. */
	.reacts {
		transform-box: fill-box;
		transform-origin: 50% 100%;
	}

	.reacts[data-mount='hang'] {
		transform-origin: 50% 0%;
	}

	.reacts[data-reaction] {
		animation-duration: var(--dd-duration-hideout-react);
		animation-timing-function: var(--dd-easing-standard);
	}

	.reacts[data-reaction='swing'] {
		animation-name: dd-hideout-swing;
	}

	.reacts[data-reaction='hop'] {
		animation-name: dd-hideout-hop;
	}

	.reacts[data-reaction='shake'] {
		animation-name: dd-hideout-shake;
	}

	.reacts[data-reaction='rise'] {
		animation-name: dd-hideout-rise;
	}

	@keyframes dd-hideout-swing {
		0%,
		100% {
			rotate: 0deg;
		}

		25% {
			rotate: 9deg;
		}

		60% {
			rotate: -6deg;
		}

		85% {
			rotate: 2deg;
		}
	}

	@keyframes dd-hideout-hop {
		0%,
		55%,
		100% {
			translate: 0 0;
			scale: 1 1;
		}

		12% {
			scale: 1.05 0.92;
		}

		34% {
			translate: 0 calc(var(--dd-space-sm) * -1);
			scale: 0.98 1.04;
		}

		65% {
			scale: 1.03 0.96;
		}
	}

	@keyframes dd-hideout-shake {
		0%,
		100% {
			rotate: 0deg;
		}

		20%,
		60% {
			rotate: -5deg;
		}

		40%,
		80% {
			rotate: 5deg;
		}
	}

	@keyframes dd-hideout-rise {
		0%,
		100% {
			translate: 0 0;
		}

		50% {
			translate: 0 calc(var(--dd-space-md) * -1);
		}
	}

	/* Where the object held may go: a dashed outline; under the hand, a full and thicker one. */
	.mark {
		fill: var(--dd-color-hideout-light);
		fill-opacity: var(--dd-opacity-hideout-plank);
		stroke: var(--dd-color-hideout-mark);
		stroke-width: var(--dd-border-width-focus);
		stroke-dasharray: 6 4;
		vector-effect: non-scaling-stroke;
		pointer-events: none;
	}

	.mark[data-aimed] {
		fill-opacity: var(--dd-opacity-hideout-aimed);
		stroke-width: var(--dd-border-width-target);
		stroke-dasharray: none;
	}

	/* An object taken rises a little; dragged away, it leaves only a trace until it lands. */
	.placed {
		transition-property: translate, opacity;
		transition-duration: var(--dd-duration-hideout-lift);
		transition-timing-function: var(--dd-easing-standard);
	}

	.placed[data-held] {
		translate: 0 calc(var(--dd-space-xs) * -1);
	}

	.placed[data-dragging] {
		opacity: var(--dd-opacity-hideout-left);
	}

	@keyframes dd-hideout-land {
		0% {
			translate: 0 calc(var(--dd-space-sm) * -1);
		}

		100% {
			translate: 0 0;
		}
	}

	.placed[data-landed] {
		animation-name: dd-hideout-land;
		animation-duration: var(--dd-duration-hideout-land);
		animation-timing-function: var(--dd-easing-land);
	}

	/* A small, slow life: the leaves outside sway, the lamp and the little lights breathe. */
	@keyframes dd-hideout-sway {
		0%,
		100% {
			rotate: 0deg;
		}

		50% {
			rotate: 2.5deg;
		}
	}

	@keyframes dd-hideout-breathe {
		0%,
		100% {
			scale: 1;
		}

		50% {
			scale: 1.08;
		}
	}

	.hideout :global(.sway) {
		transform-box: view-box;
		transform-origin: 236px 52px;
		animation-name: dd-hideout-sway;
		animation-duration: var(--dd-duration-hideout-sway);
		animation-timing-function: var(--dd-easing-standard);
		animation-iteration-count: infinite;
	}

	.hideout :global([data-lamp]),
	.fairy-glow {
		transform-box: fill-box;
		transform-origin: center;
		animation-name: dd-hideout-breathe;
		animation-duration: var(--dd-duration-hideout-glow);
		animation-timing-function: var(--dd-easing-standard);
		animation-iteration-count: infinite;
	}

	.fairy-glow[data-twinkle='1'] {
		animation-delay: calc(var(--dd-duration-hideout-glow) / -3);
	}

	.fairy-glow[data-twinkle='2'] {
		animation-delay: calc(var(--dd-duration-hideout-glow) / -1.5);
	}

	.hideout[data-still] :global(*) {
		animation: none;
	}
</style>
