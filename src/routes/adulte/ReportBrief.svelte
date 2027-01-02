<!--
	The three answers an adult opens the report for (V-20), before the contents: where the child is,
	how fast it types beside its own target, which keys resist. On the screen only: the paper says
	the same in its sections.
-->
<script lang="ts">
	import { masteryGroups } from '$lib/engine/progression/mastery';
	import type { ProgressionDefinition } from '$lib/engine/progression/types';
	import { m } from '$lib/paraglide/messages.js';
	import { getLocale } from '$lib/paraglide/runtime.js';
	import type { HandwritingSample, Profile } from '$lib/state/types';
	import { keyLabel } from '../jouer/companion';
	import type { AdultRules } from './adult-rules';
	import type { Formatters } from './format';
	import { currentLesson } from './session-sheet';
	import { keyboardReading } from './target';

	interface Props {
		profile: Profile;
		progression: ProgressionDefinition | undefined;
		rules: AdultRules;
		format: Formatters;
		handwriting: HandwritingSample | null;
	}

	let { profile, progression, rules, format, handwriting }: Props = $props();

	const ONE_DECIMAL = 1;
	const locale = getLocale();
	const collator = new Intl.Collator(locale);

	const lesson = $derived(currentLesson(progression, profile));
	const keyboard = $derived(keyboardReading(profile, rules));
	const fragile = $derived(
		masteryGroups(profile.progress, rules.mastery, collator.compare).fragile.map((char) =>
			keyLabel(char, m.ui_key_space(), locale, m.ui_key_enter())
		)
	);
	const speed = (wordsPerMinute: number) =>
		m.adult_brief_speed_value({ speed: format.number(wordsPerMinute, ONE_DECIMAL) });
</script>

<ul class="brief" aria-label={m.adult_brief_label()} data-report-brief data-print-hidden>
	<li data-brief="lesson">
		<a href="#now-title">{m.adult_brief_lesson()}</a>
		{#if lesson}
			<strong>{lesson.title}</strong>
			<span class="note"
				>{m.adult_brief_lesson_place({ number: lesson.number, world: lesson.worldTitle })}</span
			>
		{:else}
			<span>{m.adult_brief_lesson_none()}</span>
		{/if}
	</li>
	<li data-brief="speed">
		<a href="#target-title">{m.adult_brief_speed()}</a>
		<strong>{keyboard ? speed(keyboard.wordsPerMinute) : m.adult_brief_speed_none()}</strong>
		<span class="note"
			>{handwriting
				? m.adult_brief_hand({ speed: speed(handwriting.wordsPerMinute) })
				: m.adult_brief_hand_none()}</span
		>
	</li>
	<li data-brief="keys">
		<a href="#keys-title">{m.adult_brief_keys()}</a>
		{#if fragile.length > 0}
			<strong>{format.list(fragile)}</strong>
			<span class="note">{m.adult_brief_keys_note()}</span>
		{:else}
			<strong>{m.adult_brief_keys_none()}</strong>
		{/if}
	</li>
</ul>

<style>
	/* Three cards on a row, one under the other on a narrow screen. */
	.brief {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(var(--dd-size-control-min), 100%), 1fr));
		gap: var(--dd-space-md);
		justify-self: stretch;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: grid;
		align-content: start;
		gap: var(--dd-space-xs);
		padding: var(--dd-space-sm) var(--dd-space-lg) var(--dd-space-md);
		border-width: var(--dd-border-width-thin);
		border-style: solid;
		border-color: var(--dd-color-border-subtle);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		text-align: start;
	}

	a {
		display: flex;
		align-items: center;
		min-block-size: var(--dd-size-touch-target-min);
		color: var(--dd-color-accent-base);
		font-weight: var(--dd-font-weight-bold);
	}

	strong {
		font-size: var(--dd-font-size-xl);
		line-height: var(--dd-line-height-tight);
	}

	.note {
		color: var(--dd-color-text-secondary);
	}
</style>
