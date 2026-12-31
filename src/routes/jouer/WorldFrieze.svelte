<script lang="ts">
	interface Props {
		/** The theme of the world (`themeId`); a theme without a motif leaves the band empty. */
		theme: string;
	}

	interface Motif {
		/** Width of the drawing that repeats, in pixels; the band is 80 high, the ground at its foot. */
		readonly width: number;
		/** Shapes filled with the colour of the frieze. */
		readonly fills?: string;
		/** Lines drawn with it. */
		readonly lines?: string;
		/** Shapes cut out of the fills, in the colour of the ground. */
		readonly gaps?: string;
	}

	/** A plant of the dinosaurs: a leaning stem and its leaves, shorter towards the top. */
	function fern(x: number, lean: number, leaves: number): string {
		const steps = Array.from({ length: leaves }, (_, index) => index + 1);
		const at = (step: number) => ({ x: x + (lean * step * step) / leaves, y: 80 - step * 9 });
		const top = at(leaves + 1);
		const stem = `M${x} 80Q${x} ${(80 + top.y) / 2} ${top.x} ${top.y}`;
		return steps.reduce((path, step) => {
			const { x: left, y } = at(step);
			const reach = 18 - step * 2;
			return `${path}M${left - reach} ${y - 7}L${left} ${y}L${left + reach} ${y - 7}`;
		}, stem);
	}

	/** A star of four points. */
	function star(x: number, y: number, size: number): string {
		return (
			`M${x} ${y - size}Q${x} ${y} ${x + size} ${y}Q${x} ${y} ${x} ${y + size}` +
			`Q${x} ${y} ${x - size} ${y}Q${x} ${y} ${x} ${y - size}Z`
		);
	}

	function disc(x: number, y: number, radius: number): string {
		const across = radius * 2;
		return `M${x - radius} ${y}a${radius} ${radius} 0 1 0 ${across} 0a${radius} ${radius} 0 1 0 ${-across} 0Z`;
	}

	/** One band per theme of world, a drawing of its place that repeats along the page. */
	const MOTIFS: Readonly<Record<string, Motif>> = {
		dinos: {
			width: 260,
			lines: fern(60, 0, 6) + fern(52, -5, 4) + fern(68, 5, 4) + fern(190, 3, 4) + fern(182, -4, 3)
		},
		cuisine: {
			width: 56,
			fills: 'M0 24H28V52H0ZM28 52H56V80H28Z',
			lines: 'M0 22H56'
		},
		espace: {
			width: 280,
			fills:
				star(40, 34, 14) +
				star(150, 60, 9) +
				star(236, 24, 11) +
				disc(92, 62, 3) +
				disc(118, 22, 3) +
				disc(196, 40, 3) +
				disc(14, 66, 2) +
				disc(262, 64, 3)
		},
		animaux: {
			width: 44,
			fills: 'M10 80V34L22 22L34 34V80Z',
			lines: 'M0 46H44M0 66H44'
		},
		vehicules: {
			width: 120,
			fills: 'M0 40H120V80H0Z',
			gaps: 'M24 57H84V63H24Z'
		},
		general: {
			width: 220,
			lines: 'M24 32H80V70H24ZM24 32L52 54L80 32M134 40L188 28L196 64L142 76ZM134 40L166 54L188 28'
		}
	};

	let { theme }: Props = $props();

	const PATTERN_ID = 'world-frieze';

	const motif = $derived(MOTIFS[theme]);
</script>

<!-- A picture of the place at the foot of the page, still, never under a text (V-03). -->
<svg class="frieze" focusable="false" aria-hidden="true" data-world-frieze data-effect>
	{#if motif}
		<defs>
			<pattern id={PATTERN_ID} width={motif.width} height="80" patternUnits="userSpaceOnUse">
				{#if motif.lines}<path class="line" d={motif.lines} />{/if}
				{#if motif.fills}<path class="fill" d={motif.fills} />{/if}
				{#if motif.gaps}<path class="gap" d={motif.gaps} />{/if}
			</pattern>
		</defs>
		<rect width="100%" height="100%" fill="url(#{PATTERN_ID})" />
	{/if}
</svg>

<style>
	.frieze {
		display: block;
		inline-size: 100%;
		block-size: var(--dd-size-world-frieze);
		opacity: var(--dd-opacity-world-frieze);
		pointer-events: none;
	}

	.fill {
		fill: var(--dd-color-world-frieze);
	}

	.gap {
		fill: var(--dd-color-world-ground);
	}

	.line {
		fill: none;
		stroke: var(--dd-color-world-frieze);
		stroke-width: var(--dd-border-width-target);
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
