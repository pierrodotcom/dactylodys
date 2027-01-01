<!--
	« Le grand voyage »: the stop proposed, large, and the road with every place on it, always in the same
	order, small enough to be seen at once. One is proposed, never imposed; nothing says how long ago
	the child came, nor how many stops are left.
-->
<script lang="ts">
	import type { VoicePlayer } from '$lib/audio/voice-types';
	import { PART_KINDS, isVisitOver, visitOf } from '$lib/engine/journey/state';
	import { proposedStop } from '$lib/engine/journey/plan';
	import type { JourneyState, StopDefinition } from '$lib/engine/journey/types';
	import { notebookPages } from '$lib/engine/journey/notebook';
	import type { RewardCatalogue } from '$lib/engine/rewards';
	import { m } from '$lib/paraglide/messages.js';
	import RewardPicture from '$lib/ui/companion/RewardPicture.svelte';
	import Button from '$lib/ui/components/Button.svelte';
	import ListenButton from '$lib/ui/components/ListenButton.svelte';
	import ScreenFrame, { SCREEN_TITLE_ID } from '$lib/ui/components/ScreenFrame.svelte';
	import { focusOnMountInPlace } from '$lib/ui/focus';
	import JourneyArt from '$lib/ui/journey/JourneyArt.svelte';
	import type { StopFace } from './flow';
	import { JOURNEY } from './journey-data';

	interface Props {
		journey: JourneyState;
		catalogue: RewardCatalogue | undefined;
		owned: ReadonlySet<string>;
		voice: VoicePlayer;
		onopen: (stop: StopFace) => void;
		onnotebook: () => void;
		onback: () => void;
	}

	let { journey, catalogue, owned, voice, onopen, onnotebook, onback }: Props = $props();

	const proposed = $derived(proposedStop(JOURNEY, journey));
	const souvenir = $derived(catalogue?.rewards.find(({ id }) => id === proposed.souvenirId));
	const hasPages = $derived(notebookPages(JOURNEY, journey.copies).length > 0);
	const isVisited = (stop: StopDefinition) => (visitOf(journey, stop.id)?.timesFinished ?? 0) > 0;
	const open = ({ id, title, themeId }: StopDefinition) => onopen({ id, title, themeId });

	function stateOf(stop: StopDefinition): string {
		const visit = visitOf(journey, stop.id);
		if (visit !== undefined && !isVisitOver(visit) && visit.done.length > 0) {
			return m.play_journey_state_begun({ done: visit.done.length, total: PART_KINDS.length });
		}
		return isVisited(stop) ? m.play_journey_state_visited() : m.play_journey_state_new();
	}
</script>

<ScreenFrame
	title={m.play_journey_title()}
	focusHeading={false}
	roomy
	compact
	back={{ label: m.play_journey_back(), onclick: onback }}
>
	{#snippet aside()}
		{#if hasPages}
			<Button variant="secondary" onclick={onnotebook}>{m.play_journey_notebook()}</Button>
		{/if}
	{/snippet}
	<div class="intro">
		<p>{m.play_journey_intro()}</p>
		<ListenButton text={m.play_journey_intro()} player={voice} />
	</div>
	<div class="travel">
		<div class="next">
			<button
				type="button"
				class="proposed"
				data-proposed={proposed.id}
				aria-describedby={SCREEN_TITLE_ID}
				{@attach focusOnMountInPlace}
				onclick={() => open(proposed)}
			>
				<span class="art" aria-hidden="true">
					<JourneyArt artId={proposed.artId} done={isVisited(proposed)} />
				</span>
				<span class="ask">{m.play_journey_proposed()}</span>
				<span class="title">{proposed.title}</span>
				<span class="state">{stateOf(proposed)}</span>
			</button>
			{#if souvenir}
				{@const won = owned.has(souvenir.id)}
				<div class="souvenir">
					<div class="picture">
						<RewardPicture
							artId={souvenir.artId}
							kind={souvenir.kind}
							owned={won}
							label={souvenir.title}
						/>
					</div>
					<p>
						{won
							? m.play_journey_souvenir_won({ title: souvenir.title })
							: m.play_journey_souvenir({ title: souvenir.title })}
					</p>
				</div>
			{/if}
		</div>
		<ul class="stops" aria-label={m.play_journey_stops_label()}>
			{#each JOURNEY.stops as stop (stop.id)}
				{@const visited = isVisited(stop)}
				<li data-here={stop.id === proposed.id || undefined}>
					<button
						type="button"
						class="stop"
						data-stop={stop.id}
						data-visited={visited || undefined}
						onclick={() => open(stop)}
					>
						<span class="art" aria-hidden="true">
							<JourneyArt artId={stop.artId} done={visited} />
							{#if visited}
								<svg class="flag" viewBox="0 0 24 24" focusable="false">
									<circle cx="12" cy="12" r="11" />
									<path d="M6.5 12.5l4 4 7-8" />
								</svg>
							{/if}
						</span>
						<span class="place">{stop.place}</span>
						<span class="dd-visually-hidden">{stateOf(stop)}</span>
					</button>
				</li>
			{/each}
		</ul>
	</div>
</ScreenFrame>

<style>
	.intro,
	.souvenir {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--dd-space-sm) var(--dd-space-md);
	}

	/* Side by side when both fit; on a narrow page, the road goes under the stop proposed. */
	.travel {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		justify-content: center;
		gap: var(--dd-space-lg) var(--dd-space-xl);
		inline-size: 100%;
		text-align: center;
	}

	.next {
		display: grid;
		flex: 1;
		gap: var(--dd-space-sm);
		min-inline-size: var(--dd-size-journey-next-min);
		max-inline-size: var(--dd-size-journey-next-max);
	}

	button {
		color: var(--dd-color-text-primary);
		font: inherit;
		cursor: pointer;
	}

	button:focus-visible {
		outline-style: solid;
		outline-width: var(--dd-border-width-target);
		outline-color: var(--dd-color-focus-ring);
		outline-offset: var(--dd-border-width-thick);
	}

	.proposed {
		display: grid;
		padding: var(--dd-space-sm);
		padding-block-end: var(--dd-space-md);
		border-width: var(--dd-border-width-target);
		border-style: solid;
		border-color: var(--dd-color-accent-base);
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-surface-raised);
	}

	.art {
		position: relative;
		display: block;
	}

	.ask {
		padding-block-start: var(--dd-space-sm);
		color: var(--dd-color-accent-base);
		font-weight: var(--dd-font-weight-bold);
	}

	.title {
		font-size: var(--dd-font-size-lg);
		font-weight: var(--dd-font-weight-bold);
		line-height: var(--dd-line-height-tight);
	}

	.souvenir {
		flex-wrap: nowrap;
		justify-content: center;
	}

	.picture {
		flex: none;
		inline-size: var(--dd-size-game-picture-small-many);
	}

	.stops {
		display: grid;
		flex: 2;
		grid-template-columns: repeat(auto-fit, minmax(var(--dd-size-journey-place-min), 1fr));
		gap: var(--dd-space-sm) 0;
		min-inline-size: var(--dd-size-journey-road-min);
		max-inline-size: var(--dd-size-journey-road-max);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		position: relative;
		display: grid;
	}

	/* The road: from one place to the next, and on past the end of each row. */
	li::before {
		content: '';
		position: absolute;
		inset-block-start: var(--dd-size-journey-road-at);
		inset-inline: 0;
		border-block-start-width: var(--dd-border-width-target);
		border-block-start-style: dashed;
		border-block-start-color: var(--dd-color-border-strong);
	}

	.stop {
		position: relative;
		display: grid;
		align-content: start;
		gap: var(--dd-space-xs);
		margin-inline: var(--dd-space-sm);
		padding: 0;
		border: none;
		border-radius: var(--dd-radius-md);
		background: none;
		font-weight: var(--dd-font-weight-bold);
		line-height: var(--dd-line-height-tight);
	}

	.stop .art {
		border-radius: var(--dd-radius-md);
	}

	.stop:hover .art,
	li[data-here] .art {
		outline-style: solid;
		outline-width: var(--dd-border-width-target);
		outline-color: var(--dd-color-accent-base);
	}

	.place {
		justify-self: center;
		padding-inline: var(--dd-space-xs);
	}

	.flag {
		position: absolute;
		inset-block-end: calc(-1 * var(--dd-space-xs));
		inset-inline-end: calc(-1 * var(--dd-space-xs));
		inline-size: var(--dd-space-xl);
		block-size: var(--dd-space-xl);
	}

	.flag circle {
		fill: var(--dd-color-success-surface);
		stroke: var(--dd-color-success-text);
		stroke-width: 2;
	}

	.flag path {
		fill: none;
		stroke: var(--dd-color-success-text);
		stroke-width: 3;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
