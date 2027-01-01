<!--
	The part of a stop the child writes in its own words: a letter, a list, or sentences to finish.
	Nothing is judged, and nothing is kept: what is written lives in this component alone.
-->
<script lang="ts">
	import type { VoicePlayer } from '$lib/audio/voice-types';
	import { findStop } from '$lib/engine/journey/definition';
	import { planPart, type JourneyChild } from '$lib/engine/journey/plan';
	import type { JourneyState, StopDefinition } from '$lib/engine/journey/types';
	import type { ProgressionDefinition } from '$lib/engine/progression/types';
	import { m } from '$lib/paraglide/messages.js';
	import Button from '$lib/ui/components/Button.svelte';
	import ListenButton from '$lib/ui/components/ListenButton.svelte';
	import ScreenFrame from '$lib/ui/components/ScreenFrame.svelte';
	import { focusOnMount } from '$lib/ui/focus';
	import { CAPTURE_FIELD_ATTRIBUTES } from '$lib/ui/keyboard-capture/capture';
	import type { StopFace } from './flow';
	import type { JourneyRun } from './journey';
	import { JOURNEY } from './journey-data';

	interface Props {
		stop: StopFace;
		journey: JourneyState;
		progression: ProgressionDefinition;
		child: JourneyChild;
		voice: VoicePlayer;
		/** Given once something is written, without a word of it. */
		ondone: (run: JourneyRun) => void;
		onback: () => void;
	}

	let { stop: face, journey, progression, child, voice, ondone, onback }: Props = $props();

	const NOTICE_ID = 'journey-write-notice';
	const IDEAS_ID = 'journey-write-ideas';
	const LINES = { letter: 4, list: 4, sentences: 1 } as const;

	// Chosen once, as the screen opens: another page of the app may store the profile meanwhile.
	// svelte-ignore state_referenced_locally
	const stop = findStop(JOURNEY, face.id) as StopDefinition;
	// svelte-ignore state_referenced_locally
	const plan = planPart(JOURNEY, progression, stop, 'write', journey, child);
	const writing = plan?.gameId === null ? plan : null;
	const form = writing?.part.form ?? 'letter';
	const starts = writing?.prompt.starts ?? [];

	let texts = $state(starts.map(() => ''));
	let ideasShown = $state(false);
	let read = $state(false);

	const written = $derived(texts.some((text) => text.trim() !== ''));

	function finish() {
		// Nothing written: nothing to read again, and the part stays to do.
		if (written) read = true;
		else onback();
	}

	function leave() {
		if (!writing) return;
		ondone({
			stop: face,
			kind: 'write',
			seenId: writing.seenId,
			souvenirId: stop.souvenirId,
			keptCopies: JOURNEY.rules.keptCopies
		});
	}

	/** Escape leaves the screen: not by accident in the middle of a word, which would be lost. */
	function keepText(event: KeyboardEvent) {
		if (event.key === 'Escape' && written) event.preventDefault();
	}
</script>

{#if read}
	<ScreenFrame
		title={m.play_journey_write_thanks()}
		wide
		compact
		back={{ label: m.play_journey_write_back(), onclick: leave }}
	>
		<div class="paper" data-written>
			{#each starts as start, i (start)}
				{#if (texts[i] ?? '').trim() !== ''}
					<p>{start}{form === 'list' ? '\n' : ' '}{(texts[i] ?? '').trim()}</p>
				{/if}
			{/each}
		</div>
		<p>{m.play_journey_write_gone()}</p>
		<Button onclick={leave}>{m.play_journey_write_send()}</Button>
	</ScreenFrame>
{:else}
	<ScreenFrame
		title={stop.parts.write.title}
		focusHeading={false}
		wide
		compact
		back={{ label: m.play_journey_write_back(), onclick: onback }}
	>
		<p id={NOTICE_ID} class="notice">
			{m.play_journey_write_notice()}
			{#if form === 'list'}{m.play_journey_write_list()}{/if}
		</p>
		<div class="writing" data-form={form}>
			{#each starts as start, i (start)}
				<div class="field">
					<div class="start">
						<label for="journey-write-{i}">{start}</label>
						<ListenButton text={start} player={voice} />
					</div>
					<textarea
						id="journey-write-{i}"
						bind:value={texts[i]}
						rows={LINES[form]}
						aria-describedby={NOTICE_ID}
						{...CAPTURE_FIELD_ATTRIBUTES}
						data-gramm="false"
						onkeydown={keepText}
						{@attach i === 0 ? focusOnMount : undefined}></textarea>
				</div>
			{/each}
		</div>
		<div class="help">
			<Button
				variant="secondary"
				aria-expanded={ideasShown}
				aria-controls={IDEAS_ID}
				onclick={() => (ideasShown = !ideasShown)}>{m.play_journey_write_ideas()}</Button
			>
			<Button onclick={finish}>{m.play_journey_write_finish()}</Button>
		</div>
		<ul id={IDEAS_ID} class="ideas" hidden={!ideasShown}>
			{#each writing?.prompt.ideas ?? [] as idea (idea)}
				<li>{idea}</li>
			{/each}
		</ul>
	</ScreenFrame>
{/if}

<style>
	.notice {
		font-size: var(--dd-font-size-lg);
	}

	.writing {
		display: grid;
		gap: var(--dd-space-md);
		inline-size: 100%;
		text-align: start;
	}

	.field {
		display: grid;
		gap: var(--dd-space-xs);
	}

	.start {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--dd-space-md);
		font-size: var(--dd-font-size-xl);
		font-weight: var(--dd-font-weight-bold);
	}

	.writing[data-form='sentences'] .start {
		font-size: var(--dd-font-size-lg);
	}

	textarea {
		display: block;
		inline-size: 100%;
		padding: var(--dd-space-sm) var(--dd-space-md);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		color: var(--dd-color-text-primary);
		font-family: var(--dd-font-family-base);
		font-size: var(--dd-typing-size-answer-current);
		line-height: var(--dd-line-height-base);
		letter-spacing: var(--dd-typing-letter-spacing-current);
		resize: none;
	}

	.help,
	.ideas {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--dd-space-md);
	}

	.ideas {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.ideas[hidden] {
		display: none;
	}

	.ideas li {
		padding: var(--dd-space-sm) var(--dd-space-md);
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-surface-sunken);
	}

	.paper {
		display: grid;
		gap: var(--dd-space-sm);
		max-inline-size: 100%;
		padding: var(--dd-space-md) var(--dd-space-lg);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		font-size: var(--dd-font-size-xl);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		text-align: start;
	}
</style>
