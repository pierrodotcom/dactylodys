<script lang="ts">
	import { m } from '$lib/paraglide/messages.js';
	import Companion from '$lib/ui/components/Companion.svelte';
	import type { GameProps } from '../types';
	import Bubble from '../shared/Bubble.svelte';
	import GameShell from '../shared/GameShell.svelte';
	import { isRewarded, pickCyclic, type GameView } from '../shared/game-view';
	import { stageFor } from '../shared/stage';
	import { decorFor } from '../shared/decor';
	import { lessonRankOf } from '../shared/lesson-flavor';
	import EggRow from './EggRow.svelte';
	import HatchDecor from './HatchDecor.svelte';
	import HatchEgg from './HatchEgg.svelte';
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
	{progress}
	{scene}
	{aside}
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
	<div class="egg-zone" data-decor={decor}>
		<div class="bubble-row">
			{#if isRewarded(view)}
				<Bubble still={view.reducedMotion}>{cryFor(view)}</Bubble>
			{/if}
		</div>
		<div class="egg">
			{#if decor !== 'bare'}
				<div class="layer"><HatchDecor {decor} /></div>
			{/if}
			<div class="hatch">
				<HatchEgg
					stage={crackStage(view)}
					hatched={isRewarded(view)}
					variant={view.rewardIndex}
					still={view.reducedMotion}
					scene={view.scene}
					big
				/>
			</div>
			{#if decor === 'nest'}
				<div class="layer"><HatchDecor {decor} layer="front" /></div>
			{/if}
		</div>
	</div>
{/snippet}

{#snippet aside(view: GameView)}
	<Companion mood={view.mood} />
{/snippet}

<style>
	.egg-zone {
		display: grid;
		justify-items: center;
		gap: var(--dd-space-sm);
	}

	/*
	 * The decor is drawn in the frame of the egg, behind it; the rim of the nest, in front of it.
	 * The egg follows the height of the screen: on a short laptop, the game holds on one screen.
	 */
	.egg {
		position: relative;
		inline-size: var(--dd-size-egg-fit);
	}

	.layer {
		position: absolute;
		inset: 0;
	}

	.hatch {
		position: relative;
	}

	/* In front of the egg: the baby that hatches out of a tall egg reaches up over the bubble. */
	.bubble-row {
		position: relative;
		z-index: var(--dd-z-index-bubble);
		display: grid;
		align-items: end;
		min-block-size: calc(var(--dd-font-size-xl) * 2);
	}
</style>
