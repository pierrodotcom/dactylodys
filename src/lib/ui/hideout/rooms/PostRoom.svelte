<script lang="ts">
	/* « Le bureau de poste »: pigeonholes full of letters, a counter, a cork board, a mailbox. */
	import { SCENE_WIDTH } from '../places';
	import { FLOOR_Y } from './drawing';

	interface Props {
		/** Prefix of the gradients the scene defines. */
		uid: string;
	}

	let { uid }: Props = $props();

	const HOLE_WIDTH = 32;
	const HOLE_HEIGHT = 28;
	/** What each pigeonhole holds, row by row: letters, a roll, a small parcel, or nothing. */
	const HOLES = 'lplnl rlnlp nllrl'
		.split(' ')
		.flatMap((row, y) =>
			[...row].map((kind, x) => ({ kind, x: 40 + x * HOLE_WIDTH, y: 46 + y * HOLE_HEIGHT }))
		);
	const TILE = 56;
	const TILES = Array.from({ length: 11 }, (_, i) => i * TILE - 28);
	const PINS = [400, 438, 476];
</script>

<rect class="of-post-wall" x="0" y="0" width={SCENE_WIDTH} height={FLOOR_Y} />
<rect class="of-furniture soft" x="0" y="176" width={SCENE_WIDTH} height={FLOOR_Y - 176} />
<path class="furniture-seam soft" d="M0 176H{SCENE_WIDTH}" />
<rect x="0" y="0" width={SCENE_WIDTH} height={FLOOR_Y} fill="url(#{uid}-depth)" />

<path class="beam" d="M0 0H{SCENE_WIDTH}V20H0Z" />
<path class="beam-shade" d="M0 16H{SCENE_WIDTH}V20H0Z" />
<path class="beam-light" d="M0 2H{SCENE_WIDTH}" />

<!-- The floor: large tiles set on their corner. -->
<rect class="of-post-floor" x="0" y={FLOOR_Y} width={SCENE_WIDTH} height="70" />
{#each TILES as x (x)}
	<path
		class="of-furniture-dark soft"
		d="M{x} 285L{x + TILE / 2} 268L{x + TILE} 285L{x + TILE / 2} 304Z"
	/>
{/each}
<rect class="skirting" x="0" y={FLOOR_Y - 5} width={SCENE_WIDTH} height="6" />

<!-- The pigeonholes. -->
<rect class="cast" x="35" y="41" width="176" height="98" rx="3" />
<rect class="furniture" x="32" y="38" width="176" height="98" rx="3" />
{#each HOLES as { kind, x, y } (`${x}-${y}`)}
	<rect class="of-furniture-dark ink" {x} {y} width={HOLE_WIDTH} height={HOLE_HEIGHT - 2} />
	{#if kind === 'l'}
		<path class="of-paper ink" d="M{x + 6} {y + 8}H{x + 26}V{y + 25}H{x + 6}Z" />
		<path class="of-saucer ink" d="M{x + 4} {y + 13}H{x + 22}V{y + 25}H{x + 4}Z" />
		<path class="line soft" d="M{x + 5} {y + 14}L{x + 13} {y + 20}L{x + 21} {y + 14}" />
	{:else if kind === 'p'}
		<path class="of-book-c ink" d="M{x + 6} {y + 10}H{x + 26}V{y + 25}H{x + 6}Z" />
		<path class="line" d="M{x + 16} {y + 10}V{y + 25}M{x + 6} {y + 16}H{x + 26}" />
	{:else if kind === 'r'}
		<circle class="of-paper ink" cx={x + 11} cy={y + 19} r="6" />
		<circle class="of-paper ink" cx={x + 22} cy={y + 19} r="6" />
		<circle class="line soft" cx={x + 11} cy={y + 19} r="2.5" />
		<circle class="line soft" cx={x + 22} cy={y + 19} r="2.5" />
	{/if}
{/each}

<!-- The window, its sill. -->
<rect x="248" y="54" width="84" height="80" rx="3" fill="url(#{uid}-sky)" />
<path class="far-trees" d="M249.5 116Q270 96 290 112Q310 94 330.5 110V132.500H249.500Z" />
<circle class="sky-light" cx="314" cy="72" r="7" />
<path class="line" d="M290 54V134M248 94H332" />
<rect class="line" x="248" y="54" width="84" height="80" rx="3" />
<path
	class="of-rug-c ink"
	d="M240 46H340V58Q335 66 330 58Q325 66 320 58Q315 66 310 58Q305 66 300 58Q295 66 290 58Q285 66 280 58Q275 66 270 58Q265 66 260 58Q255 66 250 58Q245 66 240 58Z"
/>
<rect class="furniture" x="238" y="138" width="104" height="7" rx="2" />
<path class="furniture-light" d="M240 139.5H340" />

<!-- The cork board and its pins. -->
<rect class="cast" x="377" y="39" width="126" height="98" rx="2" />
<rect class="beam" x="374" y="36" width="126" height="98" rx="2" />
<rect class="of-garage-board ink" x="381" y="43" width="112" height="84" />
{#each PINS as x (x)}
	<circle class="of-rug-a ink" cx={x} cy="53" r="3" />
{/each}

<!-- The clock. -->
<circle class="of-paper ink" cx="528" cy="64" r="16" />
<path class="line" d="M528 64V54M528 64L520 68" />
<path class="fine" d="M528 51V53M528 75V77M515 64H517M539 64H541" />

<!-- The counter, its front, the parcels beside it, the lamp on it. -->
<path class="cast" d="M24 258H222L216 263H30Z" />
<rect class="furniture" x="36" y="206" width="168" height="52" rx="2" />
<path class="furniture-dark" d="M46 214H114V250H46ZM126 214H194V250H126Z" />
<path class="of-paper ink" d="M66 222H94V242H66Z" />
<path class="line" d="M67 223L80 234L93 223" />
<circle class="of-book-c ink" cx="160" cy="232" r="10" />
<path class="line" d="M153 232Q154 226 160 226Q168 228 165 234Q160 240 156 234" />
<rect class="beam" x="28" y="200" width="184" height="8" rx="2" />
<path class="beam-light" d="M30 201.5H210" />
<ellipse class="of-iron ink" cx="186" cy="199" rx="12" ry="2.6" />
<path class="lamp-arm" d="M186 198V180" />
<path class="bulb" d="M179 176Q186 184 193 176Z" />
<path class="of-rug-b ink" d="M170 177Q172 162 186 161Q200 162 202 177Z" />

<!-- The bench. -->
<path class="cast" d="M344 258H436L430 263H350Z" />
<path class="furniture" d="M358 234H366V259H358ZM414 234H422V259H414Z" />
<path class="furniture-dark" d="M366 244H414V249H366Z" />
<rect class="furniture" x="350" y="228" width="80" height="8" rx="2" />
<path class="furniture-light" d="M352 229.5H428" />

<!-- The mailbox. -->
<path class="cast" d="M448 259H522L516 264H454Z" />
<rect class="of-iron ink" x="462" y="244" width="44" height="16" rx="1" />
<rect class="of-book-c ink" x="456" y="190" width="56" height="56" rx="3" />
<rect class="of-furniture-dark ink" x="464" y="200" width="40" height="6" rx="2" />
<path class="of-paper ink" d="M472 214H496V231H472Z" />
<path class="line" d="M473 215L484 224L495 215" />
<path class="of-book-c ink" d="M452 184H516V192H452Z" />

<!-- The mat: an envelope. -->
<path class="of-rug-edge ink" d="M206 281H364L384 308H186Z" />
<path class="of-rug-base ink" d="M216 284H354L370 304.5H200Z" />
<path class="of-rug-a ink" d="M216 284H354L285 298Z" />
<path class="line soft" d="M200 304.500L262 294M370 304.500L308 294" />
