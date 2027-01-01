<script lang="ts">
	import { onMount, type Component } from 'svelte';
	import { createSoundPlayer } from '$lib/audio';
	import { gameDescription, gameTitle } from '$lib/games/labels';
	import { GAMES, findGame } from '$lib/games/registry';
	import { SCENE_SCHEDULE } from '../../jouer/scenes';
	import type { GameOutcome, GameProps } from '$lib/games/types';
	import { m } from '$lib/paraglide/messages.js';
	import Button from '$lib/ui/components/Button.svelte';
	import CardChoice from '$lib/ui/components/CardChoice.svelte';
	import { flavoredLessonIds } from '$lib/games/shared/lesson-flavor';
	import type { PageProps } from './$types';
	import { askedGroups, SAMPLE_EXERCISE } from './sample';
	import SceneSheet from './SceneSheet.svelte';

	type Step = 'choose' | 'loading' | 'playing' | 'done';

	const options = GAMES.map((game) => ({
		value: game.id,
		title: gameTitle(game.id),
		description: gameDescription(game.id)
	}));

	/**
	 * Often enough to see both reminders in the short sample exercise: after its second group
	 * (4 characters typed), then after its fourth (11).
	 */
	const LOOK_REMINDER = { firstAfterChars: 4, everyChars: 7 };

	let { data }: PageProps = $props();

	let gameId = $state(GAMES[0]?.id ?? '');
	let showKeyboard = $state(true);
	let reducedMotion = $state(false);
	let showHand = $state(true);
	let showScenes = $state(false);
	let backspace = $state(false);
	let fadeHomeRow = $state(false);
	/** Every group is typed from memory, as a short word may be in a lesson. */
	let hideGroups = $state(false);
	/** Every group is a question of Floup whose answer the child picks, as some are in a lesson. */
	let askGroups = $state(false);
	/** Off: what the settings of a child mark as a light effect is hidden (ADR-057). */
	let effects = $state(true);
	let step = $state<Step>('choose');
	let ActiveGame = $state.raw<Component<GameProps> | null>(null);
	let outcome = $state.raw<GameOutcome | null>(null);
	/** Plays finished on this page, by game: like the play route, a replayed game goes on. */
	let plays = $state<Record<string, number>>({});
	/** A lesson of the progression, to see where its rewards start and the guest of its world. */
	let lessonId = $state('');
	let sheetOpen = $state(false);
	/** The moment the sheet shows: the middle of a scene, after the delay of the rewards. */
	let moment = $state(1400);

	const lessons = flavoredLessonIds();
	const exercise = $derived({
		...SAMPLE_EXERCISE,
		...(lessonId === '' ? {} : { lessonId }),
		...(hideGroups
			? { prompts: SAMPLE_EXERCISE.groups.map(() => ({ kind: 'hide' }) as const) }
			: {}),
		...(askGroups ? askedGroups(SAMPLE_EXERCISE.groups.length, plays[gameId] ?? 0) : {})
	});

	// The keys under the fingers at rest, as if the child knew them well; the thumbs rest on Space.
	const homeRow = $derived(
		Object.entries(data.assets.fingering.homeKeys).flatMap(([finger, code]) =>
			finger.endsWith('thumb') || code === undefined ? [] : [code]
		)
	);
	const sounds = createSoundPlayer({ isEnabled: () => false });
	const settings = $derived({
		reducedMotion,
		showKeyboard,
		errorPolicy: backspace ? ('backspace' as const) : ('retry' as const),
		guide: {
			mode: showHand ? ('every-key' as const) : ('none' as const),
			freshChars: [],
			hesitationMs: 0
		},
		lookReminder: LOOK_REMINDER,
		scenes: showScenes && effects ? (SCENE_SCHEDULE.games[gameId] ?? []) : [],
		fadedKeys: fadeHomeRow ? homeRow : []
	});

	onMount(() => {
		reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
		return () => sounds.dispose();
	});

	async function play() {
		const definition = findGame(gameId);
		if (!definition) return;
		step = 'loading';
		ActiveGame = (await definition.load()).default;
		step = 'playing';
	}

	function finish(result: GameOutcome) {
		outcome = result;
		plays[gameId] = (plays[gameId] ?? 0) + 1;
		step = 'done';
	}

	function backToChoice() {
		step = 'choose';
	}

	/** Each play shows the next decor of the game: set the count to see one without replaying. */
	function setPlays(event: Event & { currentTarget: HTMLInputElement }) {
		const value = event.currentTarget.valueAsNumber;
		plays[gameId] = Number.isSafeInteger(value) && value > 0 ? value : 0;
	}
</script>

<svelte:head>
	<title>{m.dev_games_title()}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main data-effects={effects ? undefined : 'off'}>
	{#if step === 'playing' && ActiveGame}
		<ActiveGame
			{exercise}
			layout={data.assets.layout}
			charIndex={data.assets.charIndex}
			geometry={data.assets.geometry}
			fingering={data.assets.fingering}
			{settings}
			{sounds}
			playCount={plays[gameId] ?? 0}
			onComplete={finish}
			onQuit={backToChoice}
		/>
	{:else}
		<div class="page">
			<header>
				<h1>{m.dev_games_title()}</h1>
				<p>{m.dev_games_intro()}</p>
			</header>

			{#if step === 'done' && outcome}
				<section aria-labelledby="result-heading">
					<h2 id="result-heading">{m.dev_games_result_heading()}</h2>
					<pre class="raw">{JSON.stringify(outcome.metrics, null, 2)}</pre>
				</section>
			{/if}

			<CardChoice
				legend={m.dev_games_choice_legend()}
				name="game"
				{options}
				value={gameId}
				onchange={(value) => (gameId = value)}
			/>

			<div class="controls">
				<label>
					<input type="checkbox" bind:checked={showKeyboard} />
					<span>{m.dev_games_keyboard_label()}</span>
				</label>
				<label>
					<input type="checkbox" bind:checked={reducedMotion} />
					<span>{m.dev_games_reduced_label()}</span>
				</label>
				<label>
					<input type="checkbox" bind:checked={showHand} />
					<span>{m.dev_games_hand_label()}</span>
				</label>
				<label>
					<input type="checkbox" bind:checked={showScenes} />
					<span>{m.dev_games_scenes_label()}</span>
				</label>
				<label>
					<input type="checkbox" bind:checked={effects} />
					<span>{m.dev_games_effects_label()}</span>
				</label>
				<label>
					<input type="checkbox" bind:checked={backspace} />
					<span>{m.dev_games_backspace_label()}</span>
				</label>
				<label>
					<input type="checkbox" bind:checked={fadeHomeRow} />
					<span>{m.dev_games_faded_label()}</span>
				</label>
				<label>
					<input type="checkbox" bind:checked={hideGroups} />
					<span>{m.dev_games_hidden_label()}</span>
				</label>
				<label>
					<input type="checkbox" bind:checked={askGroups} />
					<span>{m.dev_games_choice_label()}</span>
				</label>
				<label>
					<span>{m.dev_games_plays_label()}</span>
					<input
						class="count"
						type="number"
						min="0"
						step="1"
						value={plays[gameId] ?? 0}
						oninput={setPlays}
						data-dev-plays
					/>
				</label>
				<label>
					<span>{m.dev_games_lesson_label()}</span>
					<select class="lesson" bind:value={lessonId} data-dev-lesson>
						<option value="">{m.dev_games_lesson_none()}</option>
						{#each lessons as id (id)}
							<option value={id}>{id}</option>
						{/each}
					</select>
				</label>
			</div>

			<div class="actions">
				<Button size="lg" disabled={step === 'loading'} onclick={play}>
					{step === 'loading' ? m.dev_games_loading() : m.dev_games_play()}
				</Button>
				<Button variant="secondary" onclick={() => (sheetOpen = !sheetOpen)} data-dev-sheet>
					{sheetOpen ? m.dev_games_sheet_close() : m.dev_games_sheet_open()}
				</Button>
			</div>

			{#if sheetOpen}
				<section class="sheet" aria-labelledby="sheet-heading">
					<h2 id="sheet-heading">{m.dev_games_sheet_heading()}</h2>
					<label class="moment">
						<span>{m.dev_games_sheet_moment()}</span>
						<input type="range" min="0" max="2600" step="100" bind:value={moment} />
						<output>{moment}</output>
					</label>
					<SceneSheet {gameId} scenes={SCENE_SCHEDULE.games[gameId] ?? []} {moment} />
				</section>
			{/if}
		</div>
	{/if}
</main>

<style>
	.page {
		display: grid;
		gap: var(--dd-space-xl);
		max-inline-size: var(--dd-size-page-wide);
		margin: auto;
		padding: var(--dd-space-xl) var(--dd-space-lg);
	}

	header {
		display: grid;
		gap: var(--dd-space-sm);
		text-align: center;
	}

	h1 {
		font-size: var(--dd-font-size-3xl);
	}

	h2 {
		font-size: var(--dd-font-size-xl);
	}

	section {
		display: grid;
		gap: var(--dd-space-sm);
	}

	.raw {
		overflow-x: auto;
		margin: 0;
		padding: var(--dd-space-md);
		border-width: var(--dd-border-width-thin);
		border-style: solid;
		border-color: var(--dd-color-border-subtle);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-sunken);
		font-family: var(--dd-font-family-mono);
		font-size: var(--dd-font-size-sm);
		line-height: var(--dd-line-height-base);
	}

	.controls {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--dd-space-lg);
	}

	.controls label {
		display: inline-flex;
		align-items: center;
		gap: var(--dd-space-sm);
		min-block-size: var(--dd-size-touch-target-min);
	}

	.controls input {
		inline-size: var(--dd-font-size-lg);
		block-size: var(--dd-font-size-lg);
	}

	.controls .count {
		inline-size: calc(var(--dd-font-size-lg) * 4);
		block-size: var(--dd-size-touch-target-min);
		padding-inline: var(--dd-space-sm);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		color: var(--dd-color-text-primary);
		font-size: var(--dd-font-size-lg);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--dd-space-md);
	}

	.controls .lesson {
		min-block-size: var(--dd-size-touch-target-min);
		padding-inline: var(--dd-space-sm);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		color: var(--dd-color-text-primary);
	}

	.moment {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--dd-space-sm);
	}
</style>
