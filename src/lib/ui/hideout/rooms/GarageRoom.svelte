<script lang="ts">
	/* « Le garage »: a board of tools, a workbench, a pile of tyres, the big door half in view. */
	import { SCENE_WIDTH } from '../places';
	import { FLOOR_Y } from './drawing';

	interface Props {
		/** Prefix of the gradients the scene defines. */
		uid: string;
	}

	let { uid }: Props = $props();

	const BRICK = 32;
	const ROW = 16;
	const ROWS = Array.from({ length: Math.ceil((FLOOR_Y - 20) / ROW) }, (_, i) => 20 + i * ROW);
	/** A few bricks only, here and there: a wall full of joints would hide what hangs on it. */
	const BRICKS = [
		[8, 148],
		[224, 164],
		[344, 36],
		[352, 148],
		[540, 36],
		[216, 36],
		[8, 52],
		[536, 84]
	] as const;
	const HOLES = Array.from({ length: 11 * 6 }, (_, i) => [
		52 + (i % 11) * 15,
		44 + Math.floor(i / 11) * 15
	]);
	const DOOR_LINES = [116, 134, 152, 170, 188, 206, 224];
	const HOOKS = [72, 126, 180];
</script>

<rect class="of-garage-wall" x="0" y="0" width={SCENE_WIDTH} height={FLOOR_Y} />
{#each BRICKS as [x, y] (`${x}-${y}`)}
	<path
		class="line soft"
		d="M{x} {y}H{x + BRICK}V{y + ROW}H{x}ZM{x + BRICK / 2} {y + ROW}V{y + 2 * ROW}H{x +
			BRICK * 1.5}"
	/>
{/each}
<path class="cast soft" d={ROWS.map((y) => `M0 ${y}H${SCENE_WIDTH}V${y + 1}H0Z`).join('')} />
<rect x="0" y="0" width={SCENE_WIDTH} height={FLOOR_Y} fill="url(#{uid}-depth)" />

<path class="beam" d="M0 0H{SCENE_WIDTH}V20H0Z" />
<path class="beam-shade" d="M0 16H{SCENE_WIDTH}V20H0Z" />
<path class="beam-light" d="M0 2H{SCENE_WIDTH}" />

<!-- The floor and its painted lines. -->
<rect class="of-garage-floor" x="0" y={FLOOR_Y} width={SCENE_WIDTH} height="70" />
<path class="of-book-c" d="M424 250H432L470 320H458ZM530 250H538L560 282V296Z" />
<path class="fine" d="M0 276H120M70 276L50 320M330 262L350 276L344 292M180 250L196 262" />
<rect class="skirting" x="0" y={FLOOR_Y - 5} width={SCENE_WIDTH} height="6" />

<!-- The big door. -->
<rect class="beam" x="408" y="96" width="136" height="156" rx="3" />
<rect class="of-sea ink" x="415" y="103" width="122" height="149" />
<path class="line soft" d={DOOR_LINES.map((y) => `M415 ${y}H537`).join('')} />
<rect class="of-saucer ink" x="428" y="110" width="26" height="18" rx="2" />
<rect class="of-saucer ink" x="463" y="110" width="26" height="18" rx="2" />
<rect class="of-saucer ink" x="498" y="110" width="26" height="18" rx="2" />
<path class="of-iron ink" d="M466 236H486V242H466Z" />

<!-- The window on the street, its sill. -->
<rect x="248" y="54" width="84" height="80" rx="3" fill="url(#{uid}-sky)" />
<path class="far-trees" d="M249 134V108H264V98H284V112H300V90H318V106H331V134Z" />
<circle class="sky-light" cx="272" cy="74" r="7" />
<path class="line" d="M290 54V134M248 94H332" />
<rect class="line" x="248" y="54" width="84" height="80" rx="3" />
<rect class="furniture" x="238" y="138" width="104" height="7" rx="2" />
<path class="furniture-light" d="M240 139.5H340" />

<!-- The board of hooks. -->
<rect class="cast" x="41" y="37" width="172" height="95" rx="3" />
<rect class="of-garage-board ink" x="38" y="34" width="172" height="94" rx="3" />
{#each HOLES as [cx, cy], index (index)}
	<circle class="cast" {cx} {cy} r="1.5" />
{/each}
{#each HOOKS as x (x)}
	<path class="of-iron ink" d="M{x - 4} 50H{x + 4}V57H{x - 4}Z" />
	<path class="iron-line" d="M{x} 57V59Q{x} 63 {x + 4} 62" />
{/each}

<!-- The shelf over the door, its brackets. -->
<path class="bracket" d="M404 91V101L416 91ZM508 91V101L496 91Z" />
<rect class="furniture" x="392" y="84" width="128" height="7" rx="2" />
<path class="furniture-light" d="M394 85.5H518" />

<!-- The hanging lamp. -->
<path class="line" d="M368 20V40" />
<path class="bulb" d="M361 53Q368 62 375 53Z" />
<path class="of-lamp ink" d="M350 54Q353 40 368 39Q383 40 386 54Z" />

<!-- The workbench, its vice, the toolbox under it. -->
<path class="cast" d="M26 258H214L208 263H32Z" />
<path class="furniture" d="M40 204H50V258H40ZM190 204H200V258H190Z" />
<rect class="furniture-dark" x="50" y="240" width="140" height="6" />
<rect class="furniture" x="118" y="204" width="66" height="18" rx="2" />
<path class="line" d="M144 213H158" />
<rect class="of-rug-a ink" x="68" y="222" width="42" height="18" rx="2" />
<path class="line" d="M80 222V215H98V222M68 229H110" />
<path class="of-metal ink" d="M132 228H172V240H132Z" />
<path class="line soft" d="M142 228V240M152 228V240M162 228V240" />
<rect class="furniture" x="32" y="196" width="176" height="8" rx="2" />
<path class="furniture-light" d="M34 197.5H206" />

<!-- The tyres. -->
<path class="cast" d="M342 258H418L412 263H348Z" />
<rect class="of-garage-tyre ink" x="350" y="235" width="60" height="24" rx="10" />
<rect class="of-garage-tyre ink" x="352" y="212" width="56" height="24" rx="10" />
<path
	class="iron-line soft"
	d="M362 240V254M374 240V254M386 240V254M398 240V254M364 217V231M376 217V231M388 217V231M398 217V231"
/>
<ellipse class="of-iron ink" cx="380" cy="214" rx="19" ry="3.4" />

<!-- The mat: a road. -->
<ellipse class="of-rug-edge ink" cx="285" cy="294" rx="94" ry="17" />
<ellipse class="of-garage-tyre" cx="285" cy="293.5" rx="82" ry="13.2" />
<ellipse class="iron-line" cx="285" cy="293.5" rx="62" ry="9" stroke-dasharray="9 7" />
<ellipse class="of-plant" cx="285" cy="293.5" rx="40" ry="5" />
