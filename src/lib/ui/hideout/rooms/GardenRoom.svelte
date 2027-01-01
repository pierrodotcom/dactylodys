<script lang="ts">
	/* « Le jardin »: under the pergola, a branch, a washing line, a potting bench and a stump. */
	import { SCENE_WIDTH } from '../places';
	import { circlePath, FLOOR_Y, leaf, twig, vein } from './drawing';

	interface Props {
		/** Prefix of the gradients the scene defines. */
		uid: string;
	}

	let { uid }: Props = $props();

	const PICKETS = Array.from({ length: 24 }, (_, i) => i * 24 + 2);
	const STARS = [
		[190, 40],
		[236, 92],
		[268, 46],
		[322, 38],
		[366, 96],
		[424, 44],
		[540, 52],
		[300, 108]
	] as const;
	/** Tufts of grass and flowers, drawn flat on the lawn: where, and the colour of the flower. */
	const TUFTS = [
		[40, 284],
		[92, 308],
		[252, 268],
		[330, 312],
		[456, 282],
		[530, 306],
		[16, 312]
	] as const;
	const FLOWERS = [
		[64, 300, 'of-rug-a'],
		[120, 286, 'of-paper'],
		[474, 300, 'of-rug-c'],
		[540, 280, 'of-rug-a'],
		[342, 276, 'of-paper'],
		[24, 274, 'of-rug-c']
	] as const;
	const PETALS = [
		[0, -4],
		[3.8, -1.2],
		[2.4, 3.2],
		[-2.4, 3.2],
		[-3.8, -1.2]
	] as const;
	const branches = [
		twig([96, 82], [150, 64], 3, 20),
		twig([40, 78], [64, 44], 3, 20),
		twig([10, 62], [30, 34], 2, 20)
	];
	const climbing = twig([520, 196], [524, 60], 7, 15);
</script>

<rect x="0" y="0" width={SCENE_WIDTH} height={FLOOR_Y} fill="url(#{uid}-sky)" />
<g class="stars">
	{#each STARS as [cx, cy] (cx)}
		<circle class="star" {cx} {cy} r="1.5" />
	{/each}
</g>
<circle class="sky-halo" cx="462" cy="60" r="21" />
<circle class="sky-light" cx="462" cy="60" r="14" />
<circle class="moon-shade" cx="469" cy="55" r="12" />

<!-- The hills, the fence, the lawn. -->
<path
	class="far-trees"
	d="M0 176Q50 138 110 164Q160 128 226 160Q290 130 350 162Q410 132 470 160Q520 138 560 156V252H0Z"
/>
<path
	class="far-trees-shade"
	d="M0 200Q70 170 150 192Q230 168 310 194Q390 170 470 192Q520 178 560 188V252H0Z"
/>
<path class="of-fence ink" d="M0 200H{SCENE_WIDTH}V207H0ZM0 228H{SCENE_WIDTH}V235H0Z" />
{#each PICKETS as x (x)}
	<path class="of-fence ink" d="M{x} 252V192L{x + 7} 184L{x + 14} 192V252Z" />
{/each}
<path class="of-grass" d="M0 {FLOOR_Y}Q140 244 280 249Q420 244 560 {FLOOR_Y}V320H0Z" />
<path
	class="of-grass-dark soft"
	d="M0 272Q120 262 250 272Q390 284 560 270V284Q400 296 250 284Q120 276 0 288Z"
/>
{#each TUFTS as [x, y] (x)}
	<path
		class="drawn-grass-dark"
		d="M{x} {y}Q{x - 1} {y - 6} {x - 5} {y - 9}M{x + 2} {y}V{y - 11}M{x + 4} {y}Q{x + 5} {y -
			6} {x + 9} {y - 8}"
	/>
{/each}
{#each FLOWERS as [x, y, paint] (x)}
	<path class="drawn-grass-dark" d="M{x} {y}V{y + 10}" />
	<path class="{paint} ink" d={PETALS.map(([dx, dy]) => circlePath(x + dx, y + dy, 3)).join('')} />
	<circle class="of-book-c ink" cx={x} cy={y} r="2.4" />
{/each}

<!-- The pergola. -->
<path class="beam" d="M0 0H{SCENE_WIDTH}V20H0Z" />
<path class="beam-shade" d="M0 16H{SCENE_WIDTH}V20H0Z" />
<path class="beam-light" d="M0 2H{SCENE_WIDTH}" />

<!-- The tree, its branch, its leaves and the lantern hung from it. -->
<path
	class="bark"
	d="M-4 20H16Q12 54 22 70Q84 82 158 76L158 84Q96 94 24 88Q16 130 20 200Q22 240 38 262H-4Z"
/>
<path class="bark-light" d="M26 73Q86 85 150 79V81Q86 90 26 78Z" />
<path class="bark-line" d="M6 40Q4 90 8 140M12 110Q8 170 14 220M4 180Q4 220 10 250" />
<ellipse class="bark-knot" cx="8" cy="158" rx="4" ry="7" />
{#each branches as branch, index (index)}
	<path class="twig twig-inside" d={branch.path} />
	{#each branch.leaves as one, i (i)}
		<path
			class="leaf {i % 2 === 0 ? '' : 'leaf-dark'}"
			d={leaf(one.x, one.y, one.length, one.angle)}
		/>
		<path class="leaf-vein" d={vein(one.x, one.y, one.length, one.angle)} />
	{/each}
{/each}
<path class="iron-line" d="M140 86V106" />
<path class="of-iron ink" d="M130 110Q140 100 150 110ZM131 130H149V134H131Z" />
<rect class="of-bulb ink" x="132" y="110" width="16" height="20" rx="2" />
<path class="line soft" d="M140 110V130" />

<!-- The washing line between its two posts. -->
<path class="cast" d="M162 258H184L180 262H166ZM386 258H408L404 262H390Z" />
<path class="furniture" d="M168 54H176V260H168ZM392 54H400V260H392Z" />
<path class="furniture-light" d="M170 58V256M394 58V256" />
<path class="line" d="M172 62Q284 74 396 62" />
<path
	class="of-book-c ink"
	d="M240 64H244V74H240ZM320 64.500H324V74H320ZM186 60.500H190V70H186ZM378 60.500H382V70H378Z"
/>

<!-- The stump. -->
<path class="cast" d="M100 262H182L176 268H106Z" />
<path class="bark" d="M112 234V252Q104 262 98 266H182Q176 260 168 252V234Z" />
<path class="bark-line" d="M122 242V260M140 246V264M157 242V258" />
<ellipse class="of-wall ink" cx="140" cy="234" rx="28" ry="5" />
<ellipse class="bark-line soft" cx="140" cy="234" rx="17" ry="2.8" />

<!-- The potting bench: a shelf over a table, tools and pots under it. -->
<path class="cast" d="M396 260H526L520 265H402Z" />
<path class="furniture" d="M406 104H414V262H406ZM504 104H512V262H504Z" />
<path class="twig" d={climbing.path} />
{#each climbing.leaves as one, i (i)}
	<path
		class="leaf {i % 2 === 0 ? 'leaf-dark' : ''}"
		d={leaf(one.x, one.y, one.length, one.angle)}
	/>
{/each}
<rect class="furniture" x="400" y="128" width="118" height="7" rx="2" />
<path class="furniture-light" d="M402 129.5H516" />
<rect class="furniture" x="414" y="236" width="90" height="6" rx="1" />
<path class="pot" d="M424 220H444L441 236H427Z" />
<rect class="pot-rim" x="422" y="216" width="24" height="5" rx="1" />
<path class="pot" d="M452 224H468L466 236H454Z" />
<path class="of-sea ink" d="M478 218H496V236H478ZM478 224L468 218L466 221L478 232" />
<path class="line" d="M482 218Q487 210 493 218" />
<rect class="furniture" x="396" y="202" width="126" height="8" rx="2" />
<path class="furniture-light" d="M398 203.5H520" />

<!-- A path of flat stones. -->
<path
	class="of-garage-floor ink"
	d="M206 282Q232 274 256 281Q258 292 232 293Q206 293 206 282ZM268 296Q296 287 322 295Q326 308 296 309Q266 309 268 296ZM336 284Q356 278 374 284Q376 293 356 294Q336 294 336 284Z"
/>
