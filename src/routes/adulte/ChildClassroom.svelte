<!--
	Three signs for a first try in class, read on the minute of copying, else on the new texts of « Le
	grand voyage », and how to try: little by little. Help to choose a moment, never a result promised nor a level to reach.
	On the screen only: the printed report stays on two pages.
-->
<script lang="ts">
	import { lastLessonId } from '$lib/engine/journey/opening';
	import type { JourneyRules } from '$lib/engine/journey/types';
	import { textPace } from '$lib/engine/minute-copy';
	import { learnedChars } from '$lib/engine/progression/definition';
	import { charsByKey } from '$lib/engine/progression/keyboard-fade';
	import type { ProgressionDefinition } from '$lib/engine/progression/types';
	import type { CharIndex } from '$lib/keyboard/types';
	import { m } from '$lib/paraglide/messages.js';
	import type { HandwritingSample, Profile } from '$lib/state/types';
	import { loadKeyboardAssets } from '../jouer/assets';
	import { fadedKeysFor } from '../jouer/game-settings';
	import type { AdultRules } from './adult-rules';
	import { classroomSigns, type SignState } from './classroom';
	import type { Formatters } from './format';

	interface Props {
		profile: Profile;
		progression: ProgressionDefinition | undefined;
		rules: AdultRules;
		format: Formatters;
		handwriting: HandwritingSample | null;
	}

	let { profile, progression, rules, format, handwriting }: Props = $props();

	const ONE_DECIMAL = 1;
	const WHOLE = 0;
	const STATES: Readonly<Record<SignState, () => string>> = {
		met: m.adult_classroom_met,
		'not-yet': m.adult_classroom_not_yet,
		unknown: m.adult_classroom_unknown
	};

	/** The stops are heavy and only their rules are read here: fetched once the page is shown. */
	let journeyRules = $state.raw<JourneyRules | null>(null);
	let charIndex = $state.raw<CharIndex | null>(null);

	$effect(() => {
		let cancelled = false;
		const { layoutId, fingeringProfileId } = profile.settings;
		void Promise.allSettled([
			import('../jouer/journey-data'),
			loadKeyboardAssets({ layoutId, fingeringProfileId })
		]).then(([stops, keyboard]) => {
			if (cancelled) return;
			journeyRules = stops.status === 'fulfilled' ? stops.value.JOURNEY.rules : null;
			charIndex = keyboard.status === 'fulfilled' ? keyboard.value.charIndex : null;
		});
		return () => {
			cancelled = true;
		};
	});

	const pace = $derived(
		journeyRules === null
			? null
			: textPace(profile.keyboardSamples, profile.journey.copies, journeyRules)
	);
	const hand = $derived(handwriting?.wordsPerMinute ?? null);
	const keys = $derived.by(() => {
		const lessonId = progression ? lastLessonId(progression) : null;
		if (!progression || !charIndex || lessonId === null || !profile.settings.keyboardFade) {
			return null;
		}
		const { settings, progress } = profile;
		return {
			faded: fadedKeysFor(settings, progression, progress, lessonId, charIndex).length,
			total: charsByKey(charIndex, learnedChars(progression, lessonId)).size
		};
	});
	const keyboardShown = $derived(profile.settings.showKeyboard);
	const signs = $derived(classroomSigns({ pace, hand, keyboardShown, keys }, rules.classroom));

	const paceDetail = $derived(
		pace === null
			? m.adult_classroom_no_text()
			: hand === null
				? m.adult_classroom_no_hand()
				: m.adult_classroom_pace_detail({
						keyboard: format.number(pace.wordsPerMinute, ONE_DECIMAL),
						hand: format.number(hand, ONE_DECIMAL)
					})
	);
	const accuracyDetail = $derived(
		pace === null
			? m.adult_classroom_no_text()
			: m.adult_classroom_accuracy_detail({ accuracy: format.number(pace.accuracy, WHOLE) })
	);
	const keyboardDetail = $derived(
		!keyboardShown
			? m.adult_classroom_keyboard_hidden()
			: keys === null
				? m.adult_classroom_keyboard_whole()
				: m.adult_classroom_keyboard_detail({ faded: keys.faded, total: keys.total })
	);
</script>

{#snippet line(id: keyof typeof signs, title: string, detail: string)}
	<li data-sign={id} data-state={signs[id]}>
		<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
			<circle cx="12" cy="12" r="10" />
			{#if signs[id] === 'met'}
				<path d="M7 12.5l3.5 3.5L17 8.5" />
			{:else if signs[id] === 'not-yet'}
				<path d="M12 6.5V12l3.5 2.5" />
			{:else}
				<path d="M8 12H16" />
			{/if}
		</svg>
		<div>
			<p><strong>{title}</strong> {STATES[signs[id]]()}</p>
			<p class="note">{detail}</p>
		</div>
	</li>
{/snippet}

<section class="classroom" aria-labelledby="classroom-title" data-child-classroom data-print-hidden>
	<h2 id="classroom-title">{m.adult_classroom_title()}</h2>
	<p>{m.adult_classroom_intro()}</p>
	<ul>
		{@render line('pace', m.adult_classroom_pace(), paceDetail)}
		{@render line(
			'accuracy',
			m.adult_classroom_accuracy({ min: rules.classroom.minAccuracy }),
			accuracyDetail
		)}
		{@render line('keyboard', m.adult_classroom_keyboard(), keyboardDetail)}
	</ul>
	<h3>{m.adult_classroom_how()}</h3>
	<ol>
		<li>{m.adult_classroom_step_1()}</li>
		<li>{m.adult_classroom_step_2()}</li>
		<li>{m.adult_classroom_step_3()}</li>
	</ol>
	<p class="note">{m.adult_classroom_note()}</p>
</section>

<style>
	.classroom {
		display: grid;
		gap: var(--dd-space-md);
		justify-items: start;
		text-align: start;
	}

	h2 {
		font-size: var(--dd-font-size-xl);
	}

	h3 {
		font-size: var(--dd-font-size-lg);
	}

	ul,
	ol {
		display: grid;
		gap: var(--dd-space-sm);
		margin: 0;
	}

	ul {
		padding: 0;
		list-style: none;
	}

	ul li {
		display: flex;
		gap: var(--dd-space-md);
	}

	svg {
		flex: none;
		inline-size: var(--dd-space-xl);
		block-size: var(--dd-space-xl);
		fill: none;
		stroke: var(--dd-color-text-secondary);
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	li[data-state='met'] svg {
		fill: var(--dd-color-success-surface);
		stroke: var(--dd-color-success-text);
	}

	svg path {
		fill: none;
	}

	.note {
		color: var(--dd-color-text-secondary);
	}
</style>
