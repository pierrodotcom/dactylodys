<!--
	The sheet of a game (2026-12-14): each of its surprise scenes and of the common entrances, drawn by
	the game itself on a group done, all stopped at the same moment; then the guests of the worlds.
	To look at every scene without playing, and to take pictures of them.
-->
<script lang="ts">
	import { COMMON_VARIANTS, type SceneChoice } from '$lib/engine/rewards/scenes';
	import DialogueScene from '$lib/games/dialogue/Scene.svelte';
	import { pictureFor } from '$lib/games/drawing/draw';
	import DrawingScene from '$lib/games/drawing/Scene.svelte';
	import HatchEgg from '$lib/games/hatching/HatchEgg.svelte';
	import RecipeScene from '$lib/games/recipe/RecipeScene.svelte';
	import RiverScene from '$lib/games/river/Scene.svelte';
	import RocketScene from '$lib/games/rocket/RocketScene.svelte';
	import { GUEST_THEMES } from '$lib/games/shared/guests';
	import WorldGuest from '$lib/games/shared/WorldGuest.svelte';
	import TowerScene from '$lib/games/tower/Scene.svelte';
	import TrainScene from '$lib/games/train/Scene.svelte';
	import { m } from '$lib/paraglide/messages.js';
	import { sheetView } from './sheet';

	interface Props {
		gameId: string;
		/** The scenes of the game, in the order of the list. */
		scenes: readonly string[];
		/** Milliseconds after the end of the group: the moment every picture is stopped at. */
		moment: number;
	}

	let { gameId, scenes, moment }: Props = $props();

	let sheet: HTMLElement | undefined = $state();

	const cells = $derived([
		...scenes.map((id, index) => ({
			key: `scene-${id}`,
			label: m.dev_games_sheet_scene({ number: index + 1, id }),
			choice: { kind: 'scene', id } as SceneChoice
		})),
		...Array.from({ length: COMMON_VARIANTS }, (_, index) => ({
			key: `entrance-${index}`,
			label: m.dev_games_sheet_entrance({ number: index }),
			choice: { kind: 'variant', index } as SceneChoice
		}))
	]);

	const picture = pictureFor('common.dev.games-sample', 0);

	// The sheet shows the movement, whatever the setting of the system: it is what it is for.
	$effect(() => {
		const root = document.documentElement;
		const before = root.dataset['motion'];
		root.dataset['motion'] = 'full';
		return () => {
			if (before === undefined) delete root.dataset['motion'];
			else root.dataset['motion'] = before;
		};
	});

	// Every animation of the sheet stopped at the same moment, its own delay counted.
	$effect(() => {
		const at = moment;
		void gameId;
		void cells;
		if (!sheet) return;
		const root = sheet;
		const frame = requestAnimationFrame(() => {
			for (const animation of root.getAnimations({ subtree: true })) {
				animation.pause();
				animation.currentTime = at;
			}
		});
		return () => cancelAnimationFrame(frame);
	});
</script>

<div class="sheet" bind:this={sheet} data-scene-sheet={gameId}>
	<ul class="cells">
		{#each cells as cell (cell.key)}
			{@const view = sheetView(cell.choice)}
			<li class="cell" data-sheet-cell={cell.key}>
				<div class="picture">
					{#if gameId === 'hatching'}
						<HatchEgg stage={0} hatched variant={view.rewardIndex} scene={view.scene} big />
					{:else if gameId === 'rocket'}
						<RocketScene {view} />
					{:else if gameId === 'recipe'}
						<RecipeScene {view} />
					{:else if gameId === 'drawing'}
						<DrawingScene {view} {picture} />
					{:else if gameId === 'train'}
						<TrainScene {view} />
					{:else if gameId === 'tower'}
						<TowerScene {view} />
					{:else if gameId === 'dialogue'}
						<DialogueScene {view} />
					{:else if gameId === 'river'}
						<RiverScene {view} />
					{/if}
				</div>
				<p class="label">{cell.label}</p>
			</li>
		{/each}
	</ul>

	<h3>{m.dev_games_sheet_guests()}</h3>
	<ul class="cells">
		{#each GUEST_THEMES as theme (theme)}
			<li class="cell" data-sheet-cell="guest-{theme}">
				<div class="picture guest-frame">
					<WorldGuest {theme} />
				</div>
				<p class="label">{theme}</p>
			</li>
		{/each}
	</ul>
</div>

<style>
	.sheet {
		display: grid;
		gap: var(--dd-space-lg);
	}

	h3 {
		font-size: var(--dd-font-size-xl);
	}

	.cells {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(var(--dd-size-scene-max), 100%), 1fr));
		gap: var(--dd-space-lg);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.cell {
		display: grid;
		align-content: start;
		gap: var(--dd-space-xs);
		padding: var(--dd-space-sm);
		border-width: var(--dd-border-width-thin);
		border-style: solid;
		border-color: var(--dd-color-border-subtle);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
	}

	.picture {
		position: relative;
		display: grid;
		justify-items: center;
		overflow: hidden;
	}

	/* Twice their size in a game, to be looked at closely. */
	.guest-frame {
		block-size: calc(var(--dd-size-world-guest) * 2);
		background-color: var(--dd-color-train-sky-high);
	}

	.guest-frame :global(.guest) {
		inline-size: calc(var(--dd-size-world-guest) * 2);
		block-size: calc(var(--dd-size-world-guest) * 2);
	}

	.label {
		font-weight: var(--dd-font-weight-bold);
		text-align: center;
	}
</style>
