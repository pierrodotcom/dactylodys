<script lang="ts">
	import StoryDino from '$lib/ui/story/StoryDino.svelte';

	let { done }: { done: boolean } = $props();
	const mood = $derived(done ? 'cheer' : 'happy');
	const BUBBLES: readonly (readonly [number, number, number])[] = [
		[14, 30, 3],
		[9, 18, 2],
		[106, 18, 2.6],
		[112, 9, 1.8],
		[152, 30, 2.2]
	];
	const SHOAL: readonly (readonly [number, number])[] = [
		[120, 20],
		[136, 14],
		[134, 27],
		[150, 21]
	];
</script>

<rect class="water" width="160" height="100" />
<path class="sea-light" d="M34 -4H62L40 104H-8ZM96 -4H112L128 104H92Z" />
<path class="line wall" d="M-4 90C24 82 52 94 84 88C116 82 140 92 164 86V104H-4Z" />
<path class="line e" d="M14 90C8 80 18 76 12 64M24 91C30 82 20 78 26 70" />
{#each BUBBLES as [cx, cy, r] (cx)}<circle class="line thin sky" {cx} {cy} {r} />{/each}
<path class="line metal" d="M13 40L4 32V70L13 62Z" />
<path class="line lit" d="M58 30V19H80V30Z" />
<path class="line open" d="M70 19V8H79" />
<path
	class="line lit"
	d="M12 52C12 36 34 28 62 28C92 28 110 38 110 53C110 68 92 78 62 78C34 78 12 68 12 52Z"
/>
<path class="line thin open" d="M20 66C44 73 84 73 104 64" />
<circle class="line metal" cx="66" cy="52" r="20.5" />
<circle class="line sky" cx="66" cy="52" r="17" />
<StoryDino x={51} y={37} size={30} {mood} />
<circle class="line sky" cx="32" cy="51" r="7" />
<circle class="line sky" cx="98" cy="51" r="6" />
{#if done}
	{#each SHOAL as [x, y] (x)}
		<path
			class="line thin metal"
			d="M{x - 6} {y}Q{x} {y - 5} {x + 5} {y}L{x + 9} {y - 3}V{y + 3}L{x + 5} {y}Q{x} {y + 5} {x -
				6} {y}Z"
		/>
	{/each}
{/if}
<path
	class="line m"
	d="M122 66C114 46 150 44 148 64C147 70 150 74 156 75C152 82 145 79 143 74C144 82 148 86 153 88C146 92 139 88 138 78C136 86 134 90 128 92C126 86 131 82 131 76C128 82 122 84 116 82C118 76 124 76 122 66Z"
/>
<circle class="white" cx="130" cy="61" r="3" />
<circle class="white" cx="141" cy="61" r="3" />
<circle class="ink" cx="129.4" cy="61.4" r="1.4" />
<circle class="ink" cx="140.4" cy="61.4" r="1.4" />
<path class="line thin open" d="M132 68Q136 {done ? 72 : 69} 139 68" />
{#if done}
	<path class="line m" d="M149 62C156 60 158 52 155 46C161 48 164 62 150 68" />
{:else}
	<path
		class="line j"
		d="M113 54C110 62 110 68 114 74L119 72L117.6 68C116.6 65 116.6 63 117 60L118.4 56Z"
	/>
{/if}
