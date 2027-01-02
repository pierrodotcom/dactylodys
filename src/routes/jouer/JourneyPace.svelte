<!--
	« Ma main et mon clavier »: one gauge, on which the child reads its own hand, as the adult measured
	it, and its own keyboard, on the texts it just met. Shown only when the child asks; nothing opens
	nor closes with it, and no other child is ever named.
-->
<script lang="ts">
	import type { VoicePlayer } from '$lib/audio/voice-types';
	import { textPace } from '$lib/engine/minute-copy';
	import type { JourneyCopy } from '$lib/engine/journey/types';
	import type { KeyboardSample } from '$lib/state/types';
	import { m } from '$lib/paraglide/messages.js';
	import ListenButton from '$lib/ui/components/ListenButton.svelte';
	import ScreenFrame from '$lib/ui/components/ScreenFrame.svelte';
	import { JOURNEY } from './journey-data';
	import { paceGauge } from './pace-gauge';

	interface Props {
		copies: readonly JourneyCopy[];
		/** Minutes of copying started by the adult: the last one is the keyboard of the gauge. */
		samples: readonly KeyboardSample[];
		/** Words a minute by hand, `null` before the adult measured it. */
		hand: number | null;
		voice: VoicePlayer;
		onback: () => void;
	}

	let { copies, samples, hand, voice, onback }: Props = $props();

	/** The track, in the units of the drawing. */
	const START = 20;
	const LENGTH = 360;

	const pace = $derived(textPace(samples, copies, JOURNEY.rules));
	const gauge = $derived(
		hand === null || pace === null ? null : paceGauge(hand, pace.wordsPerMinute)
	);
	const said = $derived(
		gauge === null
			? m.play_pace_unknown()
			: gauge.caughtUp
				? m.play_pace_caught_up()
				: m.play_pace_behind()
	);
	const place = (share: number) => START + share * LENGTH;
</script>

<ScreenFrame
	title={m.play_pace_title()}
	wide
	compact
	back={{ label: m.play_pace_back(), onclick: onback }}
>
	{#if gauge}
		<svg class="gauge" viewBox="0 0 400 128" focusable="false" aria-hidden="true">
			<path class="track" d="M{START} 64H{START + LENGTH}" />
			<path class="run" d="M{START} 64H{place(gauge.keyboardAt)}" />
			<g transform="translate({place(gauge.handAt)} 64)">
				<path class="mark" d="M0 -12V12" />
				<path class="pencil" d="M0 -12L-6 -24V-52H6V-24Z" />
				<path class="tip" d="M0 -12L-3 -18H3Z" />
				<path class="line" d="M-6 -24H6M-6 -45H6" />
			</g>
			<g transform="translate({place(gauge.keyboardAt)} 64)">
				<path class="mark" d="M0 -12V12" />
				<path
					class="key"
					d="M-15 18H15C18 18 19 20 19 22V46C19 49 18 50 15 50H-15C-18 50 -19 49 -19 46V22C-19 20 -18 18 -15 18Z"
				/>
				<path
					class="cap"
					d="M-10 22H10C12 22 13 23 13 25V38C13 40 12 41 10 41H-10C-12 41 -13 40 -13 38V25C-13 23 -12 22 -10 22Z"
				/><path class="line" d="M-3 37V26H4M-3 31H2" />
			</g>
		</svg>
		<ul class="words">
			<li data-pace="hand">
				<svg class="sign" viewBox="-10 -56 20 46" focusable="false" aria-hidden="true">
					<path class="pencil" d="M0 -12L-6 -24V-52H6V-24Z" />
					<path class="line" d="M-6 -24H6M-6 -45H6" />
				</svg>
				{m.play_pace_hand({ words: gauge.hand })}
			</li>
			<li data-pace="keyboard">
				<svg class="sign" viewBox="-21 16 42 36" focusable="false" aria-hidden="true">
					<path
						class="key"
						d="M-15 18H15C18 18 19 20 19 22V46C19 49 18 50 15 50H-15C-18 50 -19 49 -19 46V22C-19 20 -18 18 -15 18Z"
					/>
					<path
						class="cap"
						d="M-10 22H10C12 22 13 23 13 25V38C13 40 12 41 10 41H-10C-12 41 -13 40 -13 38V25C-13 23 -12 22 -10 22Z"
					/><path class="line" d="M-3 37V26H4M-3 31H2" />
				</svg>
				{m.play_pace_keyboard({ words: gauge.keyboard })}
			</li>
		</ul>
	{/if}
	<div class="said">
		<p>{said}</p>
		<ListenButton text={said} player={voice} />
	</div>
	{#if gauge}
		<div class="said about">
			<p>{m.play_pace_about()}</p>
			<ListenButton text={m.play_pace_about()} player={voice} />
		</div>
	{/if}
</ScreenFrame>

<style>
	.gauge {
		inline-size: 100%;
		max-inline-size: var(--dd-size-content-max);
		block-size: auto;
	}

	.track,
	.run {
		fill: none;
		stroke: var(--dd-color-border-subtle);
		stroke-width: 12;
		stroke-linecap: round;
	}

	.run {
		stroke: var(--dd-color-accent-base);
	}

	.mark,
	.line {
		fill: none;
		stroke: var(--dd-color-text-primary);
		stroke-width: 2.5;
		stroke-linecap: round;
	}

	.pencil,
	.key,
	.cap {
		fill: var(--dd-color-surface-raised);
		stroke: var(--dd-color-text-primary);
		stroke-width: 2.5;
		stroke-linejoin: round;
	}

	.pencil {
		fill: var(--dd-color-story-c);
	}

	.key {
		fill: var(--dd-color-accent-base);
	}

	.tip {
		fill: var(--dd-color-text-primary);
	}

	.words {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--dd-space-sm) var(--dd-space-lg);
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: var(--dd-font-size-lg);
		font-weight: var(--dd-font-weight-bold);
	}

	li,
	.said {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--dd-space-sm) var(--dd-space-md);
	}

	.sign {
		inline-size: var(--dd-space-2xl);
		block-size: var(--dd-space-2xl);
	}

	.said {
		font-size: var(--dd-font-size-lg);
	}

	.about {
		color: var(--dd-color-text-secondary);
		font-size: var(--dd-font-size-base);
	}
</style>
