<script lang="ts">
	import StoryDino from '$lib/ui/story/StoryDino.svelte';

	let { done }: { done: boolean } = $props();
	const mood = $derived(done ? 'cheer' : 'happy');
	const WINDOWS = [8, 36, 64];
</script>

{#snippet yellow(x: number, y: number, scale: number)}
	<g transform="translate({x} {y}) scale({scale})">
		<path class="line open" d="M-5 -22V-26H5V-22" />
		<rect class="line lit" x="-15" y="-22" width="30" height="22" rx="3" />
		<path class="line thin open" d="M-9 -22V0M9 -22V0" />
		<circle class="ink" cx="-4" cy="-14" r="1.4" />
		<circle class="ink" cx="4" cy="-14" r="1.4" />
		<path class="line thin red" d="M-5 -10H5C5 -3.4 -5 -3.4 -5 -10Z" />
	</g>
{/snippet}

<rect class="sky" width="160" height="100" />
<path class="metal" d="M0 0H160V9H0Z" />
<path class="line open" d="M0 9H160M118 9V17" />
<path class="line k" d="M-4 24H92C98 24 100 28 100 34V74H-4Z" />
<path class="line metal" d="M-4 19H92C96 19 99 21 100 25H-4Z" />
<path class="white" d="M-4 58H100V63H-4Z" />
{#each WINDOWS as x (x)}
	<rect class="line wall" {x} y="31" width="22" height="20" rx="2" />
{/each}
{#if done}{@render yellow(75, 51, 0.62)}{/if}
<circle class="line metal" cx="20" cy="76" r="7" />
<circle class="line metal" cx="78" cy="76" r="7" />
<path class="line rock" d="M-4 82H164V104H-4Z" />
<path class="line thin open" d="M-4 87H164" />
<circle class="line white" cx="118" cy="27" r="10" />
<path class="line open" d="M118 20V27L123 30" />
<rect class="line m" x="112" y="76" width="42" height="17" rx="3" />
<path class="line thin open" d="M120 76V93M146 76V93" />
<rect class="line j" x="118" y="61" width="32" height="15" rx="3" />
<path class="line open" d="M129 61V57H139V61" />
{#if !done}{@render yellow(134, 56.4, 1)}{/if}
<StoryDino x={40} y={46} size={48} {mood} />
