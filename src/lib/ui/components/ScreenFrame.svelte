<script lang="ts" module>
	/**
	 * The title of the screen: a screen that opens on a button gives it as the description of that
	 * button (`aria-describedby`), so that a screen reader says where the child is (audit N-09).
	 */
	export const SCREEN_TITLE_ID = 'screen-title';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { focusOnMount } from '$lib/ui/focus';
	import Button from './Button.svelte';

	interface Props {
		title: string;
		/** `false` when another element of the screen takes the keyboard focus. */
		focusHeading?: boolean;
		/** Room for the on-screen keyboard. */
		wide?: boolean;
		/**
		 * The way out of the screen (back, close, cancel): always at the top, in the same place, so
		 * that a child never has to scroll down to leave; Escape takes it too.
		 */
		back?: { label: string; onclick: () => void };
		/**
		 * Shown on the row of the way out, at its right (what the screen can earn, for instance). The
		 * screen then reads from the left, like a page under its header: its title starts at the left.
		 */
		aside?: Snippet;
		/** On the line of the title, before it to the eye and after it to the ear: its number, for one. */
		lead?: Snippet;
		/** A full screen: smaller title and gaps on a low window, so that nothing has to be scrolled. */
		compact?: boolean;
		/** As wide as a game: a picture and its list side by side. */
		roomy?: boolean;
		/** Wider still: the picture, its list, and a column of buttons beside them. */
		spacious?: boolean;
		children: Snippet;
	}

	let {
		title,
		focusHeading = true,
		wide = false,
		back,
		aside,
		lead,
		compact = false,
		roomy = false,
		spacious = false,
		children
	}: Props = $props();

	function leaveOnEscape(event: KeyboardEvent) {
		if (event.key !== 'Escape' || event.defaultPrevented || !back) return;
		event.preventDefault();
		back.onclick();
	}
</script>

<svelte:window onkeydown={leaveOnEscape} />

<section
	class="frame"
	data-wide={wide || undefined}
	data-roomy={roomy || undefined}
	data-spacious={spacious || undefined}
	data-compact={compact || undefined}
>
	{#if lead}
		<div class="heading">
			{@render heading()}
			<div class="lead">{@render lead()}</div>
		</div>
	{:else}
		{@render heading()}
	{/if}
	<!--
		Shown above the title, but after it for the keyboard: from the title the screen opens on,
		Tab reaches the way out first (Firefox does not wrap Tab around to the top of the page).
	-->
	{#if aside}
		<div class="top">
			{#if back}
				{@render wayOut(back)}
			{/if}
			<div class="aside">{@render aside()}</div>
		</div>
	{:else if back}
		{@render wayOut(back)}
	{/if}
	{@render children()}
</section>

{#snippet heading()}
	{#if focusHeading}
		<h1 id={SCREEN_TITLE_ID} tabindex="-1" {@attach focusOnMount}>{title}</h1>
	{:else}
		<h1 id={SCREEN_TITLE_ID}>{title}</h1>
	{/if}
{/snippet}

{#snippet wayOut(leave: { label: string; onclick: () => void })}
	<div class="back" data-screen-back>
		<Button variant="secondary" onclick={leave.onclick}>{leave.label}</Button>
	</div>
{/snippet}

<style>
	/* One column no wider than the page: at 320 pixels or 400 % zoom, nothing scrolls sideways. */
	.frame {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--dd-space-lg);
		justify-items: center;
		align-content: center;
		max-inline-size: var(--dd-size-content-max);
		min-block-size: var(--dd-size-viewport-full);
		margin: auto;
		padding: var(--dd-space-xl) var(--dd-space-lg);
		overflow-wrap: break-word;
		text-align: center;
		animation-name: dd-screen-in;
		animation-duration: var(--dd-duration-base);
		animation-timing-function: var(--dd-easing-standard);
	}

	.frame[data-wide] {
		max-inline-size: var(--dd-size-page-wide);
	}

	.frame[data-roomy] {
		max-inline-size: var(--dd-size-page-roomy);
	}

	.frame[data-spacious] {
		max-inline-size: var(--dd-size-page-spacious);
	}

	/* A screen one can leave starts at the top, its way out first. */
	.frame:has(> .back) {
		align-content: start;
	}

	.back {
		order: -1;
		justify-self: start;
	}

	/* The way out at the left, the aside at the right; on a narrow page, the aside goes under it. */
	.frame:has(> .top) {
		align-content: start;
		justify-items: stretch;
		text-align: start;
	}

	.top {
		order: -1;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--dd-space-md);
	}

	.aside {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: end;
		gap: var(--dd-space-sm) var(--dd-space-md);
		min-inline-size: 0;
		margin-inline-start: auto;
	}

	h1 {
		font-size: var(--dd-font-size-3xl);
	}

	h1:focus {
		outline: none;
	}

	/* The number and the title on one line, the number first. */
	.heading {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 var(--dd-space-md);
	}

	.lead {
		order: -1;
	}

	/* The low window of a laptop: what the screen is for comes before the room around it. */
	@media (max-height: 59.99rem) {
		.frame[data-compact] {
			gap: var(--dd-space-sm);
			padding-block: var(--dd-space-sm);
		}

		.frame[data-compact] h1 {
			font-size: var(--dd-font-size-2xl);
			line-height: var(--dd-line-height-tight);
		}
	}

	/* On paper the screen is a page: no height of a window, no way out to press. */
	@media print {
		.frame,
		.frame[data-wide],
		.frame[data-roomy],
		.frame[data-spacious] {
			gap: var(--dd-space-sm);
			min-block-size: 0;
			max-inline-size: none;
			padding: 0;
		}

		.back {
			display: none;
		}

		h1 {
			font-size: var(--dd-font-size-print-title);
		}
	}
</style>
