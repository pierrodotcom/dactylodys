import { ovalPath, type XY } from './geometry';

/** The keepsakes of the stops of « Le grand voyage », in the 120 × 120 view box of a trophy. */
export type SouvenirSign =
	| 'lighthouse'
	| 'pot'
	| 'snow-globe'
	| 'telescope'
	| 'suitcase'
	| 'submarine'
	| 'masks'
	| 'marbles'
	| 'oil-lamp'
	| 'teapot'
	| 'volcano'
	| 'balloon';

/** The fills a piece may take: classes of `TrophyArt`. `symbol` stays cut out of the silhouette. */
type PieceFill =
	| 'disc'
	| 'disc-inner'
	| 'key-top'
	| 'key-side'
	| 'symbol'
	| 'ribbon-kitchen'
	| 'ribbon-stars'
	| 'ribbon-racing'
	| 'ribbon-dinosaurs'
	| 'ribbon-zoo'
	| 'ribbon-post';

export interface SouvenirPiece {
	readonly d: string;
	readonly fill: PieceFill;
	/** How far its shade goes, in units of the drawing. */
	readonly shade?: number;
}

const circle = (cx: number, cy: number, r: number) => ovalPath(cx, cy, r, r);

/** The telescope points up to the right: a rectangle turned around the top of its tripod. */
const TILT = (-24 * Math.PI) / 180;
const PIVOT: XY = [60, 60];
function tube(x: number, y: number, width: number, height: number): string {
	const corners: readonly XY[] = [
		[x, y],
		[x + width, y],
		[x + width, y + height],
		[x, y + height]
	];
	const turned = corners.map(([cx, cy]) => {
		const [dx, dy] = [cx - PIVOT[0], cy - PIVOT[1]];
		const px = PIVOT[0] + dx * Math.cos(TILT) - dy * Math.sin(TILT);
		const py = PIVOT[1] + dx * Math.sin(TILT) + dy * Math.cos(TILT);
		return `${Math.round(px * 100) / 100} ${Math.round(py * 100) / 100}`;
	});
	return `M${turned.join('L')}Z`;
}

export const SOUVENIRS: Readonly<Record<SouvenirSign, readonly SouvenirPiece[]>> = {
	lighthouse: [
		{ d: 'M22 113C22 101 36 97 60 97C84 97 98 101 98 113Z', fill: 'key-side' },
		{ d: 'M47 46L73 46L80 102L40 102Z', fill: 'key-top', shade: 2.4 },
		{ d: 'M45.9 55L74.1 55L75.9 69L44.1 69Z', fill: 'ribbon-kitchen' },
		{ d: 'M42.8 80L77.2 80L78.9 94L41.1 94Z', fill: 'ribbon-kitchen' },
		{ d: 'M50 25L70 25L70 41L50 41Z', fill: 'disc-inner' },
		{ d: 'M41 40L79 40L79 47L41 47Z', fill: 'disc', shade: 1 },
		{ d: 'M45 26L60 10L75 26Z', fill: 'ribbon-kitchen' },
		{ d: 'M55 102L55 92C55 85 65 85 65 92L65 102Z', fill: 'symbol', shade: 0 }
	],
	pot: [
		{ d: 'M26 64L12 64L12 78L28 78L28 73L17 73L17 69L26 69Z', fill: 'disc', shade: 1 },
		{ d: 'M94 64L108 64L108 78L92 78L92 73L103 73L103 69L94 69Z', fill: 'disc', shade: 1 },
		{
			d: 'M22 56L98 56L94 98C93 107 87 112 79 112L41 112C33 112 27 107 26 98Z',
			fill: 'ribbon-kitchen',
			shade: 2.6
		},
		{ d: 'M25 50C27 35 42 29 60 29C78 29 93 35 95 50Z', fill: 'ribbon-kitchen', shade: 2 },
		{ d: 'M18 49L102 49L102 58L18 58Z', fill: 'disc', shade: 1.2 },
		{ d: circle(60, 23, 6.5), fill: 'disc', shade: 1.2 },
		{
			d: 'M60 99C42 87 46 72 54 73C57 73.4 59 75.4 60 78C61 75.4 63 73.4 66 73C74 72 78 87 60 99Z',
			fill: 'symbol',
			shade: 0
		}
	],
	'snow-globe': [
		{ d: circle(60, 50, 38), fill: 'ribbon-racing', shade: 2.4 },
		{ d: 'M25 66C38 57 82 57 95 66C89 80 76 88 60 88C44 88 31 80 25 66Z', fill: 'key-top' },
		{ d: ovalPath(60, 52, 13, 19), fill: 'symbol', shade: 0 },
		{ d: ovalPath(60, 56, 8, 13), fill: 'key-top', shade: 0.8 },
		{ d: 'M55.5 42L64.5 42L60 47.5Z', fill: 'disc', shade: 0.6 },
		{ d: ovalPath(53, 71, 5, 2.6), fill: 'disc', shade: 0.6 },
		{ d: ovalPath(67, 71, 5, 2.6), fill: 'disc', shade: 0.6 },
		{ d: circle(36, 40, 2.6), fill: 'key-top', shade: 0 },
		{ d: circle(44, 26, 2.6), fill: 'key-top', shade: 0 },
		{ d: circle(66, 21, 2.6), fill: 'key-top', shade: 0 },
		{ d: circle(82, 34, 2.6), fill: 'key-top', shade: 0 },
		{ d: circle(86, 51, 2.6), fill: 'key-top', shade: 0 },
		{ d: 'M30 84L90 84L98 107C98 110 96 112 93 112L27 112C24 112 22 110 22 107Z', fill: 'disc' }
	],
	telescope: [
		{ d: 'M55 62L63 62L44 113L35 113Z', fill: 'key-side' },
		{ d: 'M57 62L65 62L85 113L76 113Z', fill: 'key-side' },
		{ d: tube(13, 55, 16, 10), fill: 'symbol', shade: 0 },
		{ d: tube(28, 51, 30, 18), fill: 'ribbon-stars' },
		{ d: tube(55, 46, 42, 28), fill: 'ribbon-stars', shade: 2.2 },
		{ d: tube(53, 44, 7, 32), fill: 'disc', shade: 1.2 },
		{ d: tube(94, 42, 9, 36), fill: 'disc', shade: 1.2 },
		{ d: circle(60, 64, 6), fill: 'disc', shade: 1.2 }
	],
	suitcase: [
		{
			d: 'M42 40L42 24C42 19 45 16 50 16L70 16C75 16 78 19 78 24L78 40L71 40L71 24L49 24L49 40Z',
			fill: 'key-side'
		},
		{
			d: 'M22 38L98 38C104 38 108 42 108 48L108 103C108 109 104 113 98 113L22 113C16 113 12 109 12 103L12 48C12 42 16 38 22 38Z',
			fill: 'disc',
			shade: 2.6
		},
		{ d: 'M26 38L36 38L36 113L26 113Z', fill: 'ribbon-kitchen', shade: 0.8 },
		{ d: 'M84 38L94 38L94 113L84 113Z', fill: 'ribbon-kitchen', shade: 0.8 },
		{ d: circle(49, 63, 4), fill: 'symbol', shade: 0 },
		{ d: circle(71, 63, 4), fill: 'symbol', shade: 0 },
		{ d: 'M44 76L76 76C76 96 44 96 44 76Z', fill: 'symbol', shade: 0 }
	],
	submarine: [
		{ d: 'M30 105L90 105L96 113L24 113Z', fill: 'key-side' },
		{ d: 'M14 56L4 46L4 94L14 84Z', fill: 'key-side' },
		{ d: 'M62 14L82 14L82 22L70 22L70 34L62 34Z', fill: 'key-side' },
		{ d: 'M46 32L80 32L84 52L42 52Z', fill: 'disc' },
		{
			d: 'M10 72C10 54 34 46 62 46C94 46 114 56 114 73C114 92 94 105 62 105C34 105 10 92 10 72Z',
			fill: 'disc',
			shade: 2.6
		},
		{ d: circle(62, 75, 18), fill: 'key-side', shade: 1 },
		{ d: circle(62, 75, 12), fill: 'symbol', shade: 0 },
		{ d: circle(31, 74, 6), fill: 'symbol', shade: 0 },
		{ d: circle(94, 74, 6), fill: 'symbol', shade: 0 }
	],
	masks: [
		{
			d: 'M50 22C66 30 86 30 106 18C114 50 106 84 82 94C60 84 48 54 50 22Z',
			fill: 'ribbon-stars',
			shade: 2.4
		},
		{
			d: 'M62 46C66 41 72 42 75 47C71 50 66 50 62 46ZM86 44C89 38 95 37 99 41C96 46 91 47 86 44Z',
			fill: 'symbol',
			shade: 0
		},
		{ d: 'M72 78C76 66 90 64 97 72C90 71 80 73 72 78Z', fill: 'symbol', shade: 0 },
		{
			d: 'M12 40C30 50 52 48 68 34C76 66 70 102 46 113C22 106 8 76 12 40Z',
			fill: 'disc',
			shade: 2.4
		},
		{
			d: 'M21 64C25 58 33 58 36 64C32 68 25 68 21 64ZM47 61C50 55 58 54 61 59C58 64 52 65 47 61Z',
			fill: 'symbol',
			shade: 0
		},
		{
			d: 'M24 79C36 86 50 84 61 74C60 92 50 101 43 101C34 100 26 92 24 79Z',
			fill: 'symbol',
			shade: 0
		}
	],
	marbles: [
		{
			d: 'M40 36C26 54 14 78 20 98C24 110 36 113 54 113C74 113 86 110 90 98C96 78 82 54 68 36Z',
			fill: 'ribbon-zoo',
			shade: 2.8
		},
		{
			d: 'M34 16C40 22 44 12 54 16C64 12 68 22 74 16C76 26 72 32 68 36L40 36C36 32 32 26 34 16Z',
			fill: 'ribbon-zoo',
			shade: 1.4
		},
		{ d: 'M36 33L72 33L72 41L36 41Z', fill: 'disc', shade: 0.8 },
		{ d: 'M70 39C82 42 86 52 80 62L75 59C79 52 76 47 68 45Z', fill: 'disc', shade: 0.6 },
		{ d: circle(54, 78, 15), fill: 'symbol', shade: 0 },
		{ d: circle(54, 78, 8), fill: 'disc-inner', shade: 1 },
		{ d: circle(86, 100, 13), fill: 'ribbon-racing', shade: 1.6 },
		{ d: circle(105, 106, 7), fill: 'ribbon-kitchen', shade: 1 }
	],
	'oil-lamp': [
		{
			d: 'M60 14C76 34 84 46 78 60C74 70 46 70 42 60C36 46 50 38 60 14Z',
			fill: 'ribbon-kitchen',
			shade: 1.8
		},
		{ d: 'M60 36C68 48 70 54 66 62L54 62C50 54 55 48 60 36Z', fill: 'disc-inner', shade: 0 },
		{ d: 'M54 58L66 58L66 76L54 76Z', fill: 'key-top', shade: 0.6 },
		{
			d: 'M10 72C30 80 90 80 110 72C108 96 90 113 60 113C30 113 12 96 10 72Z',
			fill: 'key-side',
			shade: 2.8
		},
		{
			d: 'M30 86L38 96L46 86L54 96L62 86L70 96L78 86L86 96L90 88L92 92L86 102L78 92L70 102L62 92L54 102L46 92L38 102L27 89Z',
			fill: 'symbol',
			shade: 0
		}
	],
	teapot: [
		{
			d: 'M90 54C110 50 116 70 108 84C102 94 92 96 84 96L86 88C98 88 104 80 103 71C102 62 96 61 90 63Z',
			fill: 'disc',
			shade: 1
		},
		{ d: 'M32 82C18 82 20 58 6 52L10 44C28 48 28 66 38 66Z', fill: 'disc', shade: 1 },
		{ d: 'M38 48C22 62 22 92 36 105L84 105C98 92 98 62 82 48Z', fill: 'disc', shade: 2.6 },
		{ d: 'M36 105L84 105L88 113L32 113Z', fill: 'key-side', shade: 0.8 },
		{ d: 'M40 46C44 32 54 30 60 22C66 30 76 32 80 46Z', fill: 'disc-inner', shade: 1.4 },
		{ d: 'M35 45L85 45L85 52L35 52Z', fill: 'key-side', shade: 0.8 },
		{ d: circle(60, 18, 6), fill: 'ribbon-dinosaurs', shade: 1 },
		{
			d: 'M60 62L68 77L60 92L52 77ZM40 70L45 77L40 84L35 77ZM80 70L85 77L80 84L75 77Z',
			fill: 'symbol',
			shade: 0
		}
	],
	volcano: [
		{
			d: 'M42 30C30 28 32 12 44 14C48 4 68 2 74 12C88 10 92 26 80 31C70 36 50 36 42 30Z',
			fill: 'key-top',
			shade: 1.6
		},
		{
			d: 'M44 42L76 42C84 68 98 94 112 113L8 113C22 94 36 68 44 42Z',
			fill: 'key-side',
			shade: 2.8
		},
		{
			d: 'M44 42L76 42C79 52 83 61 87 70C80 78 76 64 70 70C68 88 56 86 55 72C50 64 46 80 36 68C40 58 42 50 44 42Z',
			fill: 'ribbon-kitchen',
			shade: 1.6
		},
		{ d: circle(47, 92, 5), fill: 'symbol', shade: 0 },
		{ d: circle(73, 92, 5), fill: 'symbol', shade: 0 },
		{ d: 'M52 101L68 101C67 109 53 109 52 101Z', fill: 'symbol', shade: 0 }
	],
	balloon: [
		{ d: 'M46 74L50 74L54 94L50 94ZM74 74L70 74L66 94L70 94Z', fill: 'key-side', shade: 0.4 },
		{
			d: 'M60 6C88 6 102 24 98 46C95 62 82 70 76 78L44 78C38 70 25 62 22 46C18 24 32 6 60 6Z',
			fill: 'ribbon-racing',
			shade: 2.8
		},
		{
			d: 'M60 6C72 12 76 28 75 46C74 60 70 70 67 78L53 78C50 70 46 60 45 46C44 28 48 12 60 6Z',
			fill: 'disc',
			shade: 1.4
		},
		{ d: 'M22 42L98 42L98 50L22 50Z', fill: 'ribbon-kitchen', shade: 0.8 },
		{ d: 'M43 92L77 92L73 113L47 113Z', fill: 'key-side', shade: 1.4 },
		{ d: 'M44 98L76 98L75 103L45 103Z', fill: 'symbol', shade: 0 }
	]
};
