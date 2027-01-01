<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { resolve } from '$app/paths';
	import { parseVoiceConfig } from '$lib/audio/voice-config';
	import {
		SPOKEN_MESSAGE_GROUPS,
		spokenMessages,
		type SpokenMessageGroupId
	} from '$lib/audio/voice-messages';
	import { loadVoiceManifest } from '$lib/audio/voice-player';
	import { VOICE_CREDIT_MAX_LENGTH } from '$lib/audio/voice-recordings';
	import { processTake } from '$lib/audio/voice-signal';
	import {
		inRecordingOrder,
		LOOK_REMINDER_ID,
		parseVoiceOrigin,
		voiceLocale,
		voiceTexts,
		type VoiceTextKind
	} from '$lib/audio/voice-texts';
	import { parseProgression } from '$lib/engine/progression/definition';
	import { LOOK_REMINDERS } from '$lib/games/shared/look-reminders';
	import { m } from '$lib/paraglide/messages.js';
	import { getLocale } from '$lib/paraglide/runtime.js';
	import Button from '$lib/ui/components/Button.svelte';
	import { isOne } from '$lib/ui/plural';
	import configData from '../../../../content/common/voice.json';
	import progressionData from '../../../../content/fr/progression/azerty-decouverte.json';
	// Only the messages the voice says (`npm run generate`), the same `tools/voice/import.js` reads:
	// the whole file would put the texts of the internal trial pages in the published code.
	import messagesData from '$lib/generated/spoken-messages.fr.json';
	import { STORY } from '../../jouer/story';
	import { buildVoiceArchive, recordedTexts } from './archive';
	import {
		decodeRecording,
		explainMicrophoneError,
		findSupportProblem,
		isLasting,
		readMicrophoneSupport,
		startRecording,
		type ActiveRecording,
		type MicrophoneProblem
	} from './microphone';
	import {
		firstMissingIndex,
		isPublished,
		positionOf,
		publishedKeys,
		recordingProgress,
		textState,
		textsToGoThrough,
		type PublishedKeys,
		type TextState
	} from './recording-list';
	import {
		createIndexedDbTakeStore,
		createMemoryTakeStore,
		type Take,
		type TakeStore
	} from './take-store';

	type Phase = 'idle' | 'starting' | 'recording' | 'processing';
	type ExportIssue = 'consent' | 'take';

	const config = parseVoiceConfig(configData);
	const progression = parseProgression(progressionData);
	// The story of the shipped progression; its openings and endings come first (ADR-042), the
	// messages of the interface after the lines of the lessons (audit P-12).
	const texts = inRecordingOrder(
		voiceTexts(
			progression,
			STORY.progressionId === progression.id ? STORY : undefined,
			LOOK_REMINDERS.map((reminder) => ({ id: LOOK_REMINDER_ID, text: reminder() })),
			spokenMessages(messagesData)
		)
	);
	const MESSAGE_PLACES: Readonly<Record<SpokenMessageGroupId, () => string>> = {
		'game.dialogue': m.dev_voix_message_dialogue,
		'play.result': m.dev_voix_message_result,
		'play.help': m.dev_voix_message_help,
		'play.break': m.dev_voix_message_break,
		'play.check': m.dev_voix_message_check,
		'game.caps-lock': m.dev_voix_message_caps_lock,
		'game.hidden-word': m.dev_voix_message_hidden_word,
		'play.intro': m.dev_voix_message_intro,
		'play.hideout': m.dev_voix_message_hideout,
		'play.journey': m.dev_voix_message_journey
	};
	const titles = new Map([
		...progression.worlds.flatMap((world): [string, string][] => [
			[world.id, world.title],
			...world.lessons.map((lesson): [string, string] => [lesson.id, lesson.title])
		]),
		[LOOK_REMINDER_ID, m.dev_voix_reminder_look()],
		...SPOKEN_MESSAGE_GROUPS.map((group): [string, string] => [
			group.id,
			MESSAGE_PLACES[group.id]()
		])
	]);

	const MS_PER_SECOND = 1000;
	const REVOKE_DELAY_MS = 10_000;
	const MARKS: Readonly<Record<TextState, string>> = { missing: '○', online: '●', recorded: '✓' };
	const RECORD_BUTTON_ID = 'voix-record';
	const CLEAR_BUTTON_ID = 'voix-clear';
	const CANCEL_CLEAR_BUTTON_ID = 'voix-clear-cancel';
	const ORIGIN_LABELS: Readonly<Record<VoiceTextKind, (params: { title: string }) => string>> = {
		intro: m.dev_voix_origin_intro,
		'intro-pc': m.dev_voix_origin_intro_pc,
		'intro-mac': m.dev_voix_origin_intro_mac,
		step: m.dev_voix_origin_step,
		opening: m.dev_voix_origin_opening,
		line: m.dev_voix_origin_line,
		ending: m.dev_voix_origin_ending,
		reminder: m.dev_voix_origin_reminder,
		message: m.dev_voix_origin_message
	};
	const PROBLEM_MESSAGES: Readonly<Record<MicrophoneProblem, () => string>> = {
		insecure: m.dev_voix_problem_insecure,
		unsupported: m.dev_voix_problem_unsupported,
		denied: m.dev_voix_problem_denied,
		missing: m.dev_voix_problem_missing,
		failed: m.dev_voix_problem_failed
	};
	const EXPORT_ISSUE_MESSAGES: Readonly<Record<ExportIssue, () => string>> = {
		consent: m.dev_voix_export_need_consent,
		take: m.dev_voix_export_need_take
	};

	let ready = $state(false);
	let position = $state(0);
	let takes = $state.raw<ReadonlyMap<string, Take>>(new Map());
	/** `undefined` while the manifest of the published voice is being read. */
	let published = $state.raw<PublishedKeys | undefined>(undefined);
	let showPublished = $state(false);
	let phase = $state<Phase>('idle');
	let playing = $state(false);
	let notice = $state('');
	let problem = $state<MicrophoneProblem | null>(null);
	let storageNotice = $state('');
	let credit = $state('');
	let consent = $state(false);
	let exportIssue = $state<ExportIssue | null>(null);
	let exportedName = $state('');
	let exportError = $state('');
	let confirmingClear = $state(false);
	let clearNotice = $state('');
	let clearError = $state(false);

	let store: TakeStore | undefined;
	let recording: ActiveRecording | undefined;
	let recordingKey = '';
	let autoStop: ReturnType<typeof setTimeout> | undefined;
	let playback: { audio: HTMLAudioElement; url: string } | undefined;

	/** The texts the buttons go through: by default, those without a published voice. */
	const list = $derived(textsToGoThrough(texts, published ?? null, showPublished));
	const current = $derived(list[position]);
	const currentTake = $derived(current ? takes.get(current.key) : undefined);
	const currentOnline = $derived(current !== undefined && isPublished(current, published ?? null));
	const currentState = $derived<TextState>(
		current ? textState(current, takes, published ?? null) : 'missing'
	);
	const progress = $derived(recordingProgress(list, takes, published ?? null));
	const publishedCount = $derived(
		texts.filter((text) => isPublished(text, published ?? null)).length
	);
	/** Every take of this browser goes in the archive, a text already online included. */
	const taken = $derived(recordedTexts(texts, takes).length);
	const firstMissing = $derived(firstMissingIndex(list, takes, published ?? null));
	const isIdle = $derived(phase === 'idle');
	const canRecord = $derived(ready && !isLasting(problem));
	const recordLabel = $derived(
		phase === 'recording' || phase === 'processing'
			? m.dev_voix_record_stop()
			: currentTake
				? m.dev_voix_record_again()
				: m.dev_voix_record()
	);

	function formatDuration(durationMs: number): string {
		return new Intl.NumberFormat(getLocale(), {
			style: 'unit',
			unit: 'second',
			unitDisplay: 'long',
			maximumFractionDigits: 1
		}).format(durationMs / MS_PER_SECOND);
	}

	function originLabel(origin: string): string {
		const parsed = parseVoiceOrigin(origin);
		const title = parsed ? titles.get(parsed.id) : undefined;
		return parsed && title !== undefined ? ORIGIN_LABELS[parsed.kind]({ title }) : origin;
	}

	function stopPlayback() {
		if (!playback) return;
		playback.audio.pause();
		URL.revokeObjectURL(playback.url);
		playback = undefined;
		playing = false;
	}

	function togglePlayback() {
		if (playing) {
			stopPlayback();
			notice = '';
			return;
		}
		if (!currentTake || !isIdle) return;
		const url = URL.createObjectURL(new Blob([currentTake.wav], { type: 'audio/wav' }));
		const audio = new Audio(url);
		playback = { audio, url };
		playing = true;
		notice = m.dev_voix_status_playing();
		const finish = () => {
			if (playback?.audio !== audio) return;
			stopPlayback();
			notice = '';
		};
		audio.addEventListener('ended', finish);
		audio.addEventListener('error', finish);
		audio.play().catch(finish);
	}

	async function beginRecording() {
		if (!current) return;
		stopPlayback();
		problem = null;
		storageNotice = '';
		phase = 'starting';
		notice = m.dev_voix_status_starting();
		try {
			recording = await startRecording();
		} catch (error) {
			problem = explainMicrophoneError(error);
			notice = '';
			phase = 'idle';
			return;
		}
		recordingKey = current.key;
		phase = 'recording';
		notice = m.dev_voix_status_recording();
		autoStop = setTimeout(() => void finishRecording(), config.maxTakeSeconds * MS_PER_SECOND);
	}

	async function finishRecording() {
		const active = recording;
		if (!active || phase !== 'recording') return;
		clearTimeout(autoStop);
		recording = undefined;
		phase = 'processing';
		notice = m.dev_voix_status_processing();
		try {
			const decoded = await decodeRecording(await active.stop());
			const processed = processTake(decoded.channels, decoded.sampleRate, config);
			if (processed === null) {
				notice = m.dev_voix_status_silent();
			} else {
				await keepTake({
					key: recordingKey,
					wav: processed.wav,
					durationMs: processed.durationMs,
					recordedAt: new Date().toISOString()
				});
				notice = m.dev_voix_status_saved({ duration: formatDuration(processed.durationMs) });
			}
		} catch {
			problem = 'failed';
			notice = '';
		} finally {
			phase = 'idle';
		}
	}

	/** A take that the browser cannot store is still kept for this visit: it can be exported. */
	async function keepTake(take: Take) {
		takes = new Map([...takes, [take.key, take]]);
		exportIssue = null;
		try {
			await store?.save(take);
		} catch {
			storageNotice = m.dev_voix_storage_failed();
		}
	}

	function toggleRecording() {
		if (phase === 'recording') void finishRecording();
		else if (phase === 'idle' && canRecord) void beginRecording();
	}

	function goTo(target: number) {
		if (!isIdle || target < 0 || target >= list.length) return;
		stopPlayback();
		notice = '';
		position = target;
	}

	/** The list grows or shrinks around the text on screen: it stays there, or on the next one listed. */
	function changeShowPublished(event: Event & { currentTarget: HTMLInputElement }) {
		const shown = current?.key;
		showPublished = event.currentTarget.checked;
		position = positionOf(list, texts, shown);
		if (current?.key !== shown) {
			stopPlayback();
			notice = '';
		}
	}

	function download(bytes: Uint8Array<ArrayBuffer>, fileName: string) {
		const url = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = fileName;
		document.body.append(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
	}

	function exportArchive() {
		exportedName = '';
		exportError = '';
		exportIssue = !consent ? 'consent' : taken === 0 ? 'take' : null;
		if (exportIssue !== null) return;
		try {
			const archive = buildVoiceArchive({
				texts,
				takes,
				locale: voiceLocale(progression),
				credit,
				exportedAt: new Date(),
				sampleRate: config.sampleRate
			});
			download(archive.bytes, archive.fileName);
			exportedName = archive.fileName;
		} catch (error) {
			exportError = error instanceof Error ? error.message : String(error);
		}
	}

	/** Buttons come and go with the question: the focus follows, so the keyboard is never left nowhere. */
	async function focusButton(id: string) {
		await tick();
		document.getElementById(id)?.focus();
	}

	function askToClear() {
		clearNotice = '';
		clearError = false;
		confirmingClear = true;
		void focusButton(CANCEL_CLEAR_BUTTON_ID);
	}

	function cancelClear() {
		confirmingClear = false;
		void focusButton(CLEAR_BUTTON_ID);
	}

	async function clearEverything() {
		stopPlayback();
		try {
			await store?.clear();
			takes = new Map();
			position = 0;
			notice = '';
			clearNotice = m.dev_voix_clear_done();
		} catch {
			clearError = true;
		}
		confirmingClear = false;
		// Once everything is erased the erase button is off: the next thing to do is to record.
		void focusButton(takes.size === 0 ? RECORD_BUTTON_ID : CLEAR_BUTTON_ID);
	}

	onMount(() => {
		let left = false;
		problem = findSupportProblem(readMicrophoneSupport());
		// Read as the game reads it, through the site (and its offline copy): `null` when it cannot be.
		const manifest = loadVoiceManifest(
			fetch,
			`${resolve('/')}voice/${voiceLocale(progression)}/`
		).catch(() => null);
		void (async () => {
			let opened: TakeStore;
			let kept: readonly Take[];
			try {
				opened = createIndexedDbTakeStore();
				kept = await opened.list();
			} catch {
				opened = createMemoryTakeStore();
				kept = [];
				storageNotice = m.dev_voix_storage_volatile();
			}
			const found = await manifest;
			if (left) {
				opened.close();
				return;
			}
			store = opened;
			takes = new Map(kept.map((take) => [take.key, take]));
			published = publishedKeys(found);
			position = Math.max(0, firstMissing);
			ready = true;
		})();
		return () => {
			left = true;
			clearTimeout(autoStop);
			recording?.cancel();
			stopPlayback();
			store?.close();
		};
	});
</script>

<svelte:head>
	<title>{m.dev_voix_title()}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main data-ready={ready}>
	<header>
		<h1>{m.dev_voix_title()}</h1>
		<p>{m.dev_voix_intro()}</p>
		<p class="hint">{m.dev_voix_tip()}</p>
		<p class="hint">{m.dev_voix_privacy_note()}</p>
	</header>

	<section class="recorder" aria-labelledby={current ? 'voix-text-heading' : undefined}>
		{#if current}
			<div class="card" data-phase={phase} aria-live="polite" aria-atomic="true">
				<h2 id="voix-text-heading">
					{m.dev_voix_position({ position: position + 1, total: list.length })}
				</h2>
				<p class="origin">{originLabel(current.origin)}</p>
				{#if current.fallback}
					<p class="origin" data-testid="voice-fallback">{m.dev_voix_fallback_note()}</p>
				{/if}
				<p class="text" lang={progression.locale} data-testid="voice-text">{current.text}</p>
				<p
					class="take"
					data-testid="take-status"
					data-recorded={currentTake !== undefined}
					data-state={currentState}
				>
					<span aria-hidden="true">{MARKS[currentState]}</span>
					{#if currentTake}
						{(currentOnline ? m.dev_voix_take_done_online : m.dev_voix_take_done)({
							duration: formatDuration(currentTake.durationMs)
						})}
					{:else if currentOnline}
						{m.dev_voix_take_online()}
					{:else}
						{m.dev_voix_take_none()}
					{/if}
				</p>
			</div>

			<p class="status" role="status" data-testid="recorder-status">{notice}</p>
			{#if problem}
				<p class="problem" role="alert" data-testid="microphone-problem">
					{PROBLEM_MESSAGES[problem]()}
				</p>
			{/if}
			{#if storageNotice}
				<p class="problem" role="alert">{storageNotice}</p>
			{/if}

			<div class="actions">
				<Button
					id={RECORD_BUTTON_ID}
					size="lg"
					disabled={!canRecord}
					aria-disabled={phase === 'starting' || phase === 'processing'}
					data-testid="record-button"
					onclick={toggleRecording}
				>
					{recordLabel}
				</Button>
				<Button
					variant="secondary"
					disabled={!currentTake || !isIdle}
					data-testid="replay-button"
					onclick={togglePlayback}
				>
					{playing ? m.dev_voix_replay_stop() : m.dev_voix_replay()}
				</Button>
			</div>

			<nav class="actions" aria-label={m.dev_voix_moves_label()}>
				<Button
					variant="secondary"
					disabled={!isIdle || position === 0}
					onclick={() => goTo(position - 1)}
				>
					{m.dev_voix_previous()}
				</Button>
				<Button
					variant="secondary"
					disabled={!isIdle || position === list.length - 1}
					onclick={() => goTo(position + 1)}
				>
					{m.dev_voix_next()}
				</Button>
				<Button
					variant="quiet"
					disabled={!isIdle || firstMissing < 0 || firstMissing === position}
					onclick={() => goTo(firstMissing)}
				>
					{m.dev_voix_first_missing()}
				</Button>
			</nav>
		{/if}

		<p data-testid="voice-progress">
			{#if progress.total === 0}
				{m.dev_voix_all_published()}
			{:else}
				{m.dev_voix_progress({ recorded: progress.recorded, total: progress.total })}
				{#if progress.remaining === 0}
					{m.dev_voix_remaining_none()}
				{:else if isOne(progress.remaining)}
					{m.dev_voix_remaining_one({ count: progress.remaining })}
				{:else}
					{m.dev_voix_remaining_other({ count: progress.remaining })}
				{/if}
			{/if}
		</p>

		{#if published}
			<label class="check">
				<input
					type="checkbox"
					checked={showPublished}
					disabled={!isIdle}
					aria-describedby="voix-published-hint"
					data-testid="show-published"
					onchange={changeShowPublished}
				/>
				<span>{m.dev_voix_show_published()}</span>
			</label>
			<p id="voix-published-hint" class="hint">
				{isOne(publishedCount)
					? m.dev_voix_published_one({ count: publishedCount })
					: m.dev_voix_published_other({ count: publishedCount })}
			</p>
		{:else if published === null}
			<p class="hint" data-testid="voice-published-unknown">{m.dev_voix_published_unknown()}</p>
		{/if}
	</section>

	<section aria-labelledby="voix-export-heading">
		<h2 id="voix-export-heading">{m.dev_voix_export_heading()}</h2>
		<label class="field">
			<span>{m.dev_voix_credit_label()}</span>
			<input
				type="text"
				autocomplete="off"
				maxlength={VOICE_CREDIT_MAX_LENGTH}
				aria-describedby="voix-credit-hint"
				bind:value={credit}
			/>
		</label>
		<p id="voix-credit-hint" class="hint">{m.dev_voix_credit_hint()}</p>
		<label class="check">
			<input
				type="checkbox"
				aria-invalid={exportIssue === 'consent'}
				aria-describedby={exportIssue === 'consent' ? 'voix-export-issue' : undefined}
				bind:checked={consent}
				onchange={() => (exportIssue = null)}
			/>
			<span>{m.dev_voix_consent_label()}</span>
		</label>
		<Button data-testid="export-button" onclick={exportArchive}>
			{m.dev_voix_export_button()}
		</Button>
		{#if exportIssue}
			<p id="voix-export-issue" class="problem" role="alert">
				{EXPORT_ISSUE_MESSAGES[exportIssue]()}
			</p>
		{/if}
		{#if exportError}
			<p class="problem" role="alert">{m.dev_voix_export_error({ detail: exportError })}</p>
		{/if}
		<p role="status">
			{#if exportedName}
				{m.dev_voix_export_done({ filename: exportedName })}
			{/if}
		</p>
		<p class="hint">{m.dev_voix_export_hint()}</p>
	</section>

	<section aria-labelledby="voix-clear-heading">
		<h2 id="voix-clear-heading">{m.dev_voix_clear_heading()}</h2>
		<p class="hint">{m.dev_voix_clear_hint()}</p>
		{#if confirmingClear}
			<div class="question" role="group" aria-labelledby="voix-clear-question">
				<p id="voix-clear-question">
					{isOne(takes.size)
						? m.dev_voix_clear_question_one({ count: takes.size })
						: m.dev_voix_clear_question_other({ count: takes.size })}
				</p>
				<div class="actions">
					<Button variant="secondary" id={CANCEL_CLEAR_BUTTON_ID} onclick={cancelClear}>
						{m.dev_voix_clear_cancel()}
					</Button>
					<Button variant="secondary" onclick={clearEverything}>
						{m.dev_voix_clear_confirm()}
					</Button>
				</div>
			</div>
		{:else}
			<Button
				variant="secondary"
				disabled={takes.size === 0 || !isIdle}
				id={CLEAR_BUTTON_ID}
				onclick={askToClear}
			>
				{m.dev_voix_clear_button()}
			</Button>
		{/if}
		<p role="status">{clearNotice}</p>
		{#if clearError}
			<p class="problem" role="alert">{m.dev_voix_clear_error()}</p>
		{/if}
	</section>
</main>

<style>
	main {
		display: grid;
		gap: var(--dd-space-2xl);
		max-inline-size: var(--dd-size-content-max);
		margin: auto;
		padding: var(--dd-space-lg);
	}

	header,
	section,
	.question {
		display: grid;
		gap: var(--dd-space-md);
		align-content: start;
	}

	h1 {
		font-size: var(--dd-font-size-3xl);
	}

	h2 {
		font-size: var(--dd-font-size-lg);
	}

	.hint,
	.origin {
		color: var(--dd-color-text-secondary);
	}

	.card {
		display: grid;
		gap: var(--dd-space-md);
		padding: var(--dd-space-lg);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-surface-raised);
	}

	/* A dashed frame while the microphone is open: the state is not told by color alone. */
	.card[data-phase='recording'] {
		border-style: dashed;
		border-color: var(--dd-color-accent-base);
	}

	.text {
		font-size: var(--dd-font-size-xl);
		font-weight: var(--dd-font-weight-medium);
		line-height: var(--dd-line-height-relaxed);
	}

	.take,
	.status {
		font-weight: var(--dd-font-weight-bold);
	}

	.status {
		min-block-size: var(--dd-size-touch-target-min);
	}

	.problem {
		padding: var(--dd-space-md);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-error-surface);
		color: var(--dd-color-error-text);
		font-weight: var(--dd-font-weight-bold);
	}

	.actions {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(var(--dd-size-control-min), 1fr));
		gap: var(--dd-space-md);
	}

	.field {
		display: grid;
		gap: var(--dd-space-xs);
		font-weight: var(--dd-font-weight-bold);
	}

	.field input {
		min-block-size: var(--dd-size-touch-target-min);
		padding: var(--dd-space-xs) var(--dd-space-md);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		color: var(--dd-color-text-primary);
		font-family: inherit;
		font-size: var(--dd-font-size-base);
		font-weight: var(--dd-font-weight-regular);
	}

	.check {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: var(--dd-space-md);
		align-items: start;
	}

	.check input {
		inline-size: var(--dd-size-touch-target-min);
		block-size: var(--dd-size-touch-target-min);
		margin: 0;
	}
</style>
