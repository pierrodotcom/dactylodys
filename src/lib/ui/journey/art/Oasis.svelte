<script lang="ts">
	import StoryDino from '$lib/ui/story/StoryDino.svelte';

	let { done }: { done: boolean } = $props();
	const mood = $derived(done ? 'cheer' : 'happy');
</script>

{#snippet palm(x: number, y: number, scale: number)}
	<g transform="translate({x} {y}) scale({scale})">
		<path class="line wood" d="M-3 0C-1 -14 0 -26 4 -38H8C5 -26 4 -12 4 0Z" />
		<path class="line e" d="M6 -38C-4 -48 -16 -44 -20 -34C-12 -38 -4 -38 6 -38Z" />
		<path class="line e" d="M6 -38C2 -52 -10 -56 -18 -50C-8 -48 0 -46 6 -38Z" />
		<path class="line e" d="M6 -38C8 -52 20 -56 28 -48C18 -47 12 -46 6 -38Z" />
		<path class="line e" d="M6 -38C16 -48 28 -42 30 -31C22 -37 14 -38 6 -38Z" />
		<circle class="line thin p" cx="4" cy="-36" r="2.4" />
		<circle class="line thin p" cx="9" cy="-35" r="2.4" />
	</g>
{/snippet}

<rect class="sky" width="160" height="100" />
<circle class="sun" cx="24" cy="20" r="9" />
<path class="line wall" d="M-4 60C20 44 44 46 70 58C94 42 128 42 164 60V104H-4Z" />
<path class="line lit" d="M-4 76C40 66 110 70 164 74V104H-4Z" />
{@render palm(50, 68, 0.86)}
{@render palm(148, 72, 0.8)}
<path class="line water" d="M-4 90C14 82 44 84 58 91C64 96 54 104 40 104H-4Z" />
{#if done}
	<path class="line g" d="M90 92V70H95V92ZM100 92V72H105V92ZM122 92V72H127V92ZM131 92V70H136V92Z" />
	<path
		class="line g"
		d="M87 66C84 56 94 54 102 54C106 40 122 40 126 54C134 54 140 60 138 70C136 78 96 80 90 74C86 74 80 72 78 64L76 46C70 47 66 46 66 42C67 36 78 34 82 38C86 42 84 54 87 66Z"
	/>
	<path class="line j" d="M102 54C106 40 122 40 126 54L128 62H100Z" />
	<path
		class="line metal"
		d="M108 44V37C108 32 120 32 120 37V44ZM120 37L126 34M108 38H103V42H108"
	/>
	<path class="line thin open" d="M69 43Q72 46 76 43" />
{:else}
	<path
		class="line g"
		d="M92 82C88 72 96 68 104 68C108 54 124 54 128 68C138 68 144 76 142 84C140 92 98 94 92 88C86 88 82 82 83 74L84 60C78 62 73 61 73 57C74 50 85 48 89 53C92 58 90 70 92 82Z"
	/>
	<path class="line j" d="M104 68C108 54 124 54 128 68L130 75H102Z" />
	<path
		class="line g"
		d="M90 86H108C112 86 112 92 108 92H90C86 92 86 86 90 86ZM124 86H144C148 86 148 92 144 92H124C120 92 120 86 124 86Z"
	/>
	<path class="line thin open" d="M76 59Q78 56 81 58" />
{/if}
<circle class="ink" cx={done ? 75 : 81} cy={done ? 40 : 54} r="1.3" />
<StoryDino x={6} y={40} size={46} {mood} />
