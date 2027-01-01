<script lang="ts" module>
	/** One stroke drawing on 24 × 24 per name: the rooms, the moods, the tools and the families. */
	export const HIDEOUT_ICONS: Readonly<Record<string, string>> = {
		tree: 'M4 11L12 4L20 11M6 10V18H18V10M12 18V13M9 13H15M12 18V22',
		kitchen: 'M4 11H20V15Q20 20 15 20H9Q4 20 4 15ZM2 13H4M20 13H22M9 8Q7 6 9 4M14 8Q12 6 14 4',
		stars: 'M12 3L14.6 9L21 9.600L16.2 13.800L17.7 20L12 16.700L6.3 20L7.8 13.800L3 9.600L9.4 9Z',
		garden: 'M12 21V11M12 15Q6 15 5 9Q11 9 12 15M12 12Q12 5 19 4Q19 11 12 12M6 21H18',
		garage: 'M3 21V9L12 4L21 9V21M6 21V12H18V21M6 15H18M6 18H18',
		post: 'M3 6H21V18H3ZM3 7L12 14L21 7',
		travel: 'M4 8H20V20H4ZM9 8V5Q9 4 10 4H14Q15 4 15 5V8M4 13H20M12 12V15',
		day: 'M12 8A4 4 0 1 0 12.01 8M12 2V4.500M12 19.500V22M2 12H4.500M19.5 12H22M5 5L6.7 6.700M17.3 17.300L19 19M5 19L6.7 17.300M17.3 6.700L19 5',
		evening: 'M19 14.500A8 8 0 1 1 10 4A6.5 6.5 0 0 0 19 14.500Z',
		party:
			'M2 6Q12 11 22 6M4 7L6 13L9 8.500M10 9L12 15L14.5 9M15.5 8.500L19 13L20 7M6 19H6.010M12 20H12.010M18 18H18.01',
		undo: 'M8 5L3 10L8 15M3.5 10H14Q20 10 20 15.500Q20 20 14 20H10',
		store: 'M4 10H20V20H4ZM3 6H21V10H3ZM10 13.500H14',
		move: 'M12 3V21M3 12H21M9.5 5.500L12 3L14.5 5.500M9.5 18.500L12 21L14.5 18.500M5.5 9.500L3 12L5.5 14.500M18.5 9.500L21 12L18.5 14.5',
		flip: 'M12 3V21M9 7L3 17H9ZM15 7L21 17H15Z',
		larger: 'M4 20L20 4M13 4H20V11M4 13V20H11',
		smaller: 'M4 20L11 13M5 13H11V19M20 4L13 11M13 5V11H19',
		left: 'M20 12H4M10 6L4 12L10 18',
		right: 'M4 12H20M14 6L20 12L14 18',
		up: 'M12 20V4M6 10L12 4L18 10',
		down: 'M12 4V20M6 14L12 20L18 14',
		all: 'M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z',
		wear: 'M5 17Q5 8 12 8Q19 8 19 17M3 17H21M12 8V5',
		medals: 'M8 3L11 10M16 3L13 10M12 9.500A5.5 5.5 0 1 0 12.01 9.500M12 13V17',
		keys: 'M4 6H20V19H4ZM7 8H17V15H7ZM12 10V13',
		souvenirs: 'M4 8H20V20H4ZM9 8V5Q9 4 10 4H14Q15 4 15 5V8M4 13H20M12 12V15'
	};
</script>

<script lang="ts">
	interface Props {
		name: string;
	}

	let { name }: Props = $props();
</script>

<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
	<path d={HIDEOUT_ICONS[name] ?? ''} />
</svg>

<style>
	svg {
		flex: none;
		inline-size: var(--dd-size-icon);
		block-size: var(--dd-size-icon);
		fill: transparent;
		stroke: currentColor;
		stroke-width: var(--dd-border-width-thick);
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	path {
		vector-effect: non-scaling-stroke;
	}
</style>
