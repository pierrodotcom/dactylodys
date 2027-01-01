<!--
	The end of the questions (V-06): Floup's album, open on everything the child answered, each answer
	under its question. Floup and the companion look at it together.
-->
<script lang="ts">
	import Companion from '$lib/ui/components/Companion.svelte';
	import type { DecorOf } from '../shared/decor';
	import type { GameView } from '../shared/game-view';
	import Backdrop from './Backdrop.svelte';
	import HostFigure from './HostFigure.svelte';
	import { HOST_FRAME } from './shapes';
	import { albumPages } from './talk';
	import { QUESTIONS } from './texts';

	interface Props {
		view: GameView;
		decor: DecorOf<'dialogue'>;
	}

	const ENTRANCES = 4;

	let { view, decor }: Props = $props();

	const pages = $derived(albumPages(QUESTIONS, view));
</script>

<div class="album-scene" data-decor={decor} data-still={view.reducedMotion || undefined}>
	<Backdrop {decor} />

	<div class="album" data-album>
		{#each pages as page, side (side)}
			<ol class="page" start={page[0] ? page[0].index + 1 : 1}>
				{#each page as entry (entry.index)}
					<li data-reward data-reward-variant={entry.index % ENTRANCES}>
						<span class="question">{entry.question?.() ?? ''}</span>
						<span class="answer">{entry.answer}</span>
					</li>
				{/each}
			</ol>
		{/each}
	</div>

	<div class="cast">
		<svg
			class="host"
			viewBox="0 0 {HOST_FRAME.width} {HOST_FRAME.height}"
			focusable="false"
			aria-hidden="true"
		>
			<HostFigure face="delighted" entrance={null} sceneId={undefined} still={true} />
		</svg>
		<div class="companion">
			<Companion mood={view.mood} />
		</div>
	</div>
</div>

<style>
	.album-scene {
		position: relative;
		display: grid;
		align-content: space-between;
		inline-size: 100%;
		max-inline-size: var(--dd-size-scene-fit);
		padding: var(--dd-space-sm) var(--dd-space-md) var(--dd-space-xs);
		overflow: hidden;
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-dialogue-sky);
	}

	.album {
		position: relative;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--dd-size-album-page)), 1fr));
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-bubble-border);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-bubble-surface);
		box-shadow: var(--dd-shadow-md);
		color: var(--dd-color-bubble-text);
	}

	.page {
		display: grid;
		align-content: start;
		gap: var(--dd-space-sm);
		margin: 0;
		padding: var(--dd-space-sm) var(--dd-space-md);
		list-style: none;
		text-align: start;
	}

	/* The fold of the album, between its two pages. */
	.page + .page {
		border-inline-start: var(--dd-border-width-thin) solid var(--dd-color-bubble-border);
	}

	li {
		display: grid;
		line-height: var(--dd-line-height-tight);
	}

	.question {
		font-size: var(--dd-font-size-sm);
	}

	.answer {
		justify-self: start;
		max-inline-size: 100%;
		padding-inline: var(--dd-space-sm);
		border-radius: var(--dd-radius-sm);
		background-color: var(--dd-color-dialogue-answer-surface);
		color: var(--dd-color-dialogue-answer-text);
		font-size: var(--dd-font-size-base);
		font-weight: var(--dd-font-weight-bold);
		overflow-wrap: anywhere;
		white-space: pre-wrap;
	}

	.cast {
		position: relative;
		display: flex;
		align-items: end;
		justify-content: space-between;
	}

	.host,
	.companion {
		inline-size: var(--dd-size-dialogue-character);
		block-size: var(--dd-size-dialogue-character);
		overflow: visible;
	}

	.companion {
		--dd-size-companion: var(--dd-size-dialogue-character);
	}
</style>
