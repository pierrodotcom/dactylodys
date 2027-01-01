<script lang="ts">
	import { createLongDate } from '$lib/ui/long-date';
	import { untrack } from 'svelte';
	import type { SoundPlayer } from '$lib/audio';
	import { sayInTurn } from '$lib/audio/voice-sequence';
	import type { VoicePlayer } from '$lib/audio/voice-types';
	import type { StarCount } from '$lib/engine/progression/types';
	import { m } from '$lib/paraglide/messages.js';
	import { getLocale } from '$lib/paraglide/runtime.js';
	import Button from '$lib/ui/components/Button.svelte';
	import Companion from '$lib/ui/components/Companion.svelte';
	import Confetti from '$lib/ui/components/Confetti.svelte';
	import ListenButton from '$lib/ui/components/ListenButton.svelte';
	import ScreenFrame from '$lib/ui/components/ScreenFrame.svelte';
	import Stars from '$lib/ui/components/Stars.svelte';
	import { readDurationToken } from '$lib/ui/motion';
	import { isOne } from '$lib/ui/plural';
	import { keyLabel } from './companion';
	import {
		resultActions,
		resultSentence,
		type PlayFacts,
		type ResultPlan,
		type ResultSentence
	} from './lesson-outcome';
	import Parade from './Parade.svelte';
	import type { ResultSummary } from './summary';
	import WorldStage from './WorldStage.svelte';

	interface Props {
		stars: StarCount;
		summary: ResultSummary;
		facts: PlayFacts;
		plan: ResultPlan;
		saveFailed: boolean;
		/** This play opened the grand tour of its world: one sentence says so, nothing proposes it. */
		tourOpened?: boolean;
		/** Which dance the companion does, in the order of the lessons. */
		dance: number;
		/** The theme of the world of the lesson: its place is the background of the photo. */
		theme?: string | undefined;
		/** The day of the play, written under the souvenir photo. */
		date: Date;
		/** Lessons of the world: as many baby dinos march past when it is done. */
		worldLessons: number;
		/** Calm motion: the stars fade in, no confetti. */
		still: boolean;
		sounds: SoundPlayer;
		/** Says what the result says as it appears, and on demand, once it is recorded (audit P-12). */
		voice: VoicePlayer;
		onnext: () => void;
		onreplay: () => void;
		/** A game is on its way: its button, busy, asks for nothing more. */
		busy?: boolean;
		onmap: () => void;
		onbreak: () => void;
		/** Opens « Le petit mot libre »; absent after most lessons. */
		onnote?: () => void;
	}

	let {
		stars,
		summary,
		facts,
		plan,
		saveFailed,
		tourOpened = false,
		dance,
		theme,
		date,
		worldLessons,
		still,
		sounds,
		voice,
		onnext,
		onreplay,
		busy = false,
		onmap,
		onbreak,
		onnote
	}: Props = $props();

	const HEADLINES = [
		m.play_result_headline_0,
		m.play_result_headline_1,
		m.play_result_headline_2,
		m.play_result_headline_3
	];
	const NOTES = [
		m.play_result_note_0,
		m.play_result_note_1,
		m.play_result_note_2,
		m.play_result_note_3
	];
	const SENTENCES: Readonly<Record<Exclude<ResultSentence, 'note'>, () => string>> = {
		'set-aside': m.play_result_set_aside,
		'retry-close': m.play_result_retry_close,
		'retry-far': m.play_result_retry,
		'world-done': m.play_result_world_done,
		'race-child-accurate': m.play_result_race_child,
		'race-child': m.play_result_race_child_neutral,
		'race-ghost': m.play_result_race_ghost,
		almost: m.play_result_almost,
		perfect: m.play_result_note_perfect
	};
	/** Where the keys go in the sentence of the replay, to draw them as keys; never in a message. */
	const KEYS_SLOT = '';
	const DELAY_TOKEN = '--dd-duration-reward-delay';
	const BEAT_TOKEN = '--dd-duration-beat';

	const photoDate = $derived(createLongDate(getLocale())(date));

	// One chime per star, as each one pops in.
	$effect(() => {
		const delay = readDurationToken(DELAY_TOKEN);
		const beat = readDurationToken(BEAT_TOKEN);
		const timers = Array.from({ length: stars }, (_, index) =>
			setTimeout(() => sounds.play('star'), delay + beat * index)
		);
		return () => timers.forEach(clearTimeout);
	});

	/** A key as the child sees it: a letter as a capital, Space and Enter by their names. */
	function keyText(char: string): string {
		return keyLabel(char, m.ui_key_space(), getLocale(), m.ui_key_enter());
	}

	const accuracy = $derived(
		isOne(summary.correct)
			? m.play_result_accuracy_one({ correct: summary.correct, total: summary.total })
			: m.play_result_accuracy_other({ correct: summary.correct, total: summary.total })
	);
	const sentence = $derived(resultSentence(plan, facts));
	const sentenceText = $derived(
		sentence === 'note' ? (NOTES[stars]?.() ?? '') : SENTENCES[sentence]()
	);
	const actions = $derived(resultActions(plan, facts));
	const headline = $derived(HEADLINES[stars]?.() ?? '');
	// « Écouter » says the title, the sentence and the news of the grand tour, one after the other.
	const resultVoice = $derived(
		sayInTurn(voice, {
			text: sentenceText,
			sentences: [headline, sentenceText, ...(tourOpened ? [m.play_result_tour_open()] : [])]
		})
	);
	// A screen without typing (answer 1 of « Consignes courtes »): its title and its sentence are said
	// once as it appears, as the story is, never its lines with a number or a key; « Écouter » says
	// them again. What changes on screen while they are said never says them again.
	$effect(() => {
		const saying = resultVoice;
		const said = sentenceText;
		untrack(() => void saying.speak(said));
		return () => saying.stop();
	});
	const breakText = m.play_break_suggest();
	const breakVoice = $derived(
		sayInTurn(voice, { text: breakText, sentences: [breakText, m.play_break_suggest_detail()] })
	);

	/**
	 * The sentence of the replay that tames keys, cut where the keys go: they are drawn as keys,
	 * joined as the language joins a list (« V et B »).
	 */
	const tameSentence = $derived.by(() => {
		if (plan.tame.length === 0) return null;
		const keys = new Intl.ListFormat(getLocale(), { style: 'long', type: 'conjunction' })
			.formatToParts(plan.tame.map(keyText))
			.map((part) => ({ key: part.type === 'element', text: part.value }));
		const [before = '', after = ''] = m
			.play_result_consolidate({ keys: KEYS_SLOT })
			.split(KEYS_SLOT);
		return { before, keys, after };
	});
</script>

<ScreenFrame title={headline} wide compact back={{ label: m.play_result_map(), onclick: onmap }}>
	<div class="step" data-result-step="result">
		<div class="summary">
			<figure class="photo" data-still={still || undefined}>
				<WorldStage {theme}>
					<div class="hero">
						<div class="dancer">
							<Companion mood={stars > 0 ? 'cheer' : 'happy'} {dance} />
						</div>
						<div class="stars-zone">
							{#if stars > 0 && !still}
								<Confetti />
							{/if}
							<Stars count={stars} almost={facts.almost} celebrate />
						</div>
					</div>
				</WorldStage>
				<figcaption class="date">{m.play_result_photo_date({ date: photoDate })}</figcaption>
			</figure>
			<div class="details">
				<div class="said">
					<ListenButton text={sentenceText} player={resultVoice} />
					<p
						class="sentence"
						data-sentence={sentence}
						data-race={sentence.startsWith('race-') ? facts.race : undefined}
					>
						{sentenceText}
					</p>
				</div>
				{#if sentence === 'world-done' && !still}
					<Parade count={worldLessons} />
				{/if}
				<ul class="facts">
					<li>{accuracy}</li>
					{#if summary.bestChar !== null}
						<li>{m.play_result_best({ key: keyText(summary.bestChar) })}</li>
					{/if}
					{#if summary.tameChar !== null}
						<li>{m.play_result_tame({ key: keyText(summary.tameChar) })}</li>
					{/if}
				</ul>
				{#if tourOpened}
					<p class="tour" data-tour-open>{m.play_result_tour_open()}</p>
				{/if}
				<!-- Beside the photo: under it, the buttons would leave a laptop screen. -->
				{#if facts.suggestBreak}
					<div class="said">
						<ListenButton text={breakText} player={breakVoice} />
						<p class="break">
							<strong>{breakText}</strong>
							<span>{m.play_break_suggest_detail()}</span>
						</p>
					</div>
				{/if}
			</div>
		</div>

		{#if saveFailed}
			<p class="warning" role="alert">{m.play_result_save_error()}</p>
		{/if}

		<div class="actions">
			{#each actions as action (action)}
				{@const variant = action === plan.primary ? 'primary' : 'secondary'}
				{#if action === 'break'}
					<Button {variant} onclick={onbreak}>{m.play_break_button()}</Button>
				{:else if action === 'next'}
					<Button {variant} onclick={onnext}>{m.play_result_next()}</Button>
				{:else if tameSentence}
					<Button {variant} onclick={onreplay} aria-disabled={busy || undefined} data-result-replay>
						<span class="tame"
							>{tameSentence.before}{#each tameSentence.keys as part, index (index)}{#if part.key}<kbd
										class="key">{part.text}</kbd
									>{:else}{part.text}{/if}{/each}{tameSentence.after}</span
						>
					</Button>
				{:else}
					<Button {variant} onclick={onreplay} aria-disabled={busy || undefined} data-result-replay
						>{m.play_result_replay()}</Button
					>
				{/if}
			{/each}
			{#if onnote}
				<Button variant="quiet" onclick={onnote} data-free-note>{m.play_note_open()}</Button>
			{/if}
		</div>
	</div>
</ScreenFrame>

<style>
	.step {
		display: grid;
		gap: var(--dd-space-lg);
		justify-items: center;
		inline-size: 100%;
	}

	/* The photo and what the play says side by side on a laptop: the buttons stay in view. */
	.summary {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--dd-space-lg);
		inline-size: 100%;
	}

	/* The companion dances in the picture of its world, the stars at its feet (V-10). */
	.hero {
		display: grid;
		justify-items: center;
		padding: var(--dd-space-md) var(--dd-space-xl) var(--dd-space-sm);
	}

	.dancer {
		inline-size: var(--dd-size-result-companion);
		--dd-size-companion: var(--dd-size-river-companion-fill);
	}

	/* On a strip of paper of the photo: the empty stars are seen on any ground. */
	.stars-zone {
		position: relative;
		padding: var(--dd-space-xs) var(--dd-space-md);
		border-radius: var(--dd-radius-pill);
		background-color: var(--dd-color-surface-raised);
	}

	/* A souvenir photo: a white frame, a little askew, with the day of the play. */
	.photo {
		display: grid;
		justify-items: center;
		gap: var(--dd-space-xs);
		margin: 0;
		padding: var(--dd-space-md) var(--dd-space-md) var(--dd-space-sm);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		box-shadow: var(--dd-shadow-md);
		rotate: -2deg;
	}

	.date {
		color: var(--dd-color-text-secondary);
		font-size: var(--dd-font-size-lg);
		font-weight: var(--dd-font-weight-bold);
	}

	.details {
		display: grid;
		flex: 1 1 var(--dd-size-panel-max);
		gap: var(--dd-space-sm);
		justify-items: center;
		max-inline-size: var(--dd-size-panel-max);
	}

	/* « Écouter » beside what it says, once recorded: the step keeps its height on a laptop. */
	.said {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--dd-space-sm) var(--dd-space-md);
	}

	.sentence {
		text-wrap: balance;
		font-size: var(--dd-font-size-lg);
		font-weight: var(--dd-font-weight-bold);
	}

	.facts {
		display: grid;
		gap: var(--dd-space-xs);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.facts li:first-child {
		font-weight: var(--dd-font-weight-bold);
	}

	.tour {
		color: var(--dd-color-text-secondary);
	}

	.warning {
		color: var(--dd-color-error-text);
		font-weight: var(--dd-font-weight-bold);
	}

	.break {
		color: var(--dd-color-text-secondary);
	}

	.break strong {
		color: var(--dd-color-text-primary);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--dd-space-md);
	}

	/* A key named on the replay is drawn as a key, like on the keyboard. */
	.key {
		display: inline-block;
		min-inline-size: calc(var(--dd-font-size-lg) * 1.4);
		padding: 0 var(--dd-space-xs);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: currentColor;
		border-radius: var(--dd-radius-sm);
		font-family: inherit;
		font-size: inherit;
		text-align: center;
	}
</style>
