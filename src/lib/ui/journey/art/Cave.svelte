<script lang="ts">
	import StoryDino from '$lib/ui/story/StoryDino.svelte';

	let { done }: { done: boolean } = $props();
	const mood = $derived(done ? 'cheer' : 'happy');
	const HANDS: readonly (readonly [number, number, number, string])[] = [
		[66, 30, -14, 'j'],
		[92, 22, 8, 'g'],
		[116, 34, 20, 'j']
	];
</script>

<!-- A hand left clear in a cloud of colour, as on the walls of the real caves. -->
{#snippet hand(x: number, y: number, turn: number, colour: string)}
	<g transform="translate({x} {y}) rotate({turn})">
		<path
			class={colour}
			d="M-12 2C-16 -8 -8 -18 2 -17C12 -18 17 -7 13 3C14 14 4 17 -3 15C-11 16 -14 10 -12 2Z"
		/>
		<path
			class="rock"
			d="M-5 11C-7 5 -7 2 -6 -1L-8 -8C-8.4 -11 -5.4 -11.6 -4.8 -9L-3 -4L-3 -12C-3 -15 0 -15 0 -12L0.6 -4.6L2.4 -11.6C3 -14 6 -13 5.4 -10.6L4 -3.6L7 -7C9 -9 11 -7 9.6 -5L5.6 2C5 6 5 8 5 11Z"
		/>
	</g>
{/snippet}

<rect class="dark" width="160" height="100" />
<path class="rock" d="M10 104C0 70 8 30 36 14C64 -2 116 -2 138 18C158 38 160 74 150 104Z" />
<path class="stain" d="M22 50Q30 38 40 42M130 64Q142 60 146 72M48 14Q58 8 66 12" />
{#each HANDS as [x, y, turn, colour] (x)}{@render hand(x, y, turn, colour)}{/each}
<path
	class="bison"
	d="M78 66C80 56 88 52 96 56C104 52 116 54 120 62C124 64 125 70 122 76M78 66C72 64 70 70 74 74C78 78 82 76 84 73M84 73V82M90 74V82M112 72V82M118 72V81M94 74H112M76 64L73 59"
/>
{#if done}
	<path class="written" d="M128 48h10M126 54h14M128 60h9" />
{:else}
	<path class="gloom" d="M0 0H160V100H0Z" />
{/if}
<path class="line soil" d="M-4 88C30 82 60 92 96 86C124 82 146 90 164 86V104H-4Z" />
{#if done}<circle class="beam" cx="62" cy="66" r="17" />{/if}
<path class="line rock" d="M52 82H72L68 90H56Z" />
<path class="line {done ? 'lit' : 'metal'}" d="M62 82C55 76 60 72 62 64C66 71 69 76 62 82Z" />
<StoryDino x={8} y={42} size={50} {mood} />
