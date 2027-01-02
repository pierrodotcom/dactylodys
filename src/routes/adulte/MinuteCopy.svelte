<!--
	One minute of copying at the keyboard, started by the adult: the same task as the one by hand, so
	that the two compare. No clock on the screen, no keyboard drawn, no reward: the text stops by
	itself, and the child gives the keyboard back before any figure is shown.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { toGraphemes } from '$lib/engine/graphemes';
	import { readMinute, type MinuteReading, type MinuteText } from '$lib/engine/minute-copy';
	import { applyKeystroke, createSession, isComplete } from '$lib/engine/session';
	import type { ErrorPolicy, SessionState } from '$lib/engine/types';
	import { createInputNormalizer } from '$lib/keyboard/input-adapter';
	import type { RawInputEvent } from '$lib/keyboard/types';
	import { m } from '$lib/paraglide/messages.js';
	import { borrowSettings } from '$lib/state/apply-settings';
	import type { Settings } from '$lib/state/types';
	import Button from '$lib/ui/components/Button.svelte';
	import ScreenFrame from '$lib/ui/components/ScreenFrame.svelte';
	import TargetText from '$lib/ui/components/TargetText.svelte';
	import KeyboardCaptureField from '$lib/ui/keyboard-capture/KeyboardCaptureField.svelte';
	import { keepTyping } from '$lib/ui/keyboard-capture/typing-focus';
	import type { Formatters } from './format';

	interface Props {
		text: MinuteText;
		/** Of the child: the size and the spacing of the text, as in the games. */
		settings: Settings;
		errorPolicy: ErrorPolicy;
		/** How long the copy lasts, from the first key. */
		seconds: number;
		/** Words a minute by hand, `null` before the first measure. */
		hand: number | null;
		format: Formatters;
		/** Keeps the measure; `false` when the device refused to store it. */
		onkeep: (reading: MinuteReading) => Promise<boolean>;
		onback: () => void;
	}

	type Step = 'ready' | 'typing' | 'done' | 'result';

	let { text, settings, errorPolicy, seconds, hand, format, onkeep, onback }: Props = $props();

	const FIELD_ID = 'minute-input';
	const NOTE_ID = 'minute-note';
	const ONE_DECIMAL = 1;
	const WHOLE = 0;
	const MS_PER_SECOND = 1000;

	const normalizer = createInputNormalizer();
	const limitMs = $derived(seconds * MS_PER_SECOND);

	let step = $state<Step>('ready');
	let left = $state(false);
	let failed = $state(false);
	let session = $state.raw<SessionState | null>(null);
	let reading = $state.raw<MinuteReading | null>(null);
	let field: KeyboardCaptureField | undefined = $state();

	const back = $derived({ label: m.adult_minute_back(), onclick: onback });
	const lastRecord = $derived(session?.records.at(-1));
	const errorIndex = $derived(
		lastRecord !== undefined && !lastRecord.correct && lastRecord.kind !== 'backspace'
			? lastRecord.targetIndex
			: null
	);

	onMount(() => borrowSettings(settings, document.documentElement));

	function start() {
		normalizer.reset();
		session = createSession(text.text, { errorPolicy });
		reading = null;
		left = false;
		failed = false;
		step = 'typing';
	}

	function finish() {
		if (step !== 'typing' || session === null) return;
		reading = readMinute(session, limitMs);
		step = 'done';
	}

	function onRawEvent(event: RawInputEvent) {
		for (const keystroke of normalizer.push(event)) {
			if (step !== 'typing' || session === null) return;
			const { startedAt } = session;
			// The timer may come late: a key after the minute is not part of it.
			if (startedAt !== null && keystroke.timestamp - startedAt > limitMs) return finish();
			session = applyKeystroke(session, keystroke).state;
			if (isComplete(session)) return finish();
		}
	}

	const started = $derived(session !== null && session.startedAt !== null);

	$effect(() => {
		if (step !== 'typing' || !started) return;
		const timer = setTimeout(finish, limitMs);
		return () => clearTimeout(timer);
	});

	$effect(() => {
		if (step === 'typing') field?.focus();
	});

	/** A page left in the middle of the minute measures nothing. */
	function onVisibilityChange() {
		if (document.visibilityState !== 'hidden' || step !== 'typing') return;
		left = true;
		step = 'ready';
	}

	function onKeydown(event: KeyboardEvent) {
		if (step === 'typing') keepTyping(event, FIELD_ID, field, undefined);
	}

	async function keep() {
		if (reading === null) return;
		failed = false;
		failed = !(await onkeep(reading));
	}
</script>

<svelte:window onkeydown={onKeydown} />
<svelte:document onvisibilitychange={onVisibilityChange} />

{#if step === 'ready'}
	<ScreenFrame title={m.adult_minute_title()} {back} wide compact>
		<div class="page" data-minute="ready">
			{#if left}
				<p class="strong" role="status">{m.adult_minute_hidden()}</p>
			{/if}
			<ol>
				<li>{m.adult_minute_step_1()}</li>
				<li>{m.adult_minute_step_2()}</li>
				<li>{m.adult_minute_step_3()}</li>
			</ol>
			<section aria-labelledby="minute-text">
				<h2 id="minute-text">{m.adult_minute_text_label()}</h2>
				<p class="sheet" data-minute-text>{text.text}</p>
			</section>
			<Button onclick={start} data-minute-start>{m.adult_minute_start()}</Button>
		</div>
	</ScreenFrame>
{:else if step === 'typing' && session}
	<ScreenFrame title={m.adult_minute_typing_title()} {back} focusHeading={false} roomy compact>
		<p id={NOTE_ID}>{m.adult_minute_typing_note()}</p>
		<div class="copy" data-minute="typing">
			<TargetText
				graphemes={toGraphemes(text.text)}
				position={session.position}
				pending={session.pending}
				{errorIndex}
				lines={2}
			/>
		</div>
		<div class="field">
			<label for={FIELD_ID}>{m.adult_minute_field()}</label>
			<KeyboardCaptureField
				bind:this={field}
				id={FIELD_ID}
				describedby={NOTE_ID}
				rows={2}
				onevent={onRawEvent}
			/>
		</div>
	</ScreenFrame>
{:else if step === 'done'}
	<ScreenFrame title={m.adult_minute_done_title()} {back}>
		<!-- The title takes the focus, not the button: the child may still be typing. -->
		<p class="strong" data-minute="done">{m.adult_minute_done_note()}</p>
		<Button variant="secondary" onclick={() => (step = 'result')} data-minute-see
			>{m.adult_minute_see()}</Button
		>
	</ScreenFrame>
{:else}
	<ScreenFrame title={m.adult_minute_result_title()} {back}>
		<div class="page" data-minute="result">
			{#if reading}
				<p class="strong" data-minute-result>
					{m.adult_minute_result({
						speed: format.number(reading.wordsPerMinute, ONE_DECIMAL),
						accuracy: format.number(reading.accuracy, WHOLE)
					})}
				</p>
				{#if hand !== null}
					<p>{m.adult_minute_result_hand({ speed: format.number(hand, ONE_DECIMAL) })}</p>
				{/if}
				<p class="note">{m.adult_minute_result_note()}</p>
			{:else}
				<p class="strong">{m.adult_minute_result_none()}</p>
			{/if}
			<div class="actions">
				{#if reading}
					<Button onclick={keep} data-minute-keep>{m.adult_minute_keep()}</Button>
				{/if}
				<Button variant="secondary" onclick={start}>{m.adult_minute_again()}</Button>
			</div>
			<p role="status">{failed ? m.adult_measure_failed() : ''}</p>
		</div>
	</ScreenFrame>
{/if}

<style>
	.page,
	section,
	ol {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--dd-space-md);
		justify-items: start;
		text-align: start;
	}

	ol {
		gap: var(--dd-space-xs);
		margin: 0;
	}

	h2 {
		font-size: var(--dd-font-size-lg);
	}

	section {
		gap: var(--dd-space-xs);
	}

	.sheet {
		padding: var(--dd-space-md) var(--dd-space-lg);
		border-width: var(--dd-border-width-thin);
		border-style: solid;
		border-color: var(--dd-color-border-subtle);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		font-size: var(--dd-font-size-lg);
		line-height: var(--dd-line-height-relaxed);
	}

	.strong {
		font-size: var(--dd-font-size-lg);
		font-weight: var(--dd-font-weight-bold);
	}

	.note {
		color: var(--dd-color-text-secondary);
	}

	.copy,
	.field {
		inline-size: 100%;
	}

	.field {
		display: grid;
		gap: var(--dd-space-xs);
		text-align: start;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--dd-space-sm);
	}
</style>
