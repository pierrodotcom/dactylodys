<script lang="ts">
	/*
	 * « Le salon du voyage »: a case of shelves for the twelve keepsakes of the journey, a low cabinet, and the map of
	 * the way on the wall.
	 */
	import { SCENE_WIDTH } from '../places';
	import { FLOOR_Y } from './drawing';

	interface Props {
		/** Prefix of the gradients the scene defines. */
		uid: string;
	}

	let { uid }: Props = $props();

	const STRIPES = Array.from({ length: 20 }, (_, i) => 14 + i * 28);
	const SHELVES = [84, 144, 204];
	const FLOOR_LINES = [264, 282, 302];
	/** The stops drawn on the map, along the way. */
	const STOPS = [
		[251, 92],
		[264, 74],
		[283, 82],
		[297, 64],
		[316, 72],
		[329, 56]
	] as const;
</script>

<rect class="of-travel-wall" x="0" y="0" width={SCENE_WIDTH} height={FLOOR_Y} />
<path class="drawn-travel-line soft" d={STRIPES.map((x) => `M${x} 20V${FLOOR_Y}`).join('')} />

<rect x="0" y="0" width={SCENE_WIDTH} height={FLOOR_Y} fill="url(#{uid}-depth)" />
<path class="beam" d="M0 0H{SCENE_WIDTH}V20H0Z" />
<path class="beam-shade" d="M0 16H{SCENE_WIDTH}V20H0Z" />
<path class="beam-light" d="M0 2H{SCENE_WIDTH}" />

<rect class="floor" x="0" y={FLOOR_Y} width={SCENE_WIDTH} height="70" />
<path class="floor-seam" d={FLOOR_LINES.map((y) => `M0 ${y}H${SCENE_WIDTH}`).join('')} />
<path
	class="floor-seam"
	d="M70 250V264M230 250V264M410 250V264M150 264V282M330 264V282M500 264V282M50 282V302M260 282V302M440 282V302M170 302V320M360 302V320"
/>
<rect class="skirting" x="0" y={FLOOR_Y - 5} width={SCENE_WIDTH} height="6" />

<!-- The map of the way, pinned on the wall. -->
<rect class="cast" x="237" y="39" width="110" height="82" rx="2" />
<rect class="of-sea ink" x="234" y="36" width="110" height="82" rx="2" />
<path
	class="of-plant ink"
	d="M240 46Q252 40 264 46Q274 52 266 60Q258 62 258 72Q262 84 254 100Q246 108 242 96Q236 84 241 70Q236 56 240 46Z"
/>
<path
	class="of-book-c ink"
	d="M280 48Q296 42 312 46Q330 44 338 54Q340 66 328 70Q322 80 312 78Q304 88 292 84Q280 78 282 66Q274 56 280 48Z"
/>
<path class="of-rug-a ink" d="M308 92Q320 86 330 92Q336 100 326 106Q312 108 308 100Z" />
<path class="of-paper ink" d="M276 100Q284 94 290 100Q292 108 284 109Q276 108 276 100Z" />
<path class="line way" d="M{STOPS.map(([x, y]) => `${x} ${y}`).join('L')}" stroke-dasharray="3 4" />
{#each STOPS as [x, y] (x)}
	<circle class="of-rug-edge ink" cx={x} cy={y} r="3" />
{/each}
<circle class="nail" cx="239" cy="41" r="1.8" />
<circle class="nail" cx="339" cy="41" r="1.8" />

<!-- The case of the keepsakes. -->
<path class="cast" d="M22 258H216L212 263H26Z" />
<rect class="furniture-dark" x="24" y="36" width="190" height="222" rx="4" />
<rect class="of-wall" x="32" y="42" width="174" height="208" />
<rect class="cast" x="32" y="42" width="174" height="10" />
<path class="furniture-seam soft" d="M90 42V204M148 42V204" />
{#each SHELVES as y (y)}
	<rect class="furniture" x="30" {y} width="178" height="7" rx="1" />
	<path class="furniture-light" d="M32 {y + 1.5}H206" />
	<path class="cast" d="M32 {y + 7}H206V{y + 11}H32Z" />
{/each}
<rect class="furniture" x="34" y="215" width="84" height="36" rx="2" />
<rect class="furniture" x="120" y="215" width="84" height="36" rx="2" />
<circle class="of-metal ink" cx="76" cy="232" r="3" />
<circle class="of-metal ink" cx="162" cy="232" r="3" />
<path class="beam" d="M18 30H220V38H18Z" />
<path class="beam-light" d="M20 32H218" />

<!-- The standing lamp. -->
<ellipse class="of-iron ink" cx="366" cy="260" rx="15" ry="3.5" />
<path class="coat-arm" d="M366 258V186" />
<path class="bulb" d="M358 186Q366 196 374 186Z" />
<path class="of-rug-b ink" d="M350 187L357 160H375L382 187Q366 191 350 187Z" />
<path class="line soft" d="M362 162L360 187M370 162L372 187" />

<!-- The hooks, the shelf, the low cabinet. -->
<circle class="peg" cx="376" cy="44" r="3.6" />
<circle class="peg" cx="468" cy="32" r="3.6" />
<path class="bracket" d="M418 153V164L430 153ZM518 153V164L506 153Z" />
<rect class="furniture" x="406" y="146" width="124" height="7" rx="2" />
<path class="furniture-light" d="M408 147.5H528" />
<path class="cast" d="M394 258H546L542 263H398Z" />
<rect class="furniture" x="398" y="212" width="142" height="46" rx="2" />
<rect class="beam" x="392" y="208" width="154" height="7" rx="2" />
<path class="beam-light" d="M394 209.5H544" />
<path class="furniture-seam" d="M445 218V256M493 218V256" />
<path
	class="of-furniture-dark"
	d="M421.5 228L424 234L430 236L424 238L421.5 244L419 238L413 236L419 234ZM469 228L471.5 234L477.5 236L471.5 238L469 244L466.5 238L460.5 236L466.5 234ZM516.5 228L519 234L525 236L519 238L516.5 244L514 238L508 236L514 234Z"
/>

<!-- The rug: a compass rose. -->
<ellipse class="rug-edge" cx="285" cy="294" rx="96" ry="17" />
<ellipse class="of-rug-base" cx="285" cy="293.5" rx="85" ry="13.4" />
<path class="of-rug-c" d="M285 281L296 291L362 293.5L296 296L285 306L274 296L208 293.5L274 291Z" />
<path
	class="of-book-b soft"
	d="M285 293.5L285 281L296 291ZM285 293.5L362 293.5L296 296ZM285 293.5L285 306L274 296ZM285 293.5L208 293.5L274 291Z"
/>
