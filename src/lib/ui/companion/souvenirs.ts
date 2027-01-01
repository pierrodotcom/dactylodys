import { ovalPath, type XY } from './geometry';

/** The keepsakes of the stops of « Le grand voyage », in the 120 × 120 view box of a trophy. */
export type SouvenirSign = 'lighthouse' | 'pot' | 'snow-globe' | 'telescope';

/** The fills a piece may take: classes of `TrophyArt`. `symbol` stays cut out of the silhouette. */
type PieceFill =
	| 'disc'
	| 'disc-inner'
	| 'key-top'
	| 'key-side'
	| 'symbol'
	| 'ribbon-kitchen'
	| 'ribbon-stars'
	| 'ribbon-racing';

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
	]
};
