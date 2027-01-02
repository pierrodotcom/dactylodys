<!-- A picture of a play (V-21): what the page is about, before a word of it is read. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages.js';
	import shot from '$lib/ui/game-shot.webp';

	const WIDTH = 960;
	const HEIGHT = 440;
</script>

<img
	src={shot}
	width={WIDTH}
	height={HEIGHT}
	alt={m.info_game_picture_alt()}
	data-game-shot
	data-print-hidden
/>

<style>
	img {
		display: block;
		inline-size: 100%;
		block-size: auto;
		border-width: var(--dd-border-width-thin);
		border-style: solid;
		border-color: var(--dd-color-border-subtle);
		border-radius: var(--dd-radius-md);
	}
</style>
