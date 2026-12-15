<script lang="ts">
	import { m } from '$lib/paraglide/messages.js';
	import type { GameProps } from '../types';
	import Bubble from '../shared/Bubble.svelte';
	import GameShell from '../shared/GameShell.svelte';
	import { decorFor } from '../shared/decor';
	import { lessonRankOf } from '../shared/lesson-flavor';
	import { isRewarded, pickCyclic, type GameView } from '../shared/game-view';
	import Progress from './Progress.svelte';
	import Scene from './Scene.svelte';
	import { QUIPS } from './texts';

	const props: GameProps = $props();

	const decor = $derived(decorFor('train', props.playCount, lessonRankOf(props.exercise.lessonId)));

	function quipFor(view: GameView): string {
		return pickCyclic(QUIPS, view.rewardIndex)?.(props.settings.ageBand) ?? '';
	}

	function announce(view: GameView): string {
		if (view.phase === 'finale') return m.game_train_announce_finale();
		if (!isRewarded(view)) return '';
		return view.groupIndex === view.total - 1
			? m.game_train_announce_last()
			: m.game_train_announce_group({ quip: quipFor(view) });
	}
</script>

<GameShell
	{...props}
	title={m.game_train_title()}
	pauseText={m.game_train_pause_text()}
	arrangement="wide"
	{progress}
	{scene}
	{finale}
	{announce}
/>

{#snippet progress(view: GameView)}
	<Progress
		total={view.total}
		done={view.completed}
		current={isRewarded(view) ? -1 : view.groupIndex}
	/>
{/snippet}

{#snippet scene(view: GameView)}
	<div class="wrap">
		<div class="bubble-row">
			{#if view.phase === 'celebrating'}
				<Bubble still={view.reducedMotion} compact>{quipFor(view)}</Bubble>
			{/if}
		</div>
		<Scene {view} {decor} />
	</div>
{/snippet}

{#snippet finale()}
	<h2>{m.game_train_finale_title()}</h2>
	<p>{m.game_train_finale_intro()}</p>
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
</style>
