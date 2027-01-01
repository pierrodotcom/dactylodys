<script lang="ts">
	import StoryDino from '$lib/ui/story/StoryDino.svelte';

	let { done }: { done: boolean } = $props();
	const mood = $derived(done ? 'cheer' : 'happy');
</script>

<rect class="sky" width="160" height="100" />
{#if done}
	<g class="line thin open">
		<path d="M84 16H91L84 24H91M96 6H105L96 16H105" />
	</g>
{:else}
	<path
		class="line metal"
		d="M58 26C44 24 46 10 58 11C60 0 80 -2 84 8C98 4 104 18 94 24C88 30 66 30 58 26Z"
	/>
	<path class="line thin lit" d="M46 30L42 24L49 27ZM104 30L109 24L102 26Z" />
{/if}
<path class="line soil" d="M4 90C26 74 44 46 54 30H94C104 46 122 74 146 90Z" />
<path
	class="line j"
	d="M54 30H94C96 34 98 37 99 40C95 46 90 38 86 42C84 52 76 50 75 43C70 38 66 50 61 46C57 42 56 46 50 38Z"
/>
<path class="line {done ? 'dark' : 'g'}" d="M54 30C60 26 88 26 94 30C88 34 60 34 54 30Z" />
{#if done}
	<path class="line open" d="M58 60Q62 64 66 60M82 60Q86 64 90 60" />
	<path class="line thin open" d="M70 70Q74 73 78 70" />
{:else}
	<circle class="line white" cx="62" cy="60" r="5" />
	<circle class="line white" cx="86" cy="60" r="5" />
	<circle class="ink" cx="63" cy="61" r="2" />
	<circle class="ink" cx="85" cy="61" r="2" />
	<ellipse class="line thin dark" cx="74" cy="71" rx="4" ry="3" />
{/if}
<path class="line e" d="M-4 84C30 78 120 78 164 84V104H-4Z" />
{#if done}
	<path class="line white" d="M52 80L74 84L96 80V92L74 96L52 92Z" />
	<path class="line thin open" d="M74 84V96M58 86L69 88M80 88L90 86" />
{/if}
<path class="line wood" d="M116 96L122 44M152 96L146 44" />
<rect class="line k" x="112" y="42" width="44" height="32" rx="2" />
<path class="chalk" d="M119 68L130 50L141 68ZM127 50V47M130 49V45M133 50V47M146 50h5M146 56h5" />
<path class="line wood" d="M110 74H158V78H110Z" />
<StoryDino x={6} y={46} size={46} {mood} />
