<!--
	The notebook of « Le grand voyage »: the texts the child copied, one a page. Done again, a text shows
	its first copy beside, when the child asks: itself, and nobody else. No date, no gap, no verdict.
	What the child wrote in its own words is not here: it is never kept.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { VoicePlayer } from '$lib/audio/voice-types';
	import { notebookPages, type NotebookCopy } from '$lib/engine/journey/notebook';
	import { planCopyAgain, type JourneyChild } from '$lib/engine/journey/plan';
	import { isVisitOver, visitOf } from '$lib/engine/journey/state';
	import type { JourneyState } from '$lib/engine/journey/types';
	import type { ProgressionDefinition } from '$lib/engine/progression/types';
	import { m } from '$lib/paraglide/messages.js';
	import Button from '$lib/ui/components/Button.svelte';
	import ListenButton from '$lib/ui/components/ListenButton.svelte';
	import ScreenFrame from '$lib/ui/components/ScreenFrame.svelte';
	import JourneyArt from '$lib/ui/journey/JourneyArt.svelte';
	import type { JourneyGame } from './journey';
	import { JOURNEY } from './journey-data';

	interface Props {
		journey: JourneyState;
		progression: ProgressionDefinition;
		child: JourneyChild;
		saveFailed: boolean;
		loadFailed: boolean;
		/** A game is on its way: the page asks for nothing more. */
		busy: boolean;
		voice: VoicePlayer;
		/** What the last copy earned, if anything. */
		news?: Snippet;
		oncopy: (run: JourneyGame) => void;
		onpace: () => void;
		onback: () => void;
	}

	let {
		journey,
		progression,
		child,
		saveFailed,
		loadFailed,
		busy,
		voice,
		news,
		oncopy,
		onpace,
		onback
	}: Props = $props();

	const SHEETS_ID = 'notebook-sheets';
	const pages = $derived(notebookPages(JOURNEY, journey.copies));
	/** Opens on the text copied last; turning the pages is the child's. */
	let chosenId = $state<string | null>(null);
	let compared = $state(false);

	const openId = $derived(chosenId ?? journey.copies.at(-1)?.textId);
	const index = $derived(
		Math.max(
			0,
			pages.findIndex(({ text }) => text.id === openId)
		)
	);
	const page = $derived(pages[index]);
	const again = $derived(
		page ? planCopyAgain(JOURNEY, progression, page.text.id, journey, child) : null
	);

	function turn(by: number) {
		const next = pages[index + by];
		if (!next) return;
		chosenId = next.text.id;
		compared = false;
	}

	function copyAgain() {
		if (busy || !again) return;
		const { stop, plan } = again;
		oncopy({
			stop: { id: stop.id, title: stop.title, themeId: stop.themeId },
			kind: 'copy',
			seenId: plan.seenId,
			souvenirId: stop.souvenirId,
			keptCopies: JOURNEY.rules.keptCopies,
			...(plan.lineCount === undefined ? {} : { lineCount: plan.lineCount }),
			gameId: plan.gameId,
			exercise: plan.exercise
		});
	}
</script>

{#snippet sheet(copy: NotebookCopy, title: string | null)}
	<div class="sheet" data-sheet={title === null ? 'page' : 'compared'}>
		{#if title !== null}<h3>{title}</h3>{/if}
		{#if title !== null}
			<p class="measures">
				{m.play_notebook_measures({
					accuracy: Math.round(copy.accuracy),
					chars: Math.round(copy.correctCharsPerMinute)
				})}
			</p>
		{/if}
		<p class="lines">{copy.lines.join('\n')}</p>
	</div>
{/snippet}

<ScreenFrame
	title={m.play_notebook_title()}
	roomy
	compact
	back={{ label: m.play_journey_stop_back(), onclick: onback }}
>
	{#snippet aside()}
		<Button variant="secondary" onclick={onpace}>{m.play_notebook_pace()}</Button>
	{/snippet}
	<div class="head">
		<div class="note">
			<p>{m.play_notebook_note()}</p>
			<ListenButton text={m.play_notebook_note()} player={voice} />
		</div>
		{#if page}
			<div class="turn">
				<Button variant="secondary" disabled={index === 0} onclick={() => turn(-1)}>
					{m.play_notebook_previous()}
				</Button>
				<p role="status">{m.play_notebook_page({ page: index + 1, total: pages.length })}</p>
				<Button variant="secondary" disabled={index === pages.length - 1} onclick={() => turn(1)}>
					{m.play_notebook_next()}
				</Button>
			</div>
		{/if}
	</div>
	{#if saveFailed}
		<p class="warning" role="alert">{m.play_result_save_error()}</p>
	{/if}
	{#if loadFailed}
		<p class="warning" role="alert">{m.play_game_load_error()}</p>
	{/if}
	{@render news?.()}
	{#if page}
		<section class="page" aria-labelledby="notebook-page">
			<div class="place">
				<div class="art">
					<JourneyArt artId={page.stop.artId} done={isVisitOver(visitOf(journey, page.stop.id))} />
				</div>
				<h2 id="notebook-page">{page.stop.title}</h2>
				<div class="again">
					<Button onclick={copyAgain} disabled={again === null} aria-disabled={busy || undefined}>
						{m.play_notebook_again()}
					</Button>
					{#if page.first}
						<Button
							variant="secondary"
							aria-expanded={compared}
							aria-controls={SHEETS_ID}
							onclick={() => (compared = !compared)}>{m.play_notebook_compare()}</Button
						>
					{/if}
				</div>
			</div>
			<div class="sheets" id={SHEETS_ID}>
				{#if compared && page.first}
					{@render sheet(page.first, m.play_notebook_first())}
					{@render sheet(page.latest, m.play_notebook_latest())}
				{:else}
					{@render sheet(page.latest, null)}
				{/if}
			</div>
		</section>
	{:else}
		<p>{m.play_notebook_empty()}</p>
	{/if}
</ScreenFrame>

<style>
	.note,
	.turn,
	.again {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--dd-space-sm) var(--dd-space-md);
	}

	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--dd-space-sm) var(--dd-space-lg);
	}

	.warning {
		color: var(--dd-color-error-text);
		font-weight: var(--dd-font-weight-bold);
	}

	.page {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		justify-content: center;
		gap: var(--dd-space-md) var(--dd-space-xl);
		inline-size: 100%;
	}

	.place {
		display: grid;
		gap: var(--dd-space-sm);
		justify-items: center;
		flex: 1;
		min-inline-size: var(--dd-size-journey-next-min);
		max-inline-size: var(--dd-size-journey-next-max);
		text-align: center;
	}

	.art {
		inline-size: 100%;
		max-inline-size: var(--dd-size-journey-page-art);
	}

	h2 {
		font-size: var(--dd-font-size-lg);
		line-height: var(--dd-line-height-tight);
	}

	h3 {
		color: var(--dd-color-accent-base);
		font-size: var(--dd-font-size-base);
	}

	.sheets {
		display: flex;
		flex-wrap: wrap;
		align-items: stretch;
		justify-content: center;
		gap: var(--dd-space-md);
		min-inline-size: var(--dd-size-map-postcard-min);
	}

	.sheet {
		display: grid;
		gap: var(--dd-space-sm);
		align-content: start;
		max-inline-size: 100%;
		padding: var(--dd-space-sm) var(--dd-space-lg);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		text-align: start;
	}

	.lines {
		font-size: var(--dd-font-size-lg);
		line-height: var(--dd-line-height-base);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	/* As wide as its text, never wider: two sheets stay side by side. */
	.measures {
		inline-size: 0;
		min-inline-size: 100%;
		color: var(--dd-color-text-secondary);
	}
</style>
