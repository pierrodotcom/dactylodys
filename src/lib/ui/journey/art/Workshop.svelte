<script lang="ts">
	import StoryDino from '$lib/ui/story/StoryDino.svelte';

	let { done }: { done: boolean } = $props();
	const mood = $derived(done ? 'cheer' : 'happy');
	const COG_TEETH = [0, 45, 90, 135, 180, 225, 270, 315];
</script>

{#snippet cog(x: number, y: number, scale: number, colour: string)}
	<g transform="translate({x} {y}) scale({scale})">
		{#each COG_TEETH as turn (turn)}
			<rect
				class="line thin {colour}"
				x="-2.4"
				y="-13"
				width="4.8"
				height="6"
				transform="rotate({turn})"
			/>
		{/each}
		<circle class="line {colour}" r="9" />
		<circle class="line thin paper" r="3.4" />
	</g>
{/snippet}

{#snippet toaster(x: number, y: number)}
	<g transform="translate({x} {y})">
		<path class="line g" d="M-8 -14H-1V-22C-1 -25 -8 -25 -8 -22ZM2 -14H9V-20C9 -23 2 -23 2 -20Z" />
		<path class="line j" d="M-14 0V-10C-14 -15 -11 -16 -8 -16H9C12 -16 15 -15 15 -10V0Z" />
		<path class="line metal" d="M15 -10H19V-6H15Z" />
		<circle class="line thin white" cx="-6" cy="-7" r="2.6" />
	</g>
{/snippet}

<rect class="wall" width="160" height="100" />
<path class="floor" d="M0 86H160V100H0Z" />
<rect class="line white" x="8" y="8" width="42" height="28" rx="1" />
<path class="line thin blue" d="M14 28H34V18H22V28M34 22H42V14M18 14H28" />
{@render cog(66, 18, 0.9, 'metal')}
{@render cog(83, 29, 0.66, 'lit')}
<path class="line j" d="M112 30C102 18 110 2 126 2C142 2 150 18 140 30L132 40H120Z" />
<path class="lit" d="M119 30C114 18 118 6 126 3C134 6 138 18 133 30L129 39.4H123Z" />
<path class="line open" d="M112 30C102 18 110 2 126 2C142 2 150 18 140 30L132 40H120Z" />
<path class="line thin open" d="M121 40V46M131 40V46" />
<path class="line wood" d="M118 46H134L132 55H120Z" />
<circle class="line thin white" cx="126" cy="44" r="4" />
<circle class="ink" cx="127.4" cy="43.4" r="0.8" />
<path class="line wood" d="M62 68H156V76H62Z" />
<path class="line wood" d="M70 76H77V96H70ZM141 76H148V96H141Z" />
<path class="line k" d="M104 68V54H140V68Z" />
<circle class="line {done ? 'lit' : 'metal'}" cx="114" cy="61" r="4" />
<path class="line thin {done ? 'e' : 'metal'}" d="M122 57H135V61H122Z" />
<path class="line metal" d="M140 58H148V68H144V62H140Z" />
{#if done}
	{@render toaster(84, 68)}
{:else}
	<g transform="rotate(-16 84 48)">
		{@render toaster(84, 52)}
		<path
			class="line white"
			d="M70 44C62 36 58 40 56 46C62 46 66 48 70 50ZM99 44C108 36 112 40 113 46C107 46 103 48 99 50Z"
		/>
	</g>
	<path class="steam" d="M76 62q3 3 0 6M90 60q3 3 0 6" />
{/if}
<StoryDino x={8} y={40} size={52} {mood} />
