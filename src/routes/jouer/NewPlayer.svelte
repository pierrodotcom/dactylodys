<script lang="ts">
	import { AGE_BANDS } from '$lib/engine/progression/banks';
	import { m } from '$lib/paraglide/messages.js';
	import { MAX_NAME_LENGTH, MIN_NAME_LENGTH } from '$lib/state/profile';
	import type { AgeBand } from '$lib/state/types';
	import Button from '$lib/ui/components/Button.svelte';
	import Companion from '$lib/ui/components/Companion.svelte';
	import ChoiceGroup from '$lib/ui/components/ChoiceGroup.svelte';
	import ScreenFrame from '$lib/ui/components/ScreenFrame.svelte';
	import { readDurationToken } from '$lib/ui/motion';
	import { ageBandOfAnswer, checkPlayerName, UNKNOWN_AGE, type AgeAnswer } from './player';

	interface Props {
		/**
		 * Creates the player, with the age group the child chose, `null` when the child does not
		 * know: the profile keeps its own. `false` when the profile could not be stored.
		 */
		oncreate: (name: string, ageBand: AgeBand | null) => Promise<boolean>;
		onback: () => void;
		/** The nicknames of the players of the device: a new player bears none of them. */
		takenNames: readonly string[];
	}

	let { oncreate, onback, takenNames }: Props = $props();

	const INPUT_ID = 'player-name';
	const ERROR_ID = 'player-name-error';
	const HINT_ID = 'player-name-hint';
	const BUSY_NOTICE_TOKEN = '--dd-duration-busy-notice';

	const AGE_LABELS: Readonly<Record<AgeBand, () => string>> = {
		'8-9': m.play_new_age_8_9,
		'10-12': m.play_new_age_10_12
	};
	const AGE_OPTIONS = [
		...AGE_BANDS.map((band) => ({ value: band, label: AGE_LABELS[band]() })),
		{ value: UNKNOWN_AGE, label: m.play_new_age_unknown() }
	];

	let name = $state('');
	let age = $state<AgeAnswer>(UNKNOWN_AGE);
	let error = $state<'empty' | 'invalid' | 'taken' | 'save' | null>(null);
	/** The player who bears the nickname already, as the player screen shows it. */
	let takenBy = $state('');
	let busy = $state(false);
	/** The creation lasts: said under the button. */
	let slow = $state(false);

	const message = $derived(
		error === 'empty'
			? m.play_new_error_empty()
			: error === 'invalid'
				? m.play_new_error_invalid({ min: MIN_NAME_LENGTH, max: MAX_NAME_LENGTH })
				: error === 'taken'
					? m.play_new_error_taken({ name: takenBy })
					: error === 'save'
						? m.play_new_error_save()
						: ''
	);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		const check = checkPlayerName(name, takenNames);
		if (!check.ok) {
			error = check.reason;
			takenBy = check.reason === 'taken' ? check.existing : '';
			return;
		}
		error = null;
		busy = true;
		// On a slow device the button stays grey for seconds: past a moment, the child is told why.
		const notice = setTimeout(() => (slow = true), readDurationToken(BUSY_NOTICE_TOKEN));
		const created = await oncreate(check.name, ageBandOfAnswer(age));
		clearTimeout(notice);
		slow = false;
		busy = false;
		if (!created) error = 'save';
	}
</script>

<ScreenFrame title={m.play_new_title()} wide back={{ label: m.play_new_cancel(), onclick: onback }}>
	<div class="step">
		<!-- Decorative: the friend the child is about to meet, still, beside the question. -->
		<div class="companion" aria-hidden="true" data-new-player-companion>
			<Companion mood="idle" />
		</div>
		<form onsubmit={submit} novalidate>
			<p id={HINT_ID} class="hint">{m.play_new_hint()}</p>
			<label for={INPUT_ID}>{m.play_new_label()}</label>
			<input
				id={INPUT_ID}
				type="text"
				autocomplete="off"
				autocapitalize="off"
				spellcheck="false"
				maxlength={MAX_NAME_LENGTH}
				bind:value={name}
				aria-invalid={error === null ? undefined : 'true'}
				aria-describedby={error === null ? HINT_ID : `${HINT_ID} ${ERROR_ID}`}
			/>
			<p id={ERROR_ID} class="error" role="alert">{message}</p>
			<div class="age" data-new-player-age>
				<ChoiceGroup
					centered
					legend={m.play_new_age_legend()}
					name="new-player-age"
					options={AGE_OPTIONS}
					value={age}
					onchange={(value) => (age = value as AgeAnswer)}
				/>
			</div>
			<div class="actions">
				<Button type="submit" disabled={busy}>{m.play_new_submit()}</Button>
			</div>
			<!-- Always there, so that a screen reader hears the message when it comes. -->
			<p class="busy" role="status" data-new-player-busy>{slow ? m.play_new_busy() : ''}</p>
		</form>
	</div>
</ScreenFrame>

<style>
	/* The companion at the left of the questions, above them on a narrow page. */
	.step {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--dd-space-lg);
		inline-size: 100%;
	}

	form {
		display: grid;
		flex: 0 1 var(--dd-size-content-max);
		gap: var(--dd-space-md);
		justify-items: center;
		min-inline-size: 0;
	}

	.hint {
		color: var(--dd-color-text-secondary);
	}

	label {
		font-size: var(--dd-font-size-lg);
		font-weight: var(--dd-font-weight-bold);
	}

	input {
		inline-size: 100%;
		max-inline-size: var(--dd-size-panel-max);
		min-block-size: calc(var(--dd-size-touch-target-min) * 1.25);
		padding: var(--dd-space-sm) var(--dd-space-md);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		color: var(--dd-color-text-primary);
		font-family: inherit;
		font-size: var(--dd-font-size-xl);
		text-align: center;
	}

	input[aria-invalid='true'] {
		border-color: var(--dd-color-error-text);
		border-style: dashed;
	}

	.error {
		max-inline-size: var(--dd-size-panel-max);
		color: var(--dd-color-error-text);
		font-weight: var(--dd-font-weight-bold);
	}

	/*
	 * There from the start, so that a screen reader says them when they are written; empty, they take
	 * no room, and « C'est moi ! » stays in view on a laptop (audit V-09).
	 */
	.error:empty,
	.busy:empty {
		margin-block-end: calc(var(--dd-space-md) * -1);
	}

	.age {
		inline-size: 100%;
	}

	.busy {
		color: var(--dd-color-text-secondary);
		font-weight: var(--dd-font-weight-bold);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--dd-space-md);
	}
</style>
