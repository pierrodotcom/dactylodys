<script lang="ts">
	import { onMount } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { STORY_DRAWINGS } from './drawings';
	import { STORY_ART_HEIGHT, STORY_ART_WIDTH, storyArtGroup } from './art-ids';
	import {
		isMotionReduced,
		storyPhases,
		type MotionRoot,
		type StoryPhase,
		type StoryPictureSize
	} from './phase';

	interface Props {
		/** `StoryMoment.art`. */
		art: string;
		/** `small`: a page of the notebook among others ("the story so far"). */
		size?: StoryPictureSize;
		/** One state only, still: the trial page shows both side by side. */
		phase?: StoryPhase;
	}

	const CORNER = 6;

	let { art, size = 'large', phase }: Props = $props();

	// The root is read once mounted, as prerendered pages know nothing of it; the setting of the
	// system is followed. In calm motion the style sheet already shows `after` at once (app.css);
	// this only spares drawing `before` under it.
	let root = $state.raw<MotionRoot | null>(null);
	onMount(() => {
		root = document.documentElement;
	});
	const still = $derived(root !== null && isMotionReduced(root, prefersReducedMotion.current));

	const uid = $props.id();
	const clipId = `story-page-${uid}`;
	const group = $derived(storyArtGroup(art));
	const drawing = $derived(group === undefined ? undefined : STORY_DRAWINGS[group]);
	const Drawing = $derived(drawing?.current);
	$effect(() => void drawing?.load());
	const phases = $derived(phase === undefined ? storyPhases(size, still) : [phase]);
</script>

<!-- Decorative: the text of the story is always written next to its picture. -->
<svg
	class="story-picture"
	data-size={size}
	viewBox="0 0 {STORY_ART_WIDTH} {STORY_ART_HEIGHT}"
	focusable="false"
	aria-hidden="true"
>
	<defs>
		<clipPath id={clipId}>
			<rect width={STORY_ART_WIDTH} height={STORY_ART_HEIGHT} rx={CORNER} />
		</clipPath>
	</defs>
	<g clip-path="url(#{clipId})">
		<!-- The blank page until its drawing is there: the change the story tells starts with it. -->
		{#if Drawing}
			<!-- Keyed by the picture too: another picture in the same place fades again. `after` covers
				`before` with its own paper as it fades in, so what stays is never dimmed. -->
			{#each phases as shown (`${art}-${shown}`)}
				<g
					class="state"
					data-story-phase={shown}
					data-story-change={(shown === 'after' && phases.length > 1) || undefined}
				>
					<rect class="paper" width={STORY_ART_WIDTH} height={STORY_ART_HEIGHT} />
					<Drawing {art} phase={shown} />
				</g>
			{/each}
		{:else}
			<rect class="paper" width={STORY_ART_WIDTH} height={STORY_ART_HEIGHT} />
		{/if}
	</g>
	<rect class="edge" width={STORY_ART_WIDTH} height={STORY_ART_HEIGHT} rx={CORNER} />
</svg>

<style>
	.story-picture {
		display: block;
		inline-size: 100%;
		max-inline-size: var(--dd-size-story-picture);
		block-size: auto;
		overflow: visible;
	}

	.story-picture[data-size='small'] {
		max-inline-size: var(--dd-size-story-picture-small);
	}

	/* Not a light effect (no data-effect): the change of picture tells the story. */
	.state[data-story-change] {
		animation-name: story-change;
		animation-duration: var(--dd-duration-story-change);
		animation-delay: var(--dd-duration-story-change-delay);
		animation-timing-function: var(--dd-easing-standard);
		animation-fill-mode: both;
	}

	@keyframes story-change {
		0% {
			opacity: 0;
		}

		100% {
			opacity: 100%;
		}
	}

	.paper {
		fill: var(--dd-color-story-paper);
	}

	.edge {
		fill: none;
		stroke: var(--dd-color-story-line);
		stroke-width: var(--dd-border-width-thick);
		vector-effect: non-scaling-stroke;
	}
</style>
