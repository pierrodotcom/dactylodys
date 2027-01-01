<script lang="ts">
	import type { RecallView } from '$lib/engine/types';
	import { m } from '$lib/paraglide/messages.js';
	import { spokenGrapheme } from './spoken';
	import { endsLine, toTargetUnits } from './target-text';

	interface Props {
		graphemes: readonly string[];
		position: number;
		errorIndex: number | null;
		/**
		 * Wrong characters written after the good ones, to erase with Backspace: shown where the next
		 * character goes, struck by a wavy line and framed, not by their colour alone.
		 */
		pending?: readonly string[];
		/**
		 * At most this many lines in view (1 or 2): a long text never pushes the game off the screen;
		 * the line being typed is the first one in view, the next one below it. Absent: every line.
		 */
		lines?: 1 | 2;
		/**
		 * What is seen of the characters left to type, for a word typed from memory. A hidden one keeps
		 * its room, with a line in its place: nothing moves when it hides or shows. Absent: everything.
		 */
		recall?: RecallView;
		/** An answer the child did not pick: quieter, nothing in it is to type, and it is not read out. */
		aside?: boolean;
		/** Calm motion: the text goes from one line to the next without sliding. */
		still?: boolean;
	}

	const SPACE = ' ';
	const LINE_BREAK = '\n';

	let {
		graphemes,
		position,
		errorIndex,
		pending = [],
		lines,
		recall = 'text',
		aside = false,
		still = false
	}: Props = $props();

	let view: HTMLElement | undefined = $state();

	function shownGlyph(grapheme: string): string {
		if (grapheme === SPACE) return m.ui_target_space_symbol();
		if (grapheme === LINE_BREAK) return m.ui_target_enter_symbol();
		return grapheme;
	}

	const units = $derived(toTargetUnits(graphemes));

	const alternative = $derived.by(() => {
		const text = graphemes.join('');
		const expected = graphemes[position];
		if (recall !== 'text' && expected !== undefined && pending.length === 0) {
			const typed = graphemes.slice(0, position).join('');
			return recall === 'letter'
				? m.ui_target_text_hidden_letter({ text: typed, char: spokenGrapheme(expected) })
				: m.ui_target_text_hidden({ text: typed });
		}
		const toErase = pending.at(-1);
		if (toErase !== undefined) {
			return m.ui_target_text_erase({ text, char: spokenGrapheme(toErase) });
		}
		return expected === undefined
			? m.ui_target_text_done({ text })
			: m.ui_target_text_label({ text, char: spokenGrapheme(expected) });
	});

	// While something is to erase, the next character waits: Backspace is the key to press.
	function stateOf(index: number): 'done' | 'current' | 'next' {
		if (aside) return 'next';
		if (index < position) return 'done';
		return index === position && pending.length === 0 ? 'current' : 'next';
	}

	function isHidden(index: number): boolean {
		return recall !== 'text' && index >= position + (recall === 'letter' ? 1 : 0);
	}

	// The line where the child types comes first in view, the next one below it; the browser stops
	// at the last lines. Once everything is typed, the text stays where it is.
	$effect(() => {
		void position;
		void pending.length;
		void graphemes;
		if (lines === undefined || !view) return;
		const box = view;
		const here = box.querySelector<HTMLElement>('[data-state="wrong"], [data-state="current"]');
		const line = here?.closest<HTMLElement>('.unit');
		if (!line) return;
		const top = line.offsetTop - parseFloat(getComputedStyle(line).marginBlockStart);
		if (Math.abs(box.scrollTop - top) < 1) return;
		box.scrollTo({ top, behavior: still ? 'auto' : 'smooth' });
	});
</script>

<div class="target-text" data-aside={aside || undefined}>
	{#if !aside}
		<p class="dd-visually-hidden">{alternative}</p>
	{/if}
	<div class="text" aria-hidden="true" data-lines={lines} bind:this={view}>
		<!-- As wide as the text without what is to erase: it says where the text starts, once. -->
		<div class="ruler">
			{#each units as unit (unit[0]?.cells[0]?.index)}
				<span class="ruler-unit">
					{#each unit as group (group.cells[0]?.index)}
						<span class={group.kind}>
							{#each group.cells as cell (cell.index)}<span
									class="glyph"
									data-glyph={shownGlyph(cell.text)}
								></span>{/each}
						</span>
					{/each}
				</span>
				{#if endsLine(unit)}
					<span class="line-end"></span>
				{/if}
			{/each}
		</div>
		<div class="lines">
			{#each units as unit (unit[0]?.cells[0]?.index)}
				<span class="unit">
					{#each unit as group (group.cells[0]?.index)}
						<span class={group.kind}>
							{#each group.cells as cell (cell.index)}
								{#if cell.index === position}
									{#each pending as wrong, rank (rank)}
										<span class="cell" data-state="wrong">{shownGlyph(wrong)}</span>
									{/each}
								{/if}
								<span
									class="cell"
									data-state={stateOf(cell.index)}
									data-hidden={isHidden(cell.index) || undefined}
									data-error={(cell.index === errorIndex && pending.length === 0) || undefined}
									>{shownGlyph(cell.text)}</span
								>
							{/each}
						</span>
					{/each}
				</span>
				{#if endsLine(unit)}
					<!-- Enter: what follows is typed on the next line. -->
					<span class="line-end" data-line-end></span>
				{/if}
			{/each}
		</div>
	</div>
</div>

<style>
	.target-text {
		position: relative;
	}

	/*
	 * A text of one line is centred, a longer one takes the whole width and starts at the left. The
	 * ruler gives the middle column its width; the text starts with it and may go on to the right
	 * edge: a letter to erase, which comes and goes, never moves the start of the line (V-14).
	 */
	.text {
		position: relative;
		isolation: isolate;
		display: grid;
		grid-template-columns: 1fr fit-content(100%) 1fr;
		font-family: var(--dd-font-family-base);
		font-size: var(--dd-typing-size-current);
		font-weight: var(--dd-font-weight-medium);
		line-height: var(--dd-line-height-tight);
	}

	/*
	 * One line: a cell (its letter and its frame) and the margins of its unit. The room on the sides
	 * keeps the frame of a letter that shakes after a mistake inside the window.
	 */
	.text[data-lines] {
		overflow: hidden;
		padding-inline: calc(var(--dd-typing-letter-spacing-current) * 0.8 + var(--dd-space-xs));
	}

	.text[data-lines='1'] {
		max-block-size: calc(
			var(--dd-typing-size-current) * var(--dd-line-height-tight) + var(--dd-space-xs) * 4 +
				var(--dd-border-width-thick) * 2
		);
	}

	.text[data-lines='2'] {
		max-block-size: calc(
			var(--dd-typing-size-current) * var(--dd-line-height-tight) * 2 + var(--dd-space-xs) * 8 +
				var(--dd-border-width-thick) * 4
		);
	}

	/* The lines are spaced by the margins of their units: a line break adds no room of its own. */
	.lines,
	.ruler {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		column-gap: var(--dd-typing-letter-spacing-current);
	}

	.ruler {
		grid-area: 1 / 2;
		block-size: 0;
		overflow: clip;
		visibility: hidden;
	}

	/* Drawn, not written: the page holds the text to type once. */
	.glyph::before {
		content: attr(data-glyph);
	}

	/* Never narrower than its longest word: the scene beside it gives way (ADR-085). */
	.lines {
		grid-area: 1 / 2 / 2 / -1;
		min-inline-size: var(--dd-size-longest-word);
	}

	.unit,
	.ruler-unit {
		display: inline-flex;
		align-items: center;
		column-gap: var(--dd-typing-letter-spacing-current);
		margin-block: var(--dd-space-xs);
	}

	.word {
		display: inline-flex;
		column-gap: var(--dd-typing-letter-spacing-current);
	}

	.space {
		display: inline-flex;
		margin-inline: var(--dd-typing-word-spacing-current);
	}

	/* A small symbol at the end of its line, quieter than the letters until it is the key to type. */
	.enter {
		display: inline-flex;
		margin-inline-start: var(--dd-typing-word-spacing-current);
	}

	.enter > .cell[data-state='next'] {
		color: var(--dd-color-text-secondary);
	}

	.line-end {
		flex-basis: 100%;
		block-size: 0;
	}

	/*
	 * A cell is as wide as its letter: the room between two letters is the one of the setting, nothing
	 * more. Its frame is drawn over that room, short of the next letter, and moves nothing.
	 */
	.cell {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding-block: calc(var(--dd-space-xs) + var(--dd-border-width-thick));
		color: var(--dd-color-text-primary);
	}

	.cell::before {
		content: '';
		position: absolute;
		inset-block: 0;
		inset-inline: calc(var(--dd-typing-letter-spacing-current) * -0.8);
		z-index: var(--dd-z-index-behind);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: transparent;
		border-radius: var(--dd-radius-md);
	}

	/* The letter is still there, unseen: its room does not change, a line says that one is awaited. */
	.cell[data-hidden] {
		visibility: hidden;
	}

	.cell[data-hidden]::before {
		visibility: visible;
	}

	.cell[data-hidden]::after {
		content: '';
		position: absolute;
		inset-inline: 0;
		inset-block-end: var(--dd-space-xs);
		border-block-end-width: var(--dd-border-width-thick);
		border-block-end-style: solid;
		border-block-end-color: var(--dd-color-text-secondary);
		visibility: visible;
	}

	.target-text[data-aside] .cell {
		color: var(--dd-color-text-secondary);
		font-weight: var(--dd-font-weight-regular);
	}

	.cell[data-state='done'] {
		color: var(--dd-color-typing-done);
	}

	.cell[data-state='current']::before {
		border-color: var(--dd-color-typing-current-frame);
		background-color: var(--dd-color-typing-current-surface);
	}

	/* Several letters to erase side by side: a little more room, and one line between two frames. */
	.cell[data-state='wrong']::before {
		inset-inline: calc(
			var(--dd-typing-letter-spacing-current) * -0.5 - var(--dd-space-xs) -
				var(--dd-border-width-thick) * 0.5
		);
		border-style: dashed;
		border-color: var(--dd-color-oops-outline);
		background-color: var(--dd-color-error-surface);
	}

	.cell[data-state='wrong'] {
		margin-inline: var(--dd-space-xs);
		color: var(--dd-color-error-text);
		text-decoration-line: underline;
		text-decoration-style: wavy;
		text-decoration-color: var(--dd-color-error-text);
		text-decoration-thickness: var(--dd-border-width-thick);
		text-underline-offset: var(--dd-space-xs);
	}

	.cell[data-error]::before {
		border-style: dashed;
		border-color: var(--dd-color-oops-outline);
	}

	.cell[data-error] {
		animation-name: shake;
		animation-duration: var(--dd-duration-slow);
		animation-timing-function: var(--dd-easing-standard);
	}

	/*
	 * Forced colours of the system (the contrast themes of Windows) paint every frame: a frame on each
	 * letter would make them all look expected (E-21). Only the character to type keeps one, thick,
	 * in the colour of a selection; a mistake keeps its dashes.
	 */
	@media (forced-colors: active) {
		.cell::before {
			border-color: var(--dd-system-color-canvas);
		}

		.cell[data-state='current']::before {
			border-color: var(--dd-system-color-highlight);
			outline-style: solid;
			outline-width: var(--dd-border-width-thick);
			outline-color: var(--dd-system-color-highlight);
		}

		.cell[data-state='wrong']::before,
		.cell[data-error]::before {
			border-color: var(--dd-system-color-canvas-text);
		}
	}

	@keyframes shake {
		0%,
		100% {
			translate: 0;
		}
		20%,
		60% {
			translate: calc(var(--dd-space-xs) * -1);
		}
		40%,
		80% {
			translate: var(--dd-space-xs);
		}
	}
</style>
