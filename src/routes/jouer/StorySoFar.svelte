<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import type { VoicePlayer } from '$lib/audio/voice-types';
	import type { StoryMoment } from '$lib/engine/story';
	import { m } from '$lib/paraglide/messages.js';
	import ListenButton from '$lib/ui/components/ListenButton.svelte';
	import ScreenFrame from '$lib/ui/components/ScreenFrame.svelte';
	import { isInView } from '$lib/ui/focus';
	import StoryPicture from '$lib/ui/story/StoryPicture.svelte';
	import type { TourPrize } from './companion';
	import { foldedOnArrival, tourOfWorld, worldStars, type WorldMapLayout } from './map';
	import WorldFold from './WorldFold.svelte';

	interface Props {
		/** Every moment already won, in the order of the progression (`storySoFar`). */
		moments: readonly StoryMoment[];
		/** The map of the child: the order and titles of the worlds, which one is finished or to play. */
		layout: WorldMapLayout;
		/** The stamp each grand tour gives, by lesson (`tourPrizes`): shown on a folded page. */
		tourPrizes?: ReadonlyMap<string, TourPrize>;
		voice: VoicePlayer;
		onback: () => void;
	}

	let { moments, layout, tourPrizes = new Map(), voice, onback }: Props = $props();

	/** One page of the notebook per world, in the order of the map. */
	const pages = $derived(
		layout.worlds.flatMap((world) => {
			const told = moments.filter((moment) => moment.worldId === world.id);
			return told.length === 0 ? [] : [{ world, moments: told }];
		})
	);

	/** The pages of the finished worlds, folded in one line on arrival, as on the map (audit E-19). */
	const foldable = $derived(foldedOnArrival(layout));
	/** The finished pages the child opened during this visit: nothing is kept in the profile. */
	let unfolded = $state<readonly string[]>([]);

	function isFolded(worldId: string): boolean {
		return foldable.has(worldId) && !unfolded.includes(worldId);
	}

	function toggle(worldId: string) {
		unfolded = isFolded(worldId) ? [...unfolded, worldId] : unfolded.filter((id) => id !== worldId);
	}

	function stampOf(world: WorldMapLayout['worlds'][number]): TourPrize | undefined {
		const tourId = tourOfWorld(world);
		return tourId === null ? undefined : tourPrizes.get(tourId);
	}

	/**
	 * On arrival, the page of the world to play is in view without scrolling: brought to the top of
	 * the screen when its first moment is not on it, at once (never a scroll that moves).
	 */
	const showOnArrival: Attachment<HTMLElement> = (page) => {
		const first = page.querySelector('li');
		if (first && !isInView(first)) page.scrollIntoView({ block: 'start', behavior: 'instant' });
	};
</script>

<ScreenFrame
	title={m.play_story_so_far_title()}
	wide
	back={{ label: m.play_story_so_far_back(), onclick: onback }}
>
	{#if pages.length === 0}
		<p class="empty">{m.play_story_so_far_empty()}</p>
	{/if}
	{#each pages as page (page.world.id)}
		{@const world = page.world}
		{@const folded = isFolded(world.id)}
		<section
			class="page"
			data-folded={folded || undefined}
			aria-labelledby="story-page-{world.id}"
			{@attach world.current ? showOnArrival : undefined}
		>
			{#if foldable.has(world.id)}
				<WorldFold
					worldId={world.id}
					title={world.title}
					titleId="story-page-{world.id}"
					stars={worldStars(world)}
					stamp={stampOf(world)}
					open={!folded}
					controls="story-moments-{world.id}"
					ontoggle={() => toggle(world.id)}
				/>
			{:else}
				<h2 id="story-page-{world.id}">{world.title}</h2>
			{/if}
			{#if !folded}
				<ol class="moments" id="story-moments-{world.id}">
					{#each page.moments as moment (moment.art)}
						<li data-story-moment={moment.kind} data-art={moment.art}>
							<StoryPicture art={moment.art} size="small" />
							<div class="say">
								<ListenButton text={moment.text} player={voice} />
								<p class="text">{moment.text}</p>
							</div>
						</li>
					{/each}
				</ol>
			{/if}
		</section>
	{/each}
</ScreenFrame>

<style>
	.empty {
		font-size: var(--dd-font-size-xl);
	}

	.page {
		display: grid;
		gap: var(--dd-space-md);
		inline-size: 100%;
		padding: var(--dd-space-lg);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-subtle);
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-surface-raised);
		/* Brought to the top on arrival, with a little room above its frame. */
		scroll-margin-block-start: var(--dd-space-md);
	}

	/* A finished world folded in one line: its button takes the whole page. */
	.page[data-folded] {
		padding: var(--dd-space-xs);
	}

	h2 {
		font-size: var(--dd-font-size-2xl);
	}

	.moments {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(var(--dd-size-story-picture-small), 1fr));
		gap: var(--dd-space-lg);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: grid;
		gap: var(--dd-space-sm);
		align-content: start;
		justify-items: center;
	}

	/* Under the picture and as wide as it: the button first, then the sentence. */
	.say {
		display: grid;
		gap: var(--dd-space-sm);
		justify-items: start;
		inline-size: 100%;
		max-inline-size: var(--dd-size-story-picture-small);
		text-align: start;
	}

	.text {
		font-size: var(--dd-font-size-lg);
		line-height: var(--dd-line-height-relaxed);
	}
</style>
