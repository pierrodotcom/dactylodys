<!--
	Stagings to choose from: nothing is played here and no game uses them. Three still pictures with
	the real keyboard below them (V-22), and the story told in a strip above the real result, one
	screen less between two lessons (V-11). `?croquis=` picks one: bulle, train, carnet, recit.
-->
<script lang="ts">
	import { page } from '$app/state';
	import Backdrop from '$lib/games/dialogue/Backdrop.svelte';
	import HostFigure from '$lib/games/dialogue/HostFigure.svelte';
	import { HOST_FRAME } from '$lib/games/dialogue/shapes';
	import { VALLEY } from '$lib/games/hatching/decor';
	import { HATCHING_ENCORE } from '$lib/games/hatching/encore';
	import { blob, form, mark, oval, type Node } from '$lib/games/shared/art/art';
	import SceneArt from '$lib/games/shared/art/SceneArt.svelte';
	import { targetKeyPress } from '$lib/games/shared/target';
	import LocoShape from '$lib/games/train/LocoShape.svelte';
	import { TRACK, WAGON } from '$lib/games/train/shapes';
	import WagonShape from '$lib/games/train/WagonShape.svelte';
	import { browser } from '$app/environment';
	import { toGraphemes } from '$lib/engine/graphemes';
	import { m } from '$lib/paraglide/messages.js';
	import Companion from '$lib/ui/components/Companion.svelte';
	import KeyboardView from '$lib/ui/components/KeyboardView.svelte';
	import TargetText from '$lib/ui/components/TargetText.svelte';
	import ListenButton from '$lib/ui/components/ListenButton.svelte';
	import StoryPicture from '$lib/ui/story/StoryPicture.svelte';
	import type { VoicePlayer } from '$lib/audio/voice-types';
	import LessonResultSummary from '../../jouer/LessonResultSummary.svelte';
	import type { PlayFacts, ResultPlan } from '../../jouer/lesson-outcome';
	import { STORY } from '../../jouer/story';
	import type { PageProps } from './$types';

	const SKETCHES = [
		{ id: 'bulle', title: m.dev_sketch_bubble, text: m.dev_sketch_bubble_text, typed: 7 },
		{ id: 'train', title: m.dev_sketch_train, text: m.dev_sketch_train_text, typed: 9 },
		{ id: 'carnet', title: m.dev_sketch_notebook, text: m.dev_sketch_notebook_text, typed: 6 },
		{ id: 'recit', title: m.dev_sketch_story, text: () => '', typed: 0 }
	] as const;

	/** The line of the first lesson, above the result of a play without a mistake. */
	const TOLD = STORY.worlds[0]?.lessons[0];
	const RESULT = {
		stars: 3,
		summary: { correct: 48, total: 48, bestChar: 'f', tameChar: null },
		dance: 0,
		worldLessons: 6
	} as const;
	const FACTS: PlayFacts = {
		passed: true,
		close: false,
		hasOpenNext: true,
		suggestBreak: false,
		tameKeys: [],
		tameFirst: false,
		worldDone: false,
		race: null,
		asAccurateAsGhost: false,
		almost: false,
		perfect: true,
		setAside: false
	};
	const PLAN: ResultPlan = { primary: 'next', tame: [], retry: null };
	/** Shows « Écouter » where it would be; it says nothing here. */
	const MUTE_VOICE: VoicePlayer = {
		has: () => true,
		speak: () => Promise.resolve('disabled'),
		prepare: () => undefined,
		stop: () => undefined,
		dispose: () => undefined
	};
	const MUTE_SOUNDS = { play: () => undefined, dispose: () => undefined };
	const ignore = () => undefined;

	const FRIEZE = { width: 1300, height: 236, top: 20 } as const;
	const WAGONS = [0, 1, 2, 3, 4, 5, 6];
	const LOCO_X = 1130;
	const ENGINE_SCALE = 1.25;

	const cloud = (x: number, y: number, size: number): Node =>
		form(
			blob([
				[x - 30 * size, y],
				[x - 26 * size, y - 12 * size],
				[x - 10 * size, y - 20 * size],
				[x + 8 * size, y - 18 * size],
				[x + 26 * size, y - 8 * size],
				[x + 30 * size, y]
			]),
			'white',
			{ shade: 3 }
		);

	const FRIEZE_LAND: readonly Node[] = [
		mark('M-4 -4L1304 -4L1304 260L-4 260Z', 'sky'),
		form(oval(1210, 58, 26), 'yellow', { shade: 4 }),
		cloud(160, 74, 1.4),
		cloud(560, 62, 1.1),
		cloud(900, 84, 1.6),
		form(
			'M-10 150C120 90 260 100 400 142C560 84 700 90 860 140C1000 96 1180 92 1320 138L1320 260L-10 260Z',
			'mint',
			{ shade: 0 }
		),
		form('M-10 180C160 150 330 160 520 178C760 150 960 160 1320 172L1320 270L-10 270Z', 'leaf', {
			shade: 0
		}),
		form('M-10 206L1320 206L1320 224L-10 224Z', 'grey', { shade: 0 }),
		form('M-10 204L1320 204L1320 208L-10 208Z', 'steel', { shade: 0 })
	];

	const NOTEBOOK_LAND: readonly Node[] = [
		mark('M0 0L520 0L520 280L0 280Z', 'glass'),
		form(VALLEY.hillFar, 'mint', { shade: 0 }),
		form(VALLEY.hillNear, 'leaf', { shade: 0 }),
		...(HATCHING_ENCORE['balloon-ride'] ?? [])
	];

	const NOTEBOOK_LINES = [m.dev_sketch_notebook_line_1, m.dev_sketch_notebook_line_2];

	let { data }: PageProps = $props();

	const asked = $derived(browser ? page.url.searchParams.get('croquis') : null);
	const sketch = $derived(SKETCHES.find(({ id }) => id === asked) ?? SKETCHES[0]);
	const graphemes = $derived(toGraphemes(sketch.text()));
	const target = $derived(targetKeyPress(data.assets.charIndex, graphemes[sketch.typed]));
</script>

<svelte:head>
	<title>{m.dev_sketch_title()}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet text()}
	<TargetText {graphemes} position={sketch.typed} errorIndex={null} lines={1} still />
{/snippet}

{#snippet choice()}
	<nav aria-label={m.dev_sketch_title()}>
		{#each SKETCHES as { id, title } (id)}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- same page, another query -->
			<a href="?croquis={id}" aria-current={id === sketch.id ? 'page' : undefined}>{title()}</a>
		{/each}
	</nav>
{/snippet}

{#if sketch.id === 'recit'}
	<main data-sketch={sketch.id}>
		{#if TOLD}
			<section class="told">
				<div class="told-picture"><StoryPicture art={TOLD.art} /></div>
				<p class="told-line">{TOLD.line}</p>
				<ListenButton text={TOLD.line} player={MUTE_VOICE} />
			</section>
		{/if}
		<LessonResultSummary
			{...RESULT}
			facts={FACTS}
			plan={PLAN}
			saveFailed={false}
			theme="dinos"
			date={new Date()}
			still
			sounds={MUTE_SOUNDS}
			voice={MUTE_VOICE}
			onnext={ignore}
			onreplay={ignore}
			onmap={ignore}
			onbreak={ignore}
		/>
		<!-- Under the sketch, so that the strip and the result are seen as in the game. -->
		<footer>{@render choice()}</footer>
	</main>
{:else}
	<main data-sketch={sketch.id}>
		<header>
			<h1 class="dd-visually-hidden">{sketch.title()}</h1>
			{@render choice()}
		</header>

		<div class="stage">
			{#if sketch.id === 'bulle'}
				<div class="picture talk">
					<Backdrop decor="garden" />
					<svg
						class="host"
						viewBox="0 0 {HOST_FRAME.width} {HOST_FRAME.height}"
						aria-hidden="true"
						focusable="false"
					>
						<HostFigure face="asking" still />
					</svg>
					<div class="bubble">
						<p class="question">{m.dev_sketch_bubble_question()}</p>
						{@render text()}
						<svg class="tail" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
							<path d="M0 0L5 15L16 0" />
						</svg>
					</div>
					<div class="companion"><Companion mood="idle" /></div>
				</div>
			{:else if sketch.id === 'train'}
				<div class="frieze">
					<svg
						viewBox="0 {FRIEZE.top} {FRIEZE.width} {FRIEZE.height - FRIEZE.top}"
						preserveAspectRatio="xMaxYMax slice"
						aria-hidden="true"
						focusable="false"
					>
						<SceneArt nodes={FRIEZE_LAND} />
						<g transform="translate({LOCO_X} {TRACK.y}) scale({ENGINE_SCALE})">
							<LocoShape />
							{#each WAGONS as index (index)}
								<g transform="translate({-(index + 1) * WAGON.pitch} 0)">
									<WagonShape tone={index % 6} cargo={index % 4} />
								</g>
							{/each}
						</g>
					</svg>
				</div>
				<div class="strip">{@render text()}</div>
			{:else}
				<div class="picture notebook">
					<div class="leaf">
						<svg
							viewBox="60 0 400 280"
							preserveAspectRatio="xMidYMid slice"
							aria-hidden="true"
							focusable="false"
						>
							<SceneArt nodes={NOTEBOOK_LAND} look={1} />
						</svg>
					</div>
					<div class="leaf lined">
						{#each NOTEBOOK_LINES as line (line)}
							<p class="written">{line()}</p>
						{/each}
						<div class="current">{@render text()}</div>
					</div>
				</div>
			{/if}
		</div>

		<div class="keyboard">
			<KeyboardView
				layout={data.assets.layout}
				geometry={data.assets.geometry}
				fingering={data.assets.fingering}
				{target}
				wrongCode={null}
				showFingers={true}
				still
			/>
		</div>
	</main>
{/if}

<style>
	main {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		gap: var(--dd-space-sm);
		block-size: var(--dd-size-viewport-full);
		max-inline-size: var(--dd-size-page-game);
		margin-inline: auto;
		padding: var(--dd-space-sm) var(--dd-space-lg);
	}

	main[data-sketch='train'] {
		max-inline-size: none;
		padding-inline: 0;
	}

	/* The strip takes its room from the companion of the photo: the buttons stay in view. */
	main[data-sketch='recit'] {
		grid-template-rows: auto;
		align-content: start;
		block-size: auto;
		--dd-size-result-companion: var(--dd-size-companion);
	}

	.told {
		display: grid;
		grid-template-columns: var(--dd-size-reward-picture) minmax(0, 1fr) auto;
		gap: var(--dd-space-md);
		align-items: center;
		padding: var(--dd-space-xs) var(--dd-space-md);
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-surface-raised);
	}

	.told-line {
		font-size: var(--dd-font-size-lg);
		line-height: var(--dd-line-height-relaxed);
	}

	header {
		display: flex;
		flex-wrap: wrap;
		gap: var(--dd-space-sm) var(--dd-space-lg);
		align-items: center;
		justify-content: space-between;
		padding-inline: var(--dd-space-sm);
	}

	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 0 var(--dd-space-md);
		font-size: var(--dd-font-size-base);
	}

	a {
		display: inline-flex;
		align-items: center;
		min-block-size: var(--dd-size-touch-target-min);
		color: var(--dd-color-text-primary);
	}

	a[aria-current] {
		font-weight: var(--dd-font-weight-bold);
	}

	.stage {
		display: grid;
		align-content: center;
		min-block-size: 0;
	}

	.picture {
		position: relative;
		block-size: 100%;
		min-block-size: 0;
		max-block-size: var(--dd-size-scene-stacked-max);
		overflow: hidden;
		border-radius: var(--dd-radius-lg);
	}

	.talk {
		display: grid;
		grid-template-columns: 1fr 3fr 1fr;
		gap: var(--dd-space-md);
		align-items: center;
		padding: var(--dd-space-md);
	}

	.talk > :global(.backdrop) {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
	}

	.host,
	.companion {
		position: relative;
		align-self: end;
		inline-size: 100%;
		max-block-size: 100%;
		--dd-size-companion: var(--dd-size-river-companion-fill);
	}

	.bubble {
		position: relative;
		display: grid;
		gap: var(--dd-space-sm);
		padding: var(--dd-space-md) var(--dd-space-lg);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-bubble-border);
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-bubble-surface);
		color: var(--dd-color-bubble-text);
	}

	.question {
		font-size: var(--dd-font-size-lg);
		font-weight: var(--dd-font-weight-bold);
	}

	.tail {
		position: absolute;
		inset-block-end: var(--dd-space-lg);
		inset-inline-start: calc(var(--dd-size-bubble-tail) * -1 + var(--dd-border-width-thick));
		inline-size: var(--dd-size-bubble-tail);
		block-size: var(--dd-size-bubble-tail);
		rotate: 90deg;
	}

	.tail path {
		fill: var(--dd-color-bubble-surface);
		stroke: var(--dd-color-bubble-border);
		stroke-width: var(--dd-border-width-thick);
	}

	main[data-sketch='train'] .stage {
		grid-template-rows: minmax(0, 1fr) auto;
		gap: var(--dd-space-sm);
	}

	.frieze {
		min-block-size: 0;
		max-block-size: var(--dd-size-scene-stacked-max);
		overflow: hidden;
	}

	.frieze svg {
		display: block;
		inline-size: 100%;
		block-size: 100%;
	}

	.strip,
	.keyboard {
		inline-size: 100%;
		max-inline-size: var(--dd-size-page-game);
		margin-inline: auto;
		padding-inline: var(--dd-space-lg);
	}

	.notebook {
		display: grid;
		grid-template-columns: 1fr 1fr;
		padding: var(--dd-space-sm);
		background-color: var(--dd-color-wear-leather);
	}

	.leaf {
		display: grid;
		align-content: center;
		gap: var(--dd-space-xs);
		min-block-size: 0;
		padding: var(--dd-space-sm) var(--dd-space-md);
		border-width: var(--dd-border-width-thin);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
	}

	.leaf svg {
		display: block;
		inline-size: 100%;
		block-size: 100%;
		min-block-size: 0;
		border-radius: var(--dd-radius-md);
	}

	.written,
	.current {
		padding-block-end: var(--dd-space-xs);
		border-block-end-width: var(--dd-border-width-thin);
		border-block-end-style: solid;
		border-block-end-color: var(--dd-color-border-subtle);
	}

	.written {
		color: var(--dd-color-text-primary);
		font-size: var(--dd-font-size-lg);
		letter-spacing: var(--dd-typing-letter-spacing-normal);
	}
</style>
