<script lang="ts">
	import { m } from '$lib/paraglide/messages.js';
	import { getLocale } from '$lib/paraglide/runtime.js';
	import TrophyArt from '$lib/ui/companion/TrophyArt.svelte';
	import { STAR_PATH } from '$lib/ui/components/Stars.svelte';
	import StoryPicture from '$lib/ui/story/StoryPicture.svelte';
	import type { TourPrize } from './companion';

	interface Props {
		/** The world: its line is found by it (`data-world-fold`). */
		worldId: string;
		title: string;
		/** Given to the title alone: the region of the world is named by it, not by the whole line. */
		titleId: string;
		/** Stars won in the world (`worldStars`). */
		stars: number;
		/** The stamp of the grand tour of the world, as the map shows it; none without a tour. */
		stamp?: TourPrize | undefined;
		/** The picture that opens the world in the story, small at the start of the line; none without. */
		art?: string | undefined;
		open: boolean;
		/** What the line shows and hides, named while it is shown. */
		controls: string;
		ontoggle: () => void;
		/**
		 * A world still to come (audit V-04): the title of the world before it. Folded, it is a
		 * postcard, its picture large and when it opens, without stars nor stamp.
		 */
		after?: string | undefined;
	}

	let { worldId, title, titleId, stars, stamp, art, open, controls, ontoggle, after }: Props =
		$props();

	const postcard = $derived(after !== undefined && !open);

	const starsText = $derived(
		new Intl.PluralRules(getLocale()).select(stars) === 'one'
			? m.play_world_stars_one({ count: stars })
			: m.play_world_stars_other({ count: stars })
	);
</script>

<!--
	A finished world in one line (audit E-19): a disclosure button in the heading, its title, its
	stars and its stamp as the map shows them, and what a press does. Folded, the lessons are not drawn.
	A world still to come is a postcard while it is folded.
-->
<h2 class="fold-heading">
	<button
		type="button"
		class="fold"
		data-postcard={postcard || undefined}
		aria-expanded={open}
		aria-controls={open ? controls : undefined}
		data-world-fold={worldId}
		onclick={ontoggle}
	>
		{#if art}
			<span class="picture" aria-hidden="true" data-world-picture={art}>
				<StoryPicture {art} size="small" phase="after" />
			</span>
		{/if}
		<span class="title" id={titleId}>{title}</span>
		{#if after !== undefined}
			{#if after !== ''}
				<span class="after" data-world-after>{m.play_world_after({ title: after })}</span>
			{/if}
		{:else}
			<span class="summary">
				<span class="stars" data-world-stars>
					<svg class="star" viewBox="0 0 24 24" focusable="false" aria-hidden="true">
						<path d={STAR_PATH} />
					</svg>
					<span>{starsText}</span>
				</span>
				{#if stamp}
					<span class="prize" data-tour-prize={stamp.owned ? 'won' : 'to-win'}>
						<svg
							class="stamp"
							viewBox="0 0 120 120"
							aria-hidden="true"
							focusable="false"
							data-silhouette={stamp.owned ? undefined : ''}
						>
							<TrophyArt artId={stamp.reward.artId} />
						</svg>
						<span>{stamp.owned ? m.play_tour_prize_won() : m.play_tour_prize()}</span>
					</span>
				{/if}
			</span>
		{/if}
		<span class="action">
			<svg class="chevron" viewBox="0 0 24 24" focusable="false" aria-hidden="true">
				<path d={open ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
			</svg>
			<span>
				{open
					? m.play_world_close()
					: after === undefined
						? m.play_world_open()
						: m.play_world_look()}
			</span>
		</span>
	</button>
</h2>

<style>
	/* A notch below the title of the world to play: a finished world steps back. */
	.fold-heading {
		inline-size: 100%;
		font-size: var(--dd-font-size-xl);
	}

	/* The whole line is the button: a large target, opened by a click, Enter or Space. */
	.fold {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--dd-space-sm) var(--dd-space-lg);
		inline-size: 100%;
		min-block-size: var(--dd-size-touch-target-min);
		padding: var(--dd-space-sm) var(--dd-space-md);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: transparent;
		border-radius: var(--dd-radius-md);
		background-color: transparent;
		color: var(--dd-color-text-primary);
		font-family: inherit;
		font-size: inherit;
		font-weight: inherit;
		line-height: inherit;
		text-align: start;
		cursor: pointer;
		transition-property: background-color;
		transition-duration: var(--dd-duration-fast);
		transition-timing-function: var(--dd-easing-standard);
	}

	.fold:hover {
		background-color: var(--dd-color-surface-sunken);
	}

	.picture {
		flex: none;
		inline-size: var(--dd-size-map-fold-picture);
		border-radius: var(--dd-radius-sm);
		box-shadow: var(--dd-shadow-sm);
	}

	.title {
		font-weight: var(--dd-font-weight-bold);
	}

	.summary {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--dd-space-xs) var(--dd-space-md);
		font-size: var(--dd-font-size-sm);
		font-weight: var(--dd-font-weight-regular);
	}

	.stars,
	.prize {
		display: inline-flex;
		align-items: center;
		gap: var(--dd-space-xs);
	}

	.star,
	.stamp {
		flex: none;
		inline-size: var(--dd-size-star);
		block-size: var(--dd-size-star);
	}

	.star {
		overflow: visible;
	}

	.star path {
		fill: var(--dd-color-star-fill);
		stroke: var(--dd-color-text-primary);
		stroke-width: var(--dd-border-width-thick);
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}

	.after {
		color: var(--dd-color-text-secondary);
		font-size: var(--dd-font-size-base);
		font-weight: var(--dd-font-weight-regular);
	}

	/* A postcard: the picture over the whole width, what is written under it, in the middle. */
	.fold[data-postcard] {
		flex-direction: column;
		flex-wrap: nowrap;
		gap: var(--dd-space-xs);
		block-size: 100%;
		text-align: center;
	}

	.fold[data-postcard] .picture {
		inline-size: var(--dd-size-map-postcard-picture);
		margin-block-end: var(--dd-space-xs);
	}

	.fold[data-postcard] .picture :global(.story-picture) {
		inline-size: 100%;
		max-inline-size: none;
	}

	.fold[data-postcard] .title {
		font-size: var(--dd-font-size-lg);
		line-height: var(--dd-line-height-tight);
	}

	.fold[data-postcard] .action {
		margin-block-start: auto;
		margin-inline: auto;
	}

	/* What a press does, at the end of the line. */
	.action {
		display: inline-flex;
		align-items: center;
		gap: var(--dd-space-xs);
		margin-inline-start: auto;
		color: var(--dd-color-accent-base);
		font-size: var(--dd-font-size-base);
		font-weight: var(--dd-font-weight-bold);
	}

	.chevron {
		flex: none;
		inline-size: var(--dd-size-icon);
		block-size: var(--dd-size-icon);
	}

	.chevron path {
		fill: transparent;
		stroke: currentColor;
		stroke-width: var(--dd-border-width-thick);
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
</style>
