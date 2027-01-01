<!--
	The answers a child picks from: one line each, the first letter of every one framed like a key to
	type. Once one is picked, it is typed in its place and the others go pale: nothing moves.
-->
<script lang="ts">
	import type { SessionChoice } from '$lib/engine/types';
	import TargetText from './TargetText.svelte';

	interface Props {
		choice: SessionChoice;
		/** Of the answer picked, like the same props of `TargetText`. */
		position: number;
		errorIndex: number | null;
		pending?: readonly string[];
		still?: boolean;
	}

	let { choice, position, errorIndex, pending = [], still = false }: Props = $props();
</script>

<ul class="answers" data-choice={choice.chosen === null ? 'open' : 'made'}>
	{#each choice.options as option, index (index)}
		{@const picked = choice.chosen === index}
		{@const left = choice.chosen !== null && !picked}
		<li
			data-picked={picked || undefined}
			data-left={left || undefined}
			data-whole={(picked && position >= option.length) || undefined}
			aria-hidden={left || undefined}
		>
			<TargetText
				graphemes={option}
				position={picked ? position : 0}
				errorIndex={picked ? errorIndex : null}
				pending={picked ? pending : []}
				aside={left}
				{still}
			/>
		</li>
	{/each}
</ul>

<style>
	.answers {
		display: grid;
		gap: var(--dd-space-xs);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* Typed to its end, it stands out from the answers left aside. */
	li[data-whole] {
		--dd-color-typing-done: var(--dd-color-text-primary);
	}

	/* Three lines and the whole keyboard on a laptop: the answers are smaller, still large to read. */
	@media (max-height: 44rem) {
		.answers > li:nth-last-child(n + 3),
		.answers > li:nth-last-child(n + 3) ~ li {
			--dd-typing-size-current: var(--dd-typing-size-answer-current);
		}
	}
</style>
