<script lang="ts">
	import StoryDino from '$lib/ui/story/StoryDino.svelte';

	let { done }: { done: boolean } = $props();
	const mood = $derived(done ? 'cheer' : 'happy');
	const SHEETS: readonly (readonly [number, number, number])[] = [
		[52, 16, -18],
		[74, 32, 24],
		[146, 20, 12]
	];
</script>

<rect class="sky" width="160" height="100" />
<path class="line k" d="M-4 62H164V104H-4Z" />
<path class="wall" d="M-4 63H164V104H-4Z" />
<path class="line wood" d="M24 62V34H31V62Z" />
<path
	class="line e"
	d="M28 42C8 44 2 28 12 20C14 6 34 4 40 14C54 14 56 34 44 38C40 42 34 42 28 42Z"
/>
<path class="line metal" d="M94 64V24M138 64V24" />
<rect class="line {done ? 'white' : 'n'}" x="90" y="20" width="52" height="30" rx="2" />
{#if done}
	<path class="line thin open" d="M102 27H134M102 34H128M102 41H132" />
	<path class="red" d="M95 25H99V29H95ZM95 32H99V36H95ZM95 39H99V43H95Z" />
{:else}
	{#each SHEETS as [x, y, turn] (x)}
		<g transform="translate({x} {y}) rotate({turn})">
			<rect class="line thin white" x="-6" y="-8" width="12" height="16" />
			<path class="line thin open" d="M-3 -4H3M-3 0H3M-3 4H1" />
		</g>
	{/each}
	<path class="gust" d="M58 46q10 -6 18 0t16 0M108 10q8 -5 14 0t12 0" />
{/if}
<path
	class="line white"
	d="M70 96L74 86H90L88 96ZM90 96L91 86H107L108 96ZM74 86L77 77H91L90 86ZM91 86L91.4 77H105L107 86ZM84 77L86 70H98L98 77Z"
/>
<path class="line j" d="M128 90A10 10 0 1 1 148 90A10 10 0 1 1 128 90Z" />
<path class="line thin open" d="M130 84Q138 90 147 85M138 80Q134 90 138 100" />
<circle class="line thin m" cx="118" cy="92" r="2.6" />
<circle class="line thin lit" cx="122" cy="84" r="2.6" />
<StoryDino x={22} y={done ? 40 : 47} size={50} {mood} />
