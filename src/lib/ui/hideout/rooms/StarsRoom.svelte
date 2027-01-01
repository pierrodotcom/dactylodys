<script lang="ts">
	/* « La chambre aux étoiles »: a round window on space, a shelf shaped as a rocket, a telescope. */
	import { SCENE_WIDTH } from '../places';
	import { circlePath, FLOOR_Y } from './drawing';

	interface Props {
		/** Prefix of the gradients the scene defines. */
		uid: string;
	}

	let { uid }: Props = $props();

	/** Panels of the walls: a seam every so often, a bolt at each end. */
	const SEAMS = [72, 172, 356, 440];
	const STARS = [
		[258, 66, 1.6],
		[272, 118, 1.3],
		[300, 58, 1.2],
		[318, 78, 1.7],
		[246, 94, 1.2],
		[312, 120, 1.4],
		[284, 76, 1]
	] as const;
	const WALL_STARS = [
		[36, 62, 6],
		[88, 44, 4],
		[244, 158, 4],
		[352, 130, 5],
		[428, 78, 4],
		[534, 54, 5],
		[62, 102, 3]
	] as const;

	function star([x, y, r]: readonly [number, number, number]): string {
		const s = r * 0.3;
		return `M${x} ${y - r}L${x + s} ${y - s}L${x + r} ${y}L${x + s} ${y + s}L${x} ${y + r}L${x - s} ${y + s}L${x - r} ${y}L${x - s} ${y - s}Z`;
	}
</script>

<rect class="of-stars-wall" x="0" y="0" width={SCENE_WIDTH} height={FLOOR_Y} />
<path class="drawn-stars-seam soft" d={SEAMS.map((x) => `M${x} 20V${FLOOR_Y}`).join('')} />
<path class="drawn-stars-seam soft" d="M0 178H{SCENE_WIDTH}" />
<path class="of-star" d={WALL_STARS.map(star).join('')} />
<rect x="0" y="0" width={SCENE_WIDTH} height={FLOOR_Y} fill="url(#{uid}-depth)" />

<path class="beam" d="M0 0H{SCENE_WIDTH}V20H0Z" />
<path class="beam-shade" d="M0 16H{SCENE_WIDTH}V20H0Z" />
<path class="beam-light" d="M0 2H{SCENE_WIDTH}" />

<!-- The floor. -->
<rect class="of-stars-floor" x="0" y={FLOOR_Y} width={SCENE_WIDTH} height="70" />
<path
	class="drawn-stars-seam soft"
	d="M0 268H{SCENE_WIDTH}M0 292H{SCENE_WIDTH}M120 250L92 320M280 250V320M440 250L468 320"
/>
<rect class="skirting" x="0" y={FLOOR_Y - 5} width={SCENE_WIDTH} height="6" />

<!-- The round window: a planet and its ring among the stars. -->
<path class="beam" d={circlePath(285, 92, 53)} />
<path class="of-stars-night ink" d={circlePath(285, 92, 44)} />
{#each STARS as [cx, cy, r] (cx)}
	<circle class="of-star" {cx} {cy} {r} />
{/each}
<circle class="of-rug-a ink" cx="288" cy="96" r="15" />
<path class="of-light soft" d="M276 92Q288 86 301 91Q302 95 302 97Q288 92 274 98Z" />
<path class="iron-line" d="M268 102Q262 110 282 105Q304 98 310 89Q311 84 302 86" />
<circle class="of-saucer ink" cx="260" cy="82" r="5" />
{#each [0, 1, 2, 3, 4, 5, 6, 7] as i (i)}
	{@const angle = ((i * 45 + 22.5) * Math.PI) / 180}
	<circle class="bolt" cx={285 + Math.cos(angle) * 48.5} cy={92 + Math.sin(angle) * 48.5} r="1.8" />
{/each}

<!-- The shelf and its brackets. -->
<path class="bracket" d="M34 139V151L47 139ZM110 139V151L97 139Z" />
<rect class="furniture" x="20" y="132" width="104" height="7" rx="2" />
<path class="furniture-light" d="M22 133.5H122" />

<!-- The moon lamp on its foot. -->
<ellipse class="of-iron ink" cx="60" cy="260" rx="15" ry="3.5" />
<path class="coat-arm" d="M60 258V210" />
<circle class="of-bulb ink" cx="60" cy="196" r="15" />
<circle class="of-book-c soft" cx="55" cy="192" r="3.6" />
<circle class="of-book-c soft" cx="66" cy="200" r="2.6" />
<circle class="of-book-c soft" cx="64" cy="188" r="1.8" />

<!-- The trunk, a comet on it. -->
<path class="cast" d="M92 258H186L182 263H96Z" />
<rect class="of-book-b ink" x="98" y="222" width="80" height="36" rx="3" />
<path class="of-metal ink" d="M110 222H118V258H110ZM158 222H166V258H158Z" />
<rect class="of-book-a ink" x="94" y="216" width="88" height="9" rx="3" />
<path class="of-star" d={star([144, 240, 8])} />
<path class="iron-line soft" d="M124 246L135 242M126 251L138 246" />

<!-- The telescope on its three legs. -->
<path class="cast" d="M352 260H424L418 264H358Z" />
<path class="coat-arm" d="M388 206L364 260M388 206V258M388 206L412 260" />
<g transform="rotate(-28 388 198)">
	<rect class="of-rug-c ink" x="352" y="190" width="52" height="16" rx="3" />
	<rect class="of-metal ink" x="400" y="187" width="20" height="22" rx="3" />
	<rect class="of-iron ink" x="342" y="193" width="12" height="10" rx="2" />
	<path class="beam-light" d="M356 194H398" />
</g>
<circle class="of-iron ink" cx="388" cy="206" r="5" />

<!-- The rocket: a bookcase of two shelves. -->
<path class="cast" d="M440 258H532L526 263H446Z" />
<path class="of-rug-a ink" d="M456 206Q438 222 438 258H456ZM516 206Q534 222 534 258H516Z" />
<path class="of-rug-a ink" d="M486 54Q510 74 518 98H454Q462 74 486 54Z" />
<path class="of-light soft" d="M484 62Q468 78 463 92H472Q474 76 486 64Z" />
<path class="of-paper ink" d="M454 98H518V258H454Z" />
<path class="of-furniture-dark ink" d="M461 104H511V150H461ZM461 157H511V208H461Z" />
<rect class="furniture" x="456" y="150" width="60" height="7" rx="1" />
<rect class="furniture" x="456" y="208" width="60" height="7" rx="1" />
<path class="furniture-light" d="M458 151.5H514M458 209.5H514" />
<circle class="of-sea ink" cx="486" cy="236" r="12" />
<path class="of-light soft" d="M478 234Q480 227 487 227" />

<!-- The rug: an orbit. -->
<ellipse class="of-book-a ink" cx="285" cy="294" rx="94" ry="17" />
<ellipse class="of-stars-night" cx="285" cy="293.5" rx="82" ry="13.2" />
<ellipse class="iron-line" cx="285" cy="293.5" rx="60" ry="8.6" />
<path
	class="of-star"
	d="M285 286L289 291.500L303 293.500L289 295.500L285 301L281 295.500L267 293.500L281 291.500Z"
/>
<circle class="of-rug-c" cx="228" cy="296" r="4" />
<circle class="of-rug-b" cx="338" cy="289.5" r="3" />
