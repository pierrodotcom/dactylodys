<script lang="ts">
	import { m } from '$lib/paraglide/messages.js';
	import type { GameProps } from '../types';
	import Bubble from '../shared/Bubble.svelte';
	import GameShell from '../shared/GameShell.svelte';
	import { isOver, isRewarded, pickCyclic, type GameView } from '../shared/game-view';
	import { stageFor } from '../shared/stage';
	import { decorFor } from '../shared/decor';
	import { lessonRankOf } from '../shared/lesson-flavor';
	import { HATCHING_ENCORE } from './encore';
	import EggRow from './EggRow.svelte';
	import Scene from './Scene.svelte';
	import { CRACK_COUNT } from './shapes';
	import { CRIES } from './texts';

	const props: GameProps = $props();

	const decor = $derived(
		decorFor('hatching', props.playCount, lessonRankOf(props.exercise.lessonId))
	);

	function cryFor(view: GameView): string {
		return pickCyclic(CRIES, view.rewardIndex)?.(props.settings.ageBand) ?? '';
	}

	function crackStage(view: GameView): number {
		return isRewarded(view) ? 0 : stageFor(view.position, view.group.length, CRACK_COUNT);
	}

	function announce(view: GameView): string {
		if (isOver(view)) return m.game_hatching_announce_finale();
		if (!isRewarded(view)) return '';
		return view.groupIndex === view.total - 1
			? m.game_hatching_announce_last()
			: m.game_hatching_announce_hatched({ cry: cryFor(view) });
	}
</script>

<GameShell
	{...props}
	title={m.game_hatching_title()}
	pauseText={m.game_hatching_pause_text()}
	arrangement="wide"
	{progress}
	{scene}
	{finale}
	{announce}
/>

{#snippet progress(view: GameView)}
	<EggRow
		offset={view.playOffset}
		total={view.total}
		hatched={view.completed}
		current={isRewarded(view) ? -1 : view.groupIndex}
		stage={crackStage(view)}
	/>
{/snippet}

{#snippet scene(view: GameView)}
	<div class="wrap">
		<div
			class="bubble-row"
			data-aside={view.scene.kind === 'scene' && view.scene.id in HATCHING_ENCORE
				? true
				: undefined}
		>
			{#if view.phase === 'celebrating'}
				<Bubble still={view.reducedMotion} compact>{cryFor(view)}</Bubble>
			{/if}
		</div>
		<Scene {view} {decor} />
	</div>
{/snippet}

{#snippet finale()}
	<h2>{m.game_hatching_finale_title()}</h2>
	<p>{m.game_hatching_finale_intro()}</p>
{/snippet}

<style>
	.wrap {
		position: relative;
		inline-size: 100%;
		max-inline-size: var(--dd-size-scene-fit);
	}

	.bubble-row {
		position: absolute;
		inset-block-start: var(--dd-space-sm);
		inset-inline-start: var(--dd-space-sm);
		z-index: var(--dd-z-index-bubble);
	}

	/* The visitors of the second set come from the left: the bubble goes to the other side. */
	.bubble-row[data-aside] {
		inset-inline: auto var(--dd-space-sm);
	}
</style>
