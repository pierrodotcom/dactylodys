<!--
	A stop of « Le grand voyage »: its story, the keepsake it gives, and its three parts in the order
	the child likes. Once the three are done, it tells its ending and proposes to stop there.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { VoicePlayer } from '$lib/audio/voice-types';
	import { findStop } from '$lib/engine/journey/definition';
	import { planPart, type JourneyChild } from '$lib/engine/journey/plan';
	import { PART_KINDS, isPartDone, isVisitOver, visitOf } from '$lib/engine/journey/state';
	import type { JourneyState, PartKind, StopDefinition } from '$lib/engine/journey/types';
	import type { ProgressionDefinition } from '$lib/engine/progression/types';
	import type { RewardCatalogue } from '$lib/engine/rewards';
	import GamePicture from '$lib/games/GamePicture.svelte';
	import { m } from '$lib/paraglide/messages.js';
	import RewardPicture from '$lib/ui/companion/RewardPicture.svelte';
	import Button from '$lib/ui/components/Button.svelte';
	import ListenButton from '$lib/ui/components/ListenButton.svelte';
	import ScreenFrame from '$lib/ui/components/ScreenFrame.svelte';
	import JourneyArt from '$lib/ui/journey/JourneyArt.svelte';
	import type { StopFace } from './flow';
	import type { JourneyGame } from './journey';
	import { JOURNEY } from './journey-data';

	interface Props {
		stop: StopFace;
		journey: JourneyState;
		progression: ProgressionDefinition;
		child: JourneyChild;
		/** The setting « Mots qui se cachent »: without it, the words to remember stay in sight. */
		hiddenWords: boolean;
		catalogue: RewardCatalogue | undefined;
		owned: ReadonlySet<string>;
		voice: VoicePlayer;
		saveFailed: boolean;
		loadFailed: boolean;
		/** A game is on its way: the parts ask for nothing more. */
		busy: boolean;
		/** What the last part earned besides the keepsake, if anything. */
		news?: Snippet;
		onplay: (run: JourneyGame) => void;
		onwrite: () => void;
		onreturn: () => void;
		onback: () => void;
	}

	let {
		stop: face,
		journey,
		progression,
		child,
		hiddenWords,
		catalogue,
		owned,
		voice,
		saveFailed,
		loadFailed,
		busy,
		news,
		onplay,
		onwrite,
		onreturn,
		onback
	}: Props = $props();

	const stop = $derived(findStop(JOURNEY, face.id) as StopDefinition);
	const visit = $derived(visitOf(journey, stop.id));
	const over = $derived(isVisitOver(visit));
	const text = $derived(over ? stop.ending : stop.opening);
	const souvenir = $derived(catalogue?.rewards.find(({ id }) => id === stop.souvenirId));
	const won = $derived(souvenir !== undefined && owned.has(souvenir.id));
	const plans = $derived(
		PART_KINDS.map((kind) => ({
			kind,
			plan: planPart(JOURNEY, progression, stop, kind, journey, child)
		}))
	);

	const KIND_NAMES: Readonly<Record<PartKind, () => string>> = {
		copy: m.play_journey_kind_copy,
		recall: m.play_journey_kind_recall,
		write: m.play_journey_kind_write
	};

	function hintOf(kind: PartKind): string {
		if (kind === 'copy') return m.play_journey_hint_copy();
		if (kind === 'recall') {
			return hiddenWords ? m.play_journey_hint_recall() : m.play_journey_hint_recall_shown();
		}
		return stop.parts.write.form === 'answers'
			? m.play_journey_hint_answers()
			: m.play_journey_hint_write();
	}

	function start(kind: PartKind) {
		const plan = plans.find((one) => one.kind === kind)?.plan;
		if (busy || !plan) return;
		if (plan.gameId === null) {
			onwrite();
			return;
		}
		const { lessonId, groups, prompts } = plan.exercise;
		onplay({
			stop: face,
			kind,
			seenId: plan.seenId,
			souvenirId: stop.souvenirId,
			keptCopies: JOURNEY.rules.keptCopies,
			...(plan.lineCount === undefined ? {} : { lineCount: plan.lineCount }),
			gameId: plan.gameId,
			exercise:
				kind === 'recall' && !hiddenWords
					? { lessonId, groups }
					: { lessonId, groups, ...(prompts === undefined ? {} : { prompts }) }
		});
	}

	// The story is said once as it begins and as it ends, as every story is; never again between two
	// parts, where the child comes back to choose.
	$effect(() => {
		const said = text;
		const speaker = voice;
		if (!over && (visit?.done.length ?? 0) > 0) return;
		void speaker.speak(said);
		return () => speaker.stop();
	});
</script>

<ScreenFrame
	title={stop.title}
	roomy
	compact
	back={{ label: m.play_journey_stop_back(), onclick: onback }}
>
	<div class="story" data-stop-over={over || undefined}>
		<div class="art"><JourneyArt artId={stop.artId} done={over} /></div>
		<div class="telling">
			<p class="text">{text}</p>
			<ListenButton {text} player={voice} />
			{#if souvenir}
				<div class="souvenir" data-won={won || undefined}>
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
						{#if won}<br />{m.play_journey_souvenir_place()}{/if}
					</p>
				</div>
			{/if}
		</div>
	</div>
	{#if saveFailed}
		<p class="warning" role="alert">{m.play_result_save_error()}</p>
	{/if}
	{#if loadFailed}
		<p class="warning" role="alert">{m.play_game_load_error()}</p>
	{/if}
	{@render news?.()}
	{#if over}
		<p class="rest">{m.play_journey_finished()}</p>
		<div class="ways">
			<Button onclick={onback}>{m.play_journey_to_stops()}</Button>
			<Button variant="secondary" onclick={onreturn}>{m.play_journey_return()}</Button>
		</div>
	{:else}
		<div class="choose">
			<p>{m.play_journey_choose()}</p>
			<ListenButton text={m.play_journey_choose()} player={voice} />
		</div>
		<ul class="parts" aria-label={m.play_journey_parts_label()}>
			{#each plans as { kind, plan } (kind)}
				{@const done = isPartDone(journey, stop.id, kind)}
				<li>
					<button
						type="button"
						class="part"
						data-part={kind}
						data-done={done || undefined}
						disabled={plan === null}
						aria-disabled={busy || undefined}
						onclick={() => start(kind)}
					>
						<span class="sign" aria-hidden="true">
							{#if plan && plan.gameId !== null}
								<GamePicture gameId={plan.gameId} />
							{:else}
								<svg viewBox="0 0 48 48" focusable="false">
									<path class="sheet" d="M9 5H32L39 12V43H9Z" />
									<path class="lines" d="M15 17H31M15 25H27M15 33H22" />
									<path class="pen" d="M25 35L39 21L43 25L29 39L24 40Z" />
								</svg>
							{/if}
						</span>
						<span class="words">
							<span class="kind">{KIND_NAMES[kind]()}</span>
							<span class="name">{stop.parts[kind].title}</span>
							<span>{hintOf(kind)}</span>
						</span>
						{#if done}
							<span class="done">
								<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
									<path d="M4 13l5 5L20 7" />
								</svg>
								{m.play_journey_part_done()}
							</span>
						{/if}
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</ScreenFrame>

<style>
	.story {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(var(--dd-size-map-postcard-min), 1fr));
		gap: var(--dd-space-md) var(--dd-space-xl);
		align-items: center;
		inline-size: 100%;
		max-inline-size: var(--dd-size-page-wide);
		text-align: start;
	}

	.art {
		justify-self: center;
		inline-size: 100%;
		max-inline-size: var(--dd-size-scene-max);
	}

	.telling {
		display: grid;
		gap: var(--dd-space-sm);
		justify-items: start;
	}

	.text {
		font-size: var(--dd-font-size-lg);
		line-height: var(--dd-line-height-relaxed);
	}

	.souvenir {
		display: flex;
		align-items: center;
		gap: var(--dd-space-md);
	}

	.picture {
		flex: none;
		inline-size: var(--dd-size-game-picture-small);
	}

	.souvenir[data-won] .picture {
		inline-size: var(--dd-size-reward-picture);
	}

	.warning {
		color: var(--dd-color-error-text);
		font-weight: var(--dd-font-weight-bold);
	}

	.rest {
		font-size: var(--dd-font-size-lg);
	}

	.ways,
	.choose {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--dd-space-md);
	}

	.choose {
		font-size: var(--dd-font-size-lg);
		font-weight: var(--dd-font-weight-bold);
	}

	.parts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(var(--dd-size-map-postcard-min), 1fr));
		gap: var(--dd-space-md);
		inline-size: 100%;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: grid;
	}

	.part {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--dd-space-sm) var(--dd-space-md);
		padding: var(--dd-space-md);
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

	.part:hover,
	.part:focus-visible {
		border-color: var(--dd-color-accent-base);
	}

	.part:focus-visible {
		outline-style: solid;
		outline-width: var(--dd-border-width-target);
		outline-color: var(--dd-color-focus-ring);
		outline-offset: var(--dd-border-width-thick);
	}

	.part[aria-disabled='true'] {
		opacity: var(--dd-opacity-disabled);
		cursor: progress;
	}

	.part[data-done] {
		background-color: var(--dd-color-success-surface);
	}

	.sign {
		flex: none;
		inline-size: var(--dd-size-game-picture-small);
		block-size: var(--dd-size-game-picture-small);
	}

	.sign svg {
		display: block;
		inline-size: 100%;
		block-size: 100%;
	}

	.sheet,
	.pen {
		fill: var(--dd-color-surface-base);
		stroke: var(--dd-color-border-strong);
		stroke-width: 2;
		stroke-linejoin: round;
	}

	.pen {
		fill: var(--dd-color-accent-base);
	}

	.lines {
		fill: none;
		stroke: var(--dd-color-accent-base);
		stroke-width: 2;
		stroke-linecap: round;
	}

	.words {
		display: grid;
		flex: 1;
	}

	.kind {
		color: var(--dd-color-accent-base);
		font-weight: var(--dd-font-weight-bold);
	}

	.name {
		font-size: var(--dd-font-size-lg);
		font-weight: var(--dd-font-weight-bold);
		line-height: var(--dd-line-height-tight);
	}

	.done {
		display: inline-flex;
		align-items: center;
		gap: var(--dd-space-xs);
		color: var(--dd-color-success-text);
		font-weight: var(--dd-font-weight-bold);
	}

	.done svg {
		inline-size: var(--dd-size-icon);
		block-size: var(--dd-size-icon);
	}

	.done path {
		fill: none;
		stroke: currentColor;
		stroke-width: 3;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
