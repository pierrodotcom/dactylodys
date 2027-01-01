<!--
	« Le grand voyage »: every stop, in any order. One is proposed, never imposed; nothing says how
	long ago the child came, nor how many stops are left.
-->
<script lang="ts">
	import type { VoicePlayer } from '$lib/audio/voice-types';
	import { PART_KINDS, isVisitOver, visitOf } from '$lib/engine/journey/state';
	import { proposedStop } from '$lib/engine/journey/plan';
	import type { JourneyState, StopDefinition } from '$lib/engine/journey/types';
	import type { RewardCatalogue } from '$lib/engine/rewards';
	import { m } from '$lib/paraglide/messages.js';
	import RewardPicture from '$lib/ui/companion/RewardPicture.svelte';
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
		onback: () => void;
	}

	let { journey, catalogue, owned, voice, onopen, onback }: Props = $props();

	const proposed = $derived(proposedStop(JOURNEY, journey));

	function stateOf(stop: StopDefinition): string {
		const visit = visitOf(journey, stop.id);
		if (visit !== undefined && !isVisitOver(visit) && visit.done.length > 0) {
			return m.play_journey_state_begun({ done: visit.done.length, total: PART_KINDS.length });
		}
		return (visit?.timesFinished ?? 0) > 0
			? m.play_journey_state_visited()
			: m.play_journey_state_new();
	}
</script>

<ScreenFrame
	title={m.play_journey_title()}
	focusHeading={false}
	roomy
	compact
	back={{ label: m.play_journey_back(), onclick: onback }}
>
	<div class="intro">
		<p>{m.play_journey_intro()}</p>
		<ListenButton text={m.play_journey_intro()} player={voice} />
	</div>
	<ul class="stops" aria-label={m.play_journey_stops_label()}>
		{#each JOURNEY.stops as stop (stop.id)}
			{@const isProposed = stop.id === proposed.id}
			{@const souvenir = catalogue?.rewards.find(({ id }) => id === stop.souvenirId)}
			<li>
				<button
					type="button"
					class="stop"
					data-stop={stop.id}
					data-proposed={isProposed || undefined}
					aria-describedby={isProposed ? SCREEN_TITLE_ID : undefined}
					{@attach isProposed ? focusOnMountInPlace : undefined}
					onclick={() => onopen({ id: stop.id, title: stop.title, themeId: stop.themeId })}
				>
					<span class="art" aria-hidden="true">
						<JourneyArt
							artId={stop.artId}
							done={(visitOf(journey, stop.id)?.timesFinished ?? 0) > 0}
						/>
					</span>
					<span class="name">{stop.title}</span>
					<span class="state">
						{#if isProposed}<strong>{m.play_journey_proposed()}</strong>{/if}
						<span>{stateOf(stop)}</span>
					</span>
				</button>
				{#if souvenir}
					<div class="souvenir">
						<RewardPicture
							artId={souvenir.artId}
							kind={souvenir.kind}
							owned={owned.has(souvenir.id)}
							label={owned.has(souvenir.id)
								? m.play_journey_souvenir_won({ title: souvenir.title })
								: m.play_journey_souvenir({ title: souvenir.title })}
						/>
					</div>
				{/if}
			</li>
		{/each}
	</ul>
</ScreenFrame>

<style>
	.intro {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--dd-space-md);
		font-size: var(--dd-font-size-lg);
	}

	.stops {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(var(--dd-size-map-postcard-min), 1fr));
		gap: var(--dd-space-lg) var(--dd-space-md);
		inline-size: 100%;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		position: relative;
		display: grid;
	}

	.stop {
		display: grid;
		grid-template-rows: auto auto 1fr;
		gap: var(--dd-space-sm);
		padding: var(--dd-space-sm);
		padding-block-end: var(--dd-space-md);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-surface-raised);
		color: var(--dd-color-text-primary);
		font: inherit;
		text-align: start;
		cursor: pointer;
		transition-property: border-color;
		transition-duration: var(--dd-duration-fast);
		transition-timing-function: var(--dd-easing-standard);
	}

	.stop:hover,
	.stop:focus-visible,
	.stop[data-proposed] {
		border-color: var(--dd-color-accent-base);
	}

	.stop[data-proposed] {
		border-width: var(--dd-border-width-target);
	}

	.stop:focus-visible {
		outline-style: solid;
		outline-width: var(--dd-border-width-target);
		outline-color: var(--dd-color-focus-ring);
		outline-offset: var(--dd-border-width-thick);
	}

	.name {
		font-size: var(--dd-font-size-xl);
		font-weight: var(--dd-font-weight-bold);
		line-height: var(--dd-line-height-tight);
	}

	/* Room at the right for the keepsake, which sits over the corner of the card. */
	.state {
		display: grid;
		align-content: start;
		min-block-size: var(--dd-size-game-picture-small);
		padding-inline-end: var(--dd-size-game-picture-many);
	}

	.souvenir {
		position: absolute;
		inset-block-end: var(--dd-space-sm);
		inset-inline-end: var(--dd-space-sm);
		inline-size: var(--dd-size-game-picture-small);
		pointer-events: none;
	}
</style>
