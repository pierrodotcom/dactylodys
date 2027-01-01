<script lang="ts">
	/* « La cuisine »: tiles and a checkered floor, a fridge, a rail of hooks, a worktop, a small table. */
	import { SCENE_WIDTH } from '../places';
	import { FLOOR_Y, leaf } from './drawing';

	interface Props {
		/** Prefix of the gradients the scene defines. */
		uid: string;
	}

	let { uid }: Props = $props();

	const TILE = 22;
	const TILE_TOP = 140;
	const TILE_COLUMNS = Array.from({ length: Math.ceil(SCENE_WIDTH / TILE) }, (_, i) => i * TILE);
	const TILE_ROWS = Array.from({ length: 5 }, (_, i) => TILE_TOP + i * TILE);
	/** Rows of the floor, taller towards the front: top and height of each. */
	const FLOOR_ROWS = [
		[250, 15],
		[265, 24],
		[289, 31]
	] as const;
	const SLAB = 40;
	const SLABS = FLOOR_ROWS.flatMap(([y, height], row) =>
		Array.from({ length: SCENE_WIDTH / SLAB / 2 }, (_, i) => ({
			x: i * SLAB * 2 + (row % 2) * SLAB,
			y,
			height
		}))
	);
	const CUPS = [392, 428, 464];
</script>

<rect class="of-kitchen-wall" x="0" y="0" width={SCENE_WIDTH} height={FLOOR_Y} />
<rect class="of-kitchen-tile" x="0" y={TILE_TOP} width={SCENE_WIDTH} height={FLOOR_Y - TILE_TOP} />
<path
	class="drawn-kitchen-tile-line soft"
	d={`${TILE_COLUMNS.map((x) => `M${x} ${TILE_TOP}V${FLOOR_Y}`).join('')}${TILE_ROWS.map((y) => `M0 ${y}H${SCENE_WIDTH}`).join('')}`}
/>
<path class="drawn-kitchen-tile-line" d="M0 {TILE_TOP}H{SCENE_WIDTH}" />

<rect x="0" y="0" width={SCENE_WIDTH} height={FLOOR_Y} fill="url(#{uid}-depth)" />

<!-- The roof beam. -->
<path class="beam" d="M0 0H{SCENE_WIDTH}V20H0Z" />
<path class="beam-shade" d="M0 16H{SCENE_WIDTH}V20H0Z" />
<path class="beam-light" d="M0 2H{SCENE_WIDTH}" />

<!-- The floor. -->
<rect class="of-kitchen-floor" x="0" y={FLOOR_Y} width={SCENE_WIDTH} height="70" />
{#each SLABS as slab (`${slab.x}-${slab.y}`)}
	<rect class="of-kitchen-floor-dark" x={slab.x} y={slab.y} width={SLAB} height={slab.height} />
{/each}
<rect class="skirting" x="0" y={FLOOR_Y - 5} width={SCENE_WIDTH} height="6" />

<!-- The window on the leaves, its curtains, its sill. -->
<rect x="248" y="54" width="84" height="80" rx="3" fill="url(#{uid}-sky)" />
<path
	class="far-trees"
	d="M249.5 118Q264 100 280 114Q296 98 312 112Q322 104 330.5 114V132.500H249.500Z"
/>
<circle class="sky-light" cx="312" cy="74" r="7" />
<path class="leaf" d={leaf(250, 62, 20, 30)} />
<path class="leaf leaf-dark" d={leaf(250, 74, 18, 12)} />
<path class="line" d="M290 54V134M248 94H332" />
<rect class="line" x="248" y="54" width="84" height="80" rx="3" />
<path class="of-rug-a ink" d="M244 50H278Q274 78 252 92Q246 96 244 92Z" />
<path class="of-rug-a ink" d="M336 50H302Q306 78 328 92Q334 96 336 92Z" />
<path
	class="fine"
	d="M253 52Q254 74 249 90M264 52Q262 72 254 86M327 52Q326 74 331 90M316 52Q318 72 326 86"
/>
<path class="iron-line" d="M238 49H342" />
<rect class="furniture" x="238" y="138" width="104" height="7" rx="2" />
<path class="furniture-light" d="M240 139.500H340" />

<!-- The fridge and what is stuck on it. -->
<path class="cast" d="M36 258H94L90 262H40Z" />
<rect class="of-fridge ink" x="36" y="116" width="56" height="142" rx="7" />
<path class="line" d="M36 168H92M82 134V152M82 180V206" />
<path class="furniture-light" d="M42 124V160M42 176V246" />
<rect
	class="of-paper ink"
	x="48"
	y="184"
	width="22"
	height="25"
	rx="1"
	transform="rotate(-5 59 196)"
/>
<path class="sketch-ground" d="M53 202Q58 190 65 200M54 191H60" />
<circle class="of-rug-edge" cx="59" cy="184" r="3" />
<path class="of-book-c" d="M50 142L54 134L58 142Z" />
<circle class="of-book-b" cx="67" cy="139" r="3.6" />

<!-- The rail and its hooks. -->
<path
	class="iron-line"
	d="M118 82H234M124 82V74M228 82V74M150 82V86.500Q150 91 154 90M212 82V86.500Q212 91 216 90"
/>

<!-- The shelf, cups hung under it. -->
<path class="bracket" d="M380 111V122L392 111ZM478 111V122L466 111Z" />
<rect class="furniture" x="368" y="104" width="122" height="7" rx="2" />
<path class="furniture-light" d="M370 105.500H488" />
{#each CUPS as x, index (x)}
	<path class="iron-line" d="M{x + 12} 111V116" />
	<path class="line" d="M{x + 9} 118Q{x + 18} 116 {x + 16} 124Q{x + 14} 128 {x + 8} 127" />
	<path
		class="ink {index % 2 === 0 ? 'of-book-b' : 'of-book-c'}"
		d="M{x - 4} 117H{x + 10}V127Q{x + 9} 131 {x + 3} 131Q{x - 3} 131 {x - 4} 127Z"
	/>
{/each}

<!-- The hanging lamp. -->
<path class="line" d="M352 20V38" />
<path class="bulb" d="M345 50Q352 59 359 50Z" />
<path class="of-lamp ink" d="M337 51Q339 38 352 37Q365 38 367 51Z" />

<!-- The clock, and the broom by the wall. -->
<circle class="of-paper ink" cx="526" cy="62" r="17" />
<path class="line" d="M526 62V51M526 62L534 66" />
<path class="fine" d="M526 48V50M526 74V76M512 62H514M538 62H540" />
<path class="coat-arm" d="M534 118L526 224" />
<path class="of-book-c ink" d="M519 222L533 224L538 256H510Z" />
<path class="line" d="M518 228L534 230M519 240L517 255M526 240V255M532 240L534 255" />

<!-- The worktop, its doors and the oven. -->
<path class="cast" d="M360 258H506L502 262H364Z" />
<rect class="furniture" x="364" y="200" width="136" height="58" rx="2" />
<rect class="of-paper ink" x="358" y="196" width="148" height="8" rx="3" />
<rect class="of-iron ink" x="370" y="210" width="46" height="42" rx="3" />
<rect class="of-bulb soft" x="376" y="222" width="34" height="23" rx="2" />
<path class="beam-light" d="M374 215H412" />
<path class="furniture-seam" d="M422 208V254M461 208V254" />
<circle class="peg" cx="455" cy="230" r="2.6" />
<circle class="peg" cx="467" cy="230" r="2.6" />

<!-- The small round table and its cloth. -->
<path class="cast" d="M116 259H178L172 263H122Z" />
<path class="furniture" d="M142 236H150V252L162 259V262H130V259L142 252Z" />
<path
	class="of-rug-c ink"
	d="M108 228V242Q113 249 118 243Q123 250 128 244Q133 251 139 245Q145 252 151 245Q157 251 163 244Q168 250 173 243Q179 249 184 242V228Z"
/>
<ellipse class="of-rug-base ink" cx="146" cy="227.5" rx="38" ry="5" />

<!-- The mat. -->
<ellipse class="rug-edge" cx="285" cy="294" rx="88" ry="15" />
<ellipse class="of-rug-b" cx="285" cy="293.5" rx="76" ry="11.5" />
<ellipse class="of-rug-base" cx="285" cy="293" rx="58" ry="7.6" />
