<!--
	« Le petit mot libre »: a beginning is given, the child goes on as it likes. Nothing is expected, so
	nothing is judged; what is written lives in this component alone and is gone with it: never in the
	profile, nor in the storage, nor in a log.
-->
<script lang="ts">
	import { parseNoteBank } from '$lib/engine/free-note';
	import { m } from '$lib/paraglide/messages.js';
	import Button from '$lib/ui/components/Button.svelte';
	import Companion from '$lib/ui/components/Companion.svelte';
	import ScreenFrame from '$lib/ui/components/ScreenFrame.svelte';
	import { focusOnMount } from '$lib/ui/focus';
	import { CAPTURE_FIELD_ATTRIBUTES } from '$lib/ui/keyboard-capture/capture';
	import noteData from '../../../content/fr/free-notes/base.json';

	interface Props {
		/** Which beginning comes first; the next ones follow in their order. */
		rank: number;
		/** Calm motion: the letter stays beside the companion. */
		still: boolean;
		onback: () => void;
	}

	const FIELD_ID = 'free-note';
	const NOTICE_ID = 'free-note-notice';
	const LINES = 3;
	const { starters } = parseNoteBank(noteData);

	let { rank, still, onback }: Props = $props();

	let turn = $state(0);
	let text = $state('');
	let ideasShown = $state(false);
	let sent = $state(false);
	let field: HTMLTextAreaElement | undefined = $state();

	const starter = $derived(starters[(rank + turn) % starters.length]);

	function another() {
		turn += 1;
		ideasShown = false;
		field?.focus();
	}

	function finish() {
		// Nothing written: there is no letter to send, and nothing to explain.
		if (text.trim() === '') onback();
		else sent = true;
	}

	function startAgain() {
		text = '';
		sent = false;
		another();
	}

	/** Escape leaves the screen: not by accident in the middle of a word, which would be lost. */
	function keepText(event: KeyboardEvent) {
		if (event.key === 'Escape' && text.trim() !== '') event.preventDefault();
	}
</script>

{#if sent}
	<ScreenFrame
		title={m.play_note_thanks()}
		wide
		compact
		back={{ label: m.play_note_back(), onclick: onback }}
	>
		<div class="sending" data-still={still || undefined}>
			<Companion mood="cheer" />
			<svg class="letter" viewBox="0 0 96 48" focusable="false" aria-hidden="true">
				<path class="wing" d="M28 26C14 24 6 14 4 4c12 2 22 8 28 16Z" />
				<path class="wing" d="M68 26c14-2 22-12 24-22-12 2-22 8-28 16Z" />
				<rect class="paper" x="24" y="14" width="48" height="30" rx="3" />
				<path class="fold" d="M24 16l24 17 24-17" />
			</svg>
		</div>
		<p class="sheet" data-note-sheet>{starter?.start} {text.trim()}</p>
		<p>{m.play_note_gone()}</p>
		<Button variant="secondary" onclick={startAgain}>{m.play_note_again()}</Button>
	</ScreenFrame>
{:else}
	<ScreenFrame
		title={m.play_note_title()}
		focusHeading={false}
		wide
		compact
		back={{ label: m.play_note_back(), onclick: onback }}
	>
		<p id={NOTICE_ID} class="notice">{m.play_note_notice()}</p>
		<div class="writing">
			<label for={FIELD_ID} class="start"
				>{m.play_note_start({ start: starter?.start ?? '' })}</label
			>
			<textarea
				id={FIELD_ID}
				bind:this={field}
				bind:value={text}
				rows={LINES}
				aria-describedby={NOTICE_ID}
				{...CAPTURE_FIELD_ATTRIBUTES}
				data-gramm="false"
				onkeydown={keepText}
				{@attach focusOnMount}></textarea>
		</div>
		<div class="help">
			<Button
				variant="secondary"
				aria-expanded={ideasShown}
				aria-controls="free-note-ideas"
				onclick={() => (ideasShown = !ideasShown)}>{m.play_note_ideas()}</Button
			>
			<Button variant="secondary" onclick={another}>{m.play_note_other()}</Button>
			<Button onclick={finish}>{m.play_note_finish()}</Button>
		</div>
		<ul id="free-note-ideas" class="ideas" hidden={!ideasShown} data-note-ideas>
			{#each starter?.ideas ?? [] as idea (idea)}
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
		gap: var(--dd-space-sm);
		inline-size: 100%;
		text-align: start;
	}

	.start {
		font-size: var(--dd-font-size-xl);
		font-weight: var(--dd-font-weight-bold);
	}

	/* Large and spaced as the settings of the child ask; small enough for a sentence to fit a line. */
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

	.help {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--dd-space-md);
	}

	.ideas {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--dd-space-sm);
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

	.sending {
		position: relative;
		display: flex;
		justify-content: center;
		inline-size: 100%;
		/* The letter leaves over the side: the page never scrolls for it. */
		overflow: clip visible;
	}

	/* From the hands of the companion, who stays in the middle once it has left. */
	.letter {
		position: absolute;
		inset-block-end: 0;
		translate: 75% 0;
		inline-size: var(--dd-size-note-letter);
		block-size: auto;
		overflow: visible;
		animation-name: fly-away, vanish;
		animation-duration: var(--dd-duration-scene);
		animation-timing-function: var(--dd-easing-exit);
		animation-delay: var(--dd-duration-reward-delay);
		animation-fill-mode: both;
	}

	.sending[data-still] .letter {
		animation-name: none;
	}

	.paper,
	.wing {
		fill: var(--dd-color-surface-raised);
		stroke: var(--dd-color-border-strong);
		stroke-width: 2;
		stroke-linejoin: round;
	}

	.fold {
		fill: transparent;
		stroke: var(--dd-color-accent-base);
		stroke-width: 2;
	}

	.sheet {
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

	/* Up and away: the letter is gone at the end, as the words of the child will be. */
	@keyframes fly-away {
		0% {
			translate: 75% 0;
			rotate: 0deg;
		}

		30% {
			translate: 90% -30%;
			rotate: -8deg;
		}

		100% {
			translate: 230% -140%;
			rotate: 6deg;
		}
	}

	@keyframes vanish {
		to {
			opacity: 0;
		}
	}
</style>
