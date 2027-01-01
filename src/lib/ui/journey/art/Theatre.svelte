<script lang="ts">
	import StoryDino from '$lib/ui/story/StoryDino.svelte';

	let { done }: { done: boolean } = $props();
	const mood = $derived(done ? 'cheer' : 'happy');
	const LAMPS = [22, 51, 80, 109, 138];
</script>

<rect class="night" width="160" height="100" />
{#if done}
	<path class="beam" d="M80 -6L34 84H126Z" />
	<path class="line thin open-light" d="M112 -2V24" />
	<path class="line lit" d="M112 22A13 13 0 1 0 123 42A11 11 0 0 1 112 22Z" />
	<path class="line e" d="M36 82C30 68 40 64 38 52C48 60 54 72 48 82Z" />
{/if}
<path class="line wood" d="M-4 82H164V104H-4Z" />
<path class="line thin open" d="M-4 90H164" />
{#if done}
	<path class="line j" d="M-4 8H34C36 34 30 58 16 84H-4Z" />
	<path class="line j" d="M164 8H126C124 34 130 58 144 84H164Z" />
	<path
		class="line thin open"
		d="M8 10C10 40 6 64 2 84M21 10C22 36 18 60 10 84M152 10C150 40 154 64 158 84M139 10C138 36 142 60 150 84"
	/>
	<StoryDino x={56} y={38} size={50} {mood} />
{:else}
	<path class="line j" d="M-4 8H164V80L128 86L92 74L52 86L14 78L-4 83Z" />
	<path
		class="line thin open"
		d="M14 10V78M33 10V82M52 10V86M72 10V80M92 10V74M110 10V80M128 10V86M147 10V83"
	/>
	<path class="line thin k" d="M58 30H70V42H58ZM100 50H111V61H100Z" />
	<path class="line metal" d="M118 82L122 74L126 84" />
	<StoryDino x={18} y={43} size={48} {mood} />
{/if}
<path
	class="line j"
	d="M-4 -4H164V14Q152 22 140 14Q128 22 116 14Q104 22 92 14Q80 22 68 14Q56 22 44 14Q32 22 20 14Q8 22 -4 14Z"
/>
<path
	class="gold"
	d="M-4 9Q8 17 20 9Q32 17 44 9Q56 17 68 9Q80 17 92 9Q104 17 116 9Q128 17 140 9Q152 17 164 9"
/>
{#each LAMPS as x (x)}<path
		class="line {done ? 'lit' : 'metal'}"
		d="M{x - 6} 98C{x - 6} 89 {x + 6} 89 {x + 6} 98Z"
	/>{/each}
