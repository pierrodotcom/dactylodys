/*
 * The second set of surprise scenes of « Décollage » (ADR-116), in the 520 x 220 space of the sky:
 * the astres at 70 and 440, 130 high, 39 in radius; the rocket in flight from 280 to 392, or landed
 * on the right one. Each scene keeps to the sky between them, from 112 to 276, and to the top.
 */
import {
	blob,
	box,
	eye,
	form,
	joined,
	limb,
	mark,
	oval,
	part,
	poly,
	shut,
	smile,
	stroke,
	type Form,
	type Node,
	type Tone
} from '../shared/art/art';
import { roundedStarPath } from '$lib/ui/companion/geometry';

/** The bubble of a helmet, over the head it covers. */
const helmet = (x: number, y: number, r: number): Node =>
	form(oval(x, y, r), 'glass', {
		clear: true,
		shade: 0,
		lights: [
			limb(
				[
					[x - r * 0.72, y - r * 0.1],
					[x - r * 0.52, y - r * 0.5],
					[x - r * 0.18, y - r * 0.74]
				],
				r * 0.07
			)
		]
	});

/** A floating rock to stand on, its top flat at `y`. */
const rock = (x: number, y: number, half: number): Node =>
	form(
		blob([
			[x - half, y],
			[x - half * 0.5, y - 3],
			[x + half * 0.5, y - 3],
			[x + half, y],
			[x + half * 0.9, y + 12],
			[x + half * 0.4, y + 24],
			[x - half * 0.1, y + 30],
			[x - half * 0.6, y + 20],
			[x - half * 0.95, y + 10]
		]),
		'grey',
		{
			shade: 7,
			marks: [
				mark(oval(x - half * 0.4, y + 9, half * 0.16, 4), 'steel'),
				mark(oval(x + half * 0.3, y + 12, half * 0.12, 3.4), 'steel')
			]
		}
	);

const flame = (x: number, y: number, size: number): Node =>
	part(
		[
			form('M0 -9C-16 -12 -26 -4 -40 0C-26 4 -16 12 0 9Z', 'rust', { shade: 0 }),
			mark('M0 -6C-12 -8 -18 -3 -28 0C-18 3 -12 8 0 6Z', 'yellow'),
			mark('M0 -3C-6 -4 -10 -1.6 -15 0C-10 1.6 -6 4 0 3Z', 'white')
		],
		'shake',
		1,
		`translate(${x} ${y}) scale(${size})`
	);

/* ------------------------------------------------------------------ Overtaken by a snail */

const snail: Node[] = [
	part(
		[
			flame(146, 108, 1.1),
			flame(142, 138, 1.3),
			form(box(138, 98, 20, 18, 4), 'steel', { shade: 3 }),
			form(box(134, 128, 20, 20, 4), 'steel', { shade: 3 }),
			form(
				blob([
					[128, 190],
					[150, 172],
					[196, 168],
					[220, 150],
					[224, 118],
					[234, 100],
					[254, 96],
					[268, 112],
					[266, 140],
					[256, 172],
					[238, 192],
					[180, 197]
				]),
				'peach',
				{ shade: 7 }
			),
			form(oval(188, 122, 44, 42), 'red', { shade: 9, lights: [oval(166, 98, 6, 11, 42)] }),
			stroke(
				'M188 126C194 126 196 118 189 115C178 111 170 122 174 133C180 146 202 146 210 132C218 114 206 94 186 94C164 94 152 110 154 128',
				'wide',
				'yellow'
			),
			form(
				limb(
					[
						[242, 100],
						[238, 82],
						[232, 68]
					],
					4
				),
				'peach',
				{ shade: 0 }
			),
			form(
				limb(
					[
						[258, 100],
						[260, 82],
						[264, 66]
					],
					4
				),
				'peach',
				{ shade: 0 }
			),
			...eye(231, 62, 9, { look: [1, 0], iris: 'moss' }),
			...eye(265, 60, 9, { look: [1, 0], iris: 'moss' }),
			mark(oval(240, 124, 6, 4), 'coral'),
			...smile(254, 120, 8, 6),
			form(
				blob([
					[226, 142],
					[242, 148],
					[262, 140],
					[262, 150],
					[242, 158],
					[224, 152]
				]),
				'blue',
				{ shade: 2 }
			),
			form(
				blob([
					[228, 146],
					[206, 152],
					[192, 146],
					[180, 156],
					[200, 164],
					[226, 154]
				]),
				'blue',
				{ shade: 2 }
			),
			stroke('M138 192Q146 186 154 193M168 195Q176 189 184 196M198 195Q206 189 214 194', 'thin')
		],
		'from-left',
		0
	),
	part([stroke('M118 84L84 84M112 164L76 164M108 184L88 184', 'wide', 'glass')], 'from-left', 1)
];

/* ------------------------------------------------------------------ A cat the size of a planet */

const cat: Node[] = [
	part(
		[
			form(
				limb(
					[
						[140, 226],
						[116, 190],
						[124, 158],
						[112, 134]
					],
					11,
					7
				),
				'orange',
				{ shade: 3 }
			)
		],
		'swing',
		2
	),
	part(
		[
			form(
				blob([
					[134, 236],
					[140, 186],
					[164, 160],
					[216, 160],
					[240, 186],
					[246, 236]
				]),
				'orange',
				{ shade: 8 }
			),
			form(
				poly(
					[
						[148, 102],
						[146, 42],
						[186, 72]
					],
					6
				),
				'orange',
				{ shade: 4, marks: [mark('M154 92L153 58L176 76Z', 'pink')] }
			),
			form(
				poly(
					[
						[234, 102],
						[236, 42],
						[196, 72]
					],
					6
				),
				'orange',
				{ shade: 4, marks: [mark('M228 92L229 58L206 76Z', 'pink')] }
			),
			form(
				blob([
					[191, 66],
					[226, 72],
					[246, 100],
					[240, 134],
					[214, 152],
					[191, 155],
					[168, 152],
					[142, 134],
					[136, 100],
					[156, 72]
				]),
				'orange',
				{
					shade: 9,
					marks: [
						mark(
							poly(
								[
									[184, 60],
									[198, 60],
									[191, 90]
								],
								2
							),
							'rust'
						),
						mark(
							poly(
								[
									[166, 64],
									[176, 62],
									[176, 82]
								],
								2
							),
							'rust'
						),
						mark(
							poly(
								[
									[216, 64],
									[206, 62],
									[206, 82]
								],
								2
							),
							'rust'
						),
						mark(
							poly(
								[
									[132, 112],
									[156, 116],
									[132, 122]
								],
								2
							),
							'rust'
						),
						mark(
							poly(
								[
									[250, 112],
									[226, 116],
									[250, 122]
								],
								2
							),
							'rust'
						),
						mark(oval(191, 138, 22, 14), 'cream')
					],
					lights: [oval(154, 90, 4, 9, 30)]
				}
			),
			...eye(171, 110, 13, { look: [1, 0.1], iris: 'green' }),
			...eye(212, 110, 13, { look: [1, 0.1], iris: 'green' }),
			form(
				blob([
					[186, 127],
					[197, 127],
					[191.5, 133]
				]),
				'pink',
				{ edge: 'thin', shade: 0 }
			),
			stroke('M191.5 133Q190 142 181 140M191.5 133Q193 142 202 140'),
			stroke('M158 130L130 124M158 136L132 138M224 130L252 124M224 136L250 138', 'thin', 'white'),
			form(
				blob([
					[160, 158],
					[191, 166],
					[222, 158],
					[222, 168],
					[191, 177],
					[160, 168]
				]),
				'blue',
				{ shade: 2 }
			),
			form(oval(191, 176, 8), 'yellow', { shade: 2 })
		],
		'rise',
		0
	),
	part(
		[
			form(
				limb(
					[
						[226, 190],
						[254, 178],
						[270, 152]
					],
					15,
					13
				),
				'orange',
				{ shade: 4, marks: [mark('M236 170L250 196L258 190L244 166Z', 'rust')] }
			),
			form(oval(273, 146, 17, 15), 'cream', { shade: 4 }),
			stroke('M266 134L267 143M274 132L274 142M282 135L280 144', 'thick')
		],
		'swing',
		1
	)
];

/* ------------------------------------------------------------------ The moon is a banana */

const banana: Node[] = [
	part(
		[
			form(
				blob([
					[142, 62],
					[152, 50],
					[160, 56],
					[160, 88],
					[178, 122],
					[212, 144],
					[244, 148],
					[250, 158],
					[240, 170],
					[204, 172],
					[164, 152],
					[142, 116],
					[136, 86]
				]),
				'yellow',
				{
					shade: 9,
					lights: [
						limb(
							[
								[146, 88],
								[154, 118],
								[176, 144]
							],
							2.6
						)
					]
				}
			),
			form(
				blob([
					[142, 62],
					[144, 48],
					[152, 42],
					[158, 48],
					[158, 58]
				]),
				'brown',
				{ shade: 2 }
			),
			form(
				blob([
					[212, 142],
					[236, 128],
					[258, 130],
					[270, 142],
					[266, 156],
					[246, 164],
					[216, 166]
				]),
				'cream',
				{ shade: 4 }
			),
			form(
				blob([
					[222, 142],
					[218, 122],
					[230, 104],
					[238, 108],
					[236, 126],
					[240, 144]
				]),
				'yellow',
				{ shade: 3 }
			),
			form(
				blob([
					[216, 164],
					[232, 164],
					[252, 176],
					[254, 194],
					[244, 196],
					[232, 184],
					[214, 174]
				]),
				'yellow',
				{ shade: 3 }
			),
			stroke('M262 134Q256 142 262 150', 'thin'),
			mark(oval(168, 142, 3, 2), 'gold'),
			mark(oval(156, 112, 2, 3.4), 'gold')
		],
		'swing',
		0
	),
	part(
		[
			form(
				limb(
					[
						[182, 108],
						[156, 116],
						[150, 140],
						[166, 146]
					],
					3.4,
					2.6
				),
				'wood',
				{ shade: 0 }
			),
			form(
				blob([
					[184, 76],
					[206, 74],
					[216, 96],
					[210, 122],
					[188, 124],
					[178, 102]
				]),
				'wood',
				{ shade: 5, marks: [mark(oval(200, 102, 10, 15), 'blush')] }
			),
			form(
				limb(
					[
						[192, 120],
						[212, 130],
						[224, 122]
					],
					6,
					5
				),
				'wood',
				{ shade: 2 }
			),
			form(
				limb(
					[
						[208, 86],
						[226, 96],
						[238, 88]
					],
					5.4,
					4.6
				),
				'wood',
				{ shade: 2 }
			),
			form(oval(241, 86, 6.4), 'blush', { shade: 0 }),
			form(oval(170, 52, 8, 9), 'wood', {
				shade: 0,
				marks: [mark(oval(170, 52, 4.6, 5.4), 'blush')]
			}),
			form(oval(228, 52, 8, 9), 'wood', {
				shade: 0,
				marks: [mark(oval(228, 52, 4.6, 5.4), 'blush')]
			}),
			form(oval(199, 50, 27, 25), 'wood', { shade: 5 }),
			form(
				blob([
					[199, 36],
					[212, 32],
					[220, 44],
					[216, 54],
					[220, 64],
					[199, 74],
					[178, 64],
					[182, 54],
					[178, 44],
					[186, 32]
				]),
				'blush',
				{ edge: 'thin', shade: 0 }
			),
			...eye(190, 48, 6.4, { look: [0.6, 0.6] }),
			...eye(208, 48, 6.4, { look: [0.6, 0.6] }),
			...smile(199, 61, 8, 5),
			helmet(199, 50, 38),
			form(box(178, 82, 42, 9, 4), 'steel', { shade: 2 })
		],
		'drop',
		1
	)
];

/* ------------------------------------------------------------------ Shh, the moon sleeps */

const nap: Node[] = [
	part(
		[
			form(
				'M214 42C176 30 130 56 130 106C130 156 180 184 222 164C188 160 168 138 170 106C172 76 190 54 214 42Z',
				'yellow',
				{
					shade: 8,
					lights: [
						limb(
							[
								[142, 84],
								[138, 108],
								[146, 132]
							],
							3
						)
					]
				}
			),
			form(oval(171, 113, 11, 9, 20), 'yellow', { shade: 3 }),
			mark(oval(158, 140, 9, 6), 'orange'),
			shut(160, 104, 10, false),
			stroke('M150 88Q158 82 166 86'),
			form(oval(170, 134, 5, 6), 'ink', { shade: 0 }),
			form(
				blob(
					[
						[136, 76],
						[150, 46],
						[184, 24],
						[222, 26],
						[254, 54],
						[266, 88],
						[258, 92],
						[240, 68],
						[222, 56],
						[214, 62],
						[176, 64]
					],
					0.14
				),
				'violet',
				{
					shade: 6,
					marks: [
						mark(roundedStarPath(170, 48, 6, 2.8), 'yellow'),
						mark(roundedStarPath(200, 38, 6, 2.8), 'yellow'),
						mark(roundedStarPath(232, 50, 5, 2.4), 'yellow')
					]
				}
			),
			form(
				limb(
					[
						[134, 80],
						[172, 62],
						[216, 56]
					],
					6.4
				),
				'white',
				{ shade: 3 }
			),
			form(oval(262, 98, 11), 'white', { shade: 3 })
		],
		'nod',
		0
	),
	part(
		[
			form(oval(193, 124, 15, 14), 'glass', {
				clear: true,
				shade: 0,
				lights: [oval(187, 118, 3, 4, 30)]
			})
		],
		'inflate',
		1
	),
	part(
		[
			stroke('M284 66L302 66L284 88L302 88', 'wide', 'glass'),
			stroke('M312 28L338 28L312 58L338 58', 'wide', 'glass')
		],
		'rise',
		1
	),
	part(
		[
			...[222, 232, 250, 260].map((x, index) =>
				form(
					limb(
						[
							[x, 192],
							[x + (index < 2 ? -5 : 5), 210]
						],
						2.6
					),
					'slate',
					{ shade: 0 }
				)
			),
			joined(
				...(
					[
						[220, 176, 10],
						[232, 166, 12],
						[248, 164, 12],
						[262, 172, 11],
						[256, 186, 12],
						[238, 188, 13],
						[224, 186, 10],
						[242, 177, 14]
					] as const
				).map(([x, y, r]) => form(oval(x, y, r), 'white', { shade: 2 }))
			),
			form(
				blob([
					[266, 160],
					[278, 156],
					[290, 164],
					[294, 178],
					[284, 184],
					[272, 176]
				]),
				'slate',
				{ shade: 2 }
			),
			form(oval(267, 166, 4, 8, 50), 'slate', { shade: 0 }),
			stroke('M276 168Q280 172 284 168', 'thick', 'white'),
			form(oval(270, 156, 8, 6), 'white', { shade: 0 })
		],
		'hop',
		2
	)
];

/* ------------------------------------------------------------------ Where the lost socks go */

const sock = (x: number, y: number, angle: number, tone: Tone, trim: Tone, pattern: Form): Node =>
	part(
		[
			form(
				blob(
					[
						[-9, -24],
						[9, -24],
						[10, 0],
						[24, 8],
						[26, 20],
						[8, 22],
						[-8, 16],
						[-10, 0]
					],
					0.14
				),
				tone,
				{
					shade: 3,
					marks: [pattern, mark(oval(24, 15, 8, 9), trim), mark(oval(-7, 16, 7, 7), trim)]
				}
			),
			form(box(-11, -30, 22, 9, 3), trim, { shade: 0 })
		],
		undefined,
		undefined,
		`translate(${x} ${y}) rotate(${angle})`
	);

const STRIPES = 'M-14 -16L14 -16L14 -11L-14 -11ZM-14 -5L14 -5L14 0L-14 0Z';
const DOTS = [oval(-3, -14, 2.6), oval(5, -6, 2.6), oval(-3, 3, 2.6), oval(8, 9, 2.6)].join('');

const socks: Node[] = [
	part(
		[
			form(box(122, 88, 94, 112, 10), 'white', { shade: 9 }),
			form(box(128, 94, 82, 18, 4), 'grey', { edge: 'thin', shade: 0 }),
			form(oval(198, 103, 6), 'red', { edge: 'thin', shade: 0 }),
			form(box(134, 99, 26, 8, 2), 'night', { edge: 'none', shade: 0 }),
			mark(oval(174, 103, 3), 'green'),
			form(oval(168, 155, 34), 'steel', { shade: 4 }),
			form(oval(168, 155, 25), 'night', {
				shade: 0,
				marks: [
					form('M140 160Q154 150 168 160Q182 170 196 158L196 184L140 184Z', 'sky', {
						edge: 'none',
						shade: 0
					}),
					mark(oval(160, 168, 3), 'white'),
					mark(oval(176, 174, 4), 'white')
				]
			}),
			form(box(130, 198, 16, 8, 2), 'steel', { shade: 0 }),
			form(box(192, 198, 16, 8, 2), 'steel', { shade: 0 }),
			stroke('M124 180Q104 184 106 204Q108 214 98 212', 'wide', 'steel')
		],
		'shake',
		1
	),
	part(
		[
			sock(188, 138, 42, 'red', 'white', mark(STRIPES, 'white')),
			sock(240, 110, 24, 'green', 'yellow', mark(DOTS, 'yellow')),
			sock(222, 48, -24, 'violet', 'orange', mark(STRIPES, 'lilac')),
			sock(168, 46, 14, 'sky', 'rose', mark(DOTS, 'white')),
			sock(286, 50, 60, 'orange', 'blue', mark(STRIPES, 'yellow')),
			sock(252, 182, 96, 'pink', 'moss', mark(DOTS, 'rose'))
		],
		'from-left',
		1
	)
];

/* ------------------------------------------------------------------ The bus stop */

const alien = (x: number, y: number, tone: Tone, height: number): Node[] => [
	form(
		limb(
			[
				[x - 6, y - 2],
				[x - 7, y - 12]
			],
			4
		),
		tone,
		{ shade: 0 }
	),
	form(
		limb(
			[
				[x + 6, y - 2],
				[x + 7, y - 12]
			],
			4
		),
		tone,
		{ shade: 0 }
	),
	form(
		blob([
			[x - 12, y - 8],
			[x - 13, y - height * 0.6],
			[x - 11, y - height + 6],
			[x, y - height],
			[x + 11, y - height + 6],
			[x + 13, y - height * 0.6],
			[x + 12, y - 8],
			[x, y - 5]
		]),
		tone,
		{ shade: 4 }
	)
];

const busStop: Node[] = [
	part([rock(194, 184, 84)], 'rise', 0),
	part(
		[
			form(
				limb(
					[
						[132, 182],
						[132, 84]
					],
					2.6
				),
				'steel',
				{ shade: 0 }
			),
			form(oval(132, 70, 19), 'blue', { shade: 4 }),
			form(box(122, 62, 20, 13, 3), 'white', {
				edge: 'none',
				shade: 0,
				marks: [mark('M124 64L130 64L130 69L124 69ZM132 64L140 64L140 69L132 69Z', 'blue')]
			}),
			mark(oval(127, 76, 2.4), 'white'),
			mark(oval(137, 76, 2.4), 'white')
		],
		'stand',
		0
	),
	part(
		[
			...alien(164, 182, 'green', 60),
			form(
				limb(
					[
						[160, 124],
						[156, 108]
					],
					1.4
				),
				'green',
				{ edge: 'thin', shade: 0 }
			),
			form(oval(155, 105, 4), 'yellow', { edge: 'thin', shade: 0 }),
			...eye(164, 138, 9.4, { look: [-0.8, -0.2], iris: 'violet' }),
			stroke('M159 155L169 155')
		],
		'drop',
		0
	),
	part(
		[
			...alien(200, 182, 'pink', 82),
			...eye(194, 114, 5.6, { look: [0.1, 1] }),
			...eye(207, 114, 5.6, { look: [0.1, 1] }),
			form(
				poly(
					[
						[178, 132],
						[200, 138],
						[200, 166],
						[178, 160]
					],
					1
				),
				'white',
				{ shade: 2 }
			),
			form(
				poly(
					[
						[222, 132],
						[200, 138],
						[200, 166],
						[222, 160]
					],
					1
				),
				'cream',
				{ shade: 3 }
			),
			stroke(
				'M182 139L196 143M182 145L196 149M182 151L192 154M204 143L218 139M204 149L218 145M204 155L214 152',
				'thin'
			),
			form(oval(179, 150, 5), 'pink', { shade: 0 }),
			form(oval(221, 150, 5), 'pink', { shade: 0 })
		],
		'drop',
		1
	),
	part(
		[
			...alien(242, 182, 'sea', 46),
			...eye(233, 146, 5),
			...eye(243, 142, 5.4),
			...eye(253, 146, 5),
			...smile(243, 156, 6, 4),
			form(
				limb(
					[
						[254, 160],
						[264, 152]
					],
					3.4
				),
				'sea',
				{ shade: 0 }
			),
			stroke('M266 152Q272 132 268 116', 'thin', 'white'),
			form(oval(268, 98, 15, 18), 'red', { shade: 4, lights: [oval(262, 91, 3, 5, 24)] })
		],
		'drop',
		2
	)
];

/* ------------------------------------------------------------------ Ducks first */

const duckling = (x: number, y: number, size: number): Node =>
	part(
		[
			stroke('M-6 22L-7 30L-1 30M6 22L6 30L12 30', 'wide', 'rust'),
			form(
				blob([
					[-24, 2],
					[-16, -2],
					[0, -2],
					[8, -8],
					[18, 2],
					[14, 18],
					[-4, 24],
					[-18, 18]
				]),
				'yellow',
				{ shade: 4 }
			),
			form(oval(10, -16, 14, 13), 'yellow', { shade: 3 }),
			form(
				blob([
					[22, -17],
					[32, -14],
					[31, -10],
					[21, -10]
				]),
				'rust',
				{ shade: 0 }
			),
			form(oval(14, -19, 2.6, 3.2), 'ink', {
				edge: 'none',
				shade: 0,
				marks: [mark(oval(13.2, -20.2, 1), 'white')]
			}),
			stroke('M-10 6Q-2 14 6 6'),
			helmet(12, -16, 23),
			form(
				limb(
					[
						[-3, 4],
						[24, 4]
					],
					2.4
				),
				'steel',
				{ edge: 'thin', shade: 0 }
			)
		],
		undefined,
		undefined,
		`translate(${x} ${y}) scale(${size})`
	);

const ducks: Node[] = [
	part(
		[116, 148, 180, 212, 244].map((x) =>
			form(
				poly(
					[
						[x, 186],
						[x + 20, 186],
						[x + 12, 212],
						[x - 10, 212]
					],
					2
				),
				'white',
				{ shade: 0 }
			)
		),
		'fade',
		0
	),
	part(
		[
			form(
				limb(
					[
						[252, 182],
						[252, 72]
					],
					2.6
				),
				'steel',
				{ shade: 0 }
			),
			form(
				poly(
					[
						[252, 22],
						[282, 74],
						[222, 74]
					],
					6
				),
				'yellow',
				{ shade: 5 }
			),
			form(
				poly(
					[
						[252, 32],
						[273, 68],
						[231, 68]
					],
					4
				),
				'white',
				{ edge: 'thin', shade: 0 }
			),
			mark(
				blob([
					[240, 56],
					[246, 55],
					[252, 54],
					[256, 47],
					[262, 50],
					[264, 54],
					[260, 57],
					[258, 64],
					[246, 65]
				]),
				'ink'
			)
		],
		'stand',
		0
	),
	part([duckling(212, 146, 1.24)], 'hop', 0),
	part([duckling(160, 166, 0.68)], 'hop', 1),
	part([duckling(128, 168, 0.62)], 'hop', 2),
	part([duckling(96, 186, 0.56)], 'from-left', 2)
];

/* ------------------------------------------------------------------ Arms too short for the flag */

const tyrant: Node[] = [
	part([rock(196, 190, 76)], 'rise', 0),
	part(
		[
			form(
				limb(
					[
						[166, 168],
						[136, 176],
						[114, 158]
					],
					15,
					4
				),
				'white',
				{ shade: 4 }
			),
			form(
				blob([
					[158, 190],
					[158, 168],
					[178, 160],
					[192, 174],
					[190, 190]
				]),
				'white',
				{ shade: 4 }
			),
			form(
				blob([
					[196, 190],
					[194, 168],
					[212, 160],
					[226, 174],
					[226, 190]
				]),
				'white',
				{ shade: 4 }
			),
			form(
				blob([
					[158, 176],
					[152, 138],
					[168, 108],
					[206, 104],
					[224, 130],
					[226, 166],
					[200, 184],
					[172, 184]
				]),
				'white',
				{ shade: 8, marks: [mark(box(140, 156, 100, 9, 0.1), 'orange')] }
			),
			form(box(178, 128, 30, 18, 4), 'steel', { shade: 2 }),
			mark(oval(186, 137, 3), 'red'),
			mark(oval(196, 137, 3), 'green'),
			form(
				limb(
					[
						[212, 126],
						[228, 124],
						[236, 130]
					],
					5.4,
					4
				),
				'white',
				{ shade: 0 }
			),
			form(oval(239, 131, 4.6), 'leaf', { shade: 0 }),
			form(
				limb(
					[
						[168, 126],
						[156, 130],
						[156, 138]
					],
					5.4,
					4
				),
				'white',
				{ shade: 0 }
			),
			form(oval(156, 141, 4.6), 'leaf', { shade: 0 }),
			form(
				blob([
					[150, 62],
					[166, 36],
					[194, 30],
					[214, 42],
					[246, 50],
					[256, 68],
					[246, 86],
					[212, 92],
					[172, 92],
					[152, 82]
				]),
				'leaf',
				{ shade: 7, lights: [oval(170, 46, 9, 4, -30)] }
			),
			stroke('M252 76Q226 84 204 76'),
			form(
				poly(
					[
						[244, 76],
						[238, 77],
						[241, 84]
					],
					0.6
				),
				'white',
				{ edge: 'thin', shade: 0 }
			),
			form(
				poly(
					[
						[230, 79],
						[224, 79],
						[227, 86]
					],
					0.6
				),
				'white',
				{ edge: 'thin', shade: 0 }
			),
			...eye(198, 52, 10, { look: [1, 0.4], iris: 'orange' }),
			stroke('M188 36Q196 32 206 38', 'wide'),
			mark(oval(247, 58, 2, 2.6), 'ink'),
			mark(oval(192, 72, 8, 5), 'coral'),
			helmet(202, 62, 58),
			form(
				limb(
					[
						[164, 108],
						[224, 108]
					],
					6
				),
				'steel',
				{ shade: 2 }
			)
		],
		'hop',
		0
	),
	part(
		[
			form(
				limb(
					[
						[262, 188],
						[262, 84]
					],
					2.4
				),
				'wood',
				{ shade: 0 }
			),
			form(
				blob(
					[
						[264, 84],
						[278, 80],
						[290, 88],
						[304, 84],
						[302, 112],
						[290, 116],
						[278, 108],
						[264, 112]
					],
					0.15
				),
				'red',
				{ shade: 4, marks: [mark(roundedStarPath(283, 98, 8, 3.8), 'yellow')] }
			)
		],
		'stand',
		1
	),
	part(
		[
			form(
				'M176 8C181 16 185 20 185 26C185 31 181 34 176 34C171 34 167 31 167 26C167 20 171 16 176 8Z',
				'sky',
				{ shade: 2 }
			)
		],
		'pop',
		2,
		'translate(-38 24)'
	)
];

/* ------------------------------------------------------------------ Surfing on a pizza */

const pizza: Node[] = [
	part(
		[
			form(
				blob(
					[
						[104, 190],
						[118, 166],
						[146, 150],
						[156, 158],
						[142, 176],
						[122, 200],
						[108, 204]
					],
					0.14
				),
				'rust',
				{
					shade: 4,
					lights: [
						limb(
							[
								[116, 184],
								[134, 164]
							],
							2
						)
					]
				}
			),
			form(
				poly(
					[
						[122, 192],
						[148, 156],
						[280, 150]
					],
					7
				),
				'yellow',
				{
					shade: 6,
					marks: [
						mark(oval(158, 172, 12, 7, -12), 'red'),
						mark(oval(196, 162, 11, 6, -12), 'red'),
						mark(oval(228, 158, 8, 4.4, -12), 'red'),
						mark(oval(176, 160, 5, 2.4, 20), 'moss'),
						mark(oval(182, 176, 5, 2.4, -30), 'moss')
					]
				}
			),
			form(
				blob([
					[150, 184],
					[156, 182],
					[158, 200],
					[153, 206],
					[149, 198]
				]),
				'yellow',
				{ shade: 0 }
			),
			form(
				blob([
					[182, 176],
					[188, 174],
					[190, 188],
					[185, 196],
					[181, 188]
				]),
				'yellow',
				{ shade: 0 }
			),
			form(
				limb(
					[
						[176, 148],
						[168, 132],
						[184, 116]
					],
					6,
					7
				),
				'green',
				{ shade: 2 }
			),
			form(
				limb(
					[
						[212, 148],
						[224, 130],
						[206, 114]
					],
					6,
					7
				),
				'green',
				{ shade: 2 }
			),
			form(oval(176, 152, 10, 5), 'green', { shade: 0 }),
			form(oval(216, 150, 10, 5), 'green', { shade: 0 }),
			form(
				limb(
					[
						[182, 92],
						[156, 90],
						[136, 102]
					],
					5,
					4
				),
				'green',
				{ shade: 0 }
			),
			form(
				limb(
					[
						[206, 90],
						[232, 78],
						[254, 84]
					],
					5,
					4
				),
				'green',
				{ shade: 0 }
			),
			form(
				blob([
					[178, 84],
					[212, 82],
					[218, 108],
					[208, 124],
					[184, 124],
					[174, 108]
				]),
				'green',
				{
					shade: 5,
					marks: [
						mark('M166 108L226 104L226 130L166 130Z', 'rose'),
						mark(oval(186, 116, 3), 'yellow'),
						mark(oval(204, 114, 3), 'yellow')
					]
				}
			),
			form(
				limb(
					[
						[184, 30],
						[176, 14]
					],
					2
				),
				'green',
				{ edge: 'thin', shade: 0 }
			),
			form(
				limb(
					[
						[206, 30],
						[214, 14]
					],
					2
				),
				'green',
				{ edge: 'thin', shade: 0 }
			),
			form(oval(175, 11, 5), 'yellow', { shade: 0 }),
			form(oval(215, 11, 5), 'yellow', { shade: 0 }),
			form(
				blob([
					[195, 24],
					[224, 32],
					[236, 54],
					[224, 78],
					[195, 86],
					[166, 78],
					[154, 54],
					[166, 32]
				]),
				'green',
				{ shade: 7, lights: [oval(170, 42, 4, 8, 34)] }
			),
			form(
				blob(
					[
						[164, 46],
						[194, 48],
						[226, 44],
						[228, 56],
						[216, 64],
						[200, 60],
						[195, 54],
						[190, 60],
						[174, 64],
						[163, 58]
					],
					0.14
				),
				'ink',
				{
					shade: 0,
					lights: [
						limb(
							[
								[172, 52],
								[180, 51]
							],
							1.8
						),
						limb(
							[
								[208, 50],
								[216, 49]
							],
							1.8
						)
					]
				}
			),
			...smile(196, 70, 9, 5)
		],
		'from-left',
		0
	),
	part([stroke('M100 150L72 156M94 176L58 184M110 212L82 216', 'wide', 'glass')], 'from-left', 1)
];

/* ------------------------------------------------------------------ It is cold up here */

const flake = (x: number, y: number, size: number): string =>
	[0, 60, 120]
		.map((angle) => {
			const dx = Math.round(Math.cos((angle * Math.PI) / 180) * size * 10) / 10;
			const dy = Math.round(Math.sin((angle * Math.PI) / 180) * size * 10) / 10;
			return `M${x - dx} ${y - dy}L${x + dx} ${y + dy}`;
		})
		.join('');

const chilly: Node[] = [
	part(
		[
			form(
				blob([
					[30, 104],
					[36, 72],
					[58, 56],
					[84, 56],
					[106, 74],
					[110, 104],
					[70, 94]
				]),
				'red',
				{
					shade: 6,
					marks: [
						mark('M28 82L112 82L112 88L28 88Z', 'white'),
						mark(
							'M34 70L42 62L50 70L58 62L66 70L74 62L82 70L90 62L98 70L106 62L106 68L98 76L90 68L82 76L74 68L66 76L58 68L50 76L42 68L34 76Z',
							'white'
						)
					]
				}
			),
			form(
				limb(
					[
						[30, 104],
						[70, 95],
						[110, 104]
					],
					8
				),
				'white',
				{ shade: 3 }
			),
			form(oval(70, 50, 13), 'white', { shade: 4 })
		],
		'drop',
		0
	),
	part(
		[
			...eye(56, 124, 9, { look: [0.8, 0] }),
			...eye(84, 124, 9, { look: [0.8, 0] }),
			stroke('M60 144L65 140L70 144L75 140L80 144', 'wide'),
			mark(oval(44, 138, 7, 4.6), 'coral'),
			mark(oval(96, 138, 7, 4.6), 'coral')
		],
		'pop',
		1
	),
	part(
		[
			form(
				limb(
					[
						[30, 150],
						[68, 168],
						[112, 148]
					],
					10
				),
				'blue',
				{
					shade: 4,
					marks: [
						mark(
							'M40 140L50 138L50 176L40 176ZM62 150L72 150L72 184L62 184ZM88 146L98 142L102 176L92 178Z',
							'yellow'
						)
					]
				}
			),
			form(
				blob([
					[92, 156],
					[110, 154],
					[120, 178],
					[118, 204],
					[100, 206],
					[98, 180]
				]),
				'blue',
				{
					shade: 4,
					marks: [mark('M92 172L124 168L124 177L92 181ZM92 190L124 188L124 196L92 198Z', 'yellow')]
				}
			),
			stroke('M102 206L101 214M108 206L108 215M115 205L116 213', 'wide', 'yellow')
		],
		'swing',
		1
	),
	part(
		[
			form(box(160, 138, 46, 44, 8), 'rose', {
				shade: 6,
				marks: [mark(roundedStarPath(183, 162, 10, 4.6), 'white')]
			}),
			stroke('M206 148Q224 148 224 160Q224 172 206 172', 'wide', 'rose'),
			form(oval(183, 139, 23, 6), 'brown', { shade: 0 }),
			form(box(170, 130, 12, 9, 3), 'white', { edge: 'thin', shade: 2 }),
			form(box(184, 132, 12, 9, 3), 'white', { edge: 'thin', shade: 2 }),
			stroke(
				'M172 120Q166 110 172 102Q178 94 172 84M194 120Q188 110 194 102Q200 94 194 84',
				'wide',
				'glass'
			)
		],
		'rise',
		2
	),
	part(
		[
			stroke(
				[
					flake(140, 40, 10),
					flake(216, 30, 8),
					flake(262, 66, 9),
					flake(132, 100, 6),
					flake(244, 196, 8),
					flake(22, 30, 8),
					flake(312, 34, 7)
				].join(''),
				'thick',
				'white'
			)
		],
		'drop',
		0
	)
];

/* ------------------------------------------------------------------ The dog and the bone */

const dog: Node[] = [
	part(
		[
			flame(128, 142, 1),
			form(
				limb(
					[
						[150, 166],
						[132, 180],
						[118, 176]
					],
					8,
					7
				),
				'white',
				{ shade: 3 }
			),
			form(
				limb(
					[
						[166, 176],
						[158, 196],
						[142, 202]
					],
					8,
					7
				),
				'white',
				{ shade: 3 }
			),
			form(
				limb(
					[
						[140, 132],
						[122, 116],
						[124, 102]
					],
					4,
					3
				),
				'wood',
				{ shade: 0 }
			),
			form(box(128, 122, 28, 34, 8), 'red', { shade: 5 }),
			form(
				blob([
					[138, 152],
					[150, 128],
					[180, 118],
					[206, 124],
					[208, 150],
					[190, 172],
					[160, 180],
					[142, 170]
				]),
				'white',
				{ shade: 7, marks: [mark('M150 120L160 118L176 182L166 184Z', 'orange')] }
			),
			form(
				limb(
					[
						[196, 156],
						[220, 164],
						[242, 156]
					],
					8,
					7
				),
				'white',
				{ shade: 3 }
			),
			form(
				limb(
					[
						[200, 142],
						[226, 142],
						[250, 132]
					],
					8,
					7
				),
				'white',
				{ shade: 3 }
			),
			form(oval(250, 131, 8, 7), 'wood', { shade: 0 }),
			form(oval(243, 156, 8, 7), 'wood', { shade: 0 }),
			form(
				blob([
					[176, 66],
					[194, 56],
					[216, 60],
					[228, 78],
					[246, 88],
					[250, 102],
					[234, 112],
					[206, 114],
					[182, 106],
					[172, 86]
				]),
				'cream',
				{ shade: 6, marks: [mark(oval(200, 70, 16, 18, 20), 'wood')] }
			),
			form(
				blob([
					[186, 62],
					[172, 60],
					[160, 78],
					[158, 104],
					[170, 112],
					[182, 94]
				]),
				'wood',
				{ shade: 4 }
			),
			form(oval(247, 90, 7, 6), 'ink', {
				edge: 'none',
				shade: 0,
				lights: [oval(245, 88, 2.4, 1.4)]
			}),
			...eye(208, 78, 8, { look: [1, 0.2] }),
			stroke('M242 102Q228 108 216 100'),
			form(
				blob([
					[224, 105],
					[236, 103],
					[238, 118],
					[230, 124],
					[224, 116]
				]),
				'coral',
				{ shade: 2 }
			),
			helmet(204, 86, 52),
			form(
				limb(
					[
						[170, 130],
						[206, 132]
					],
					6
				),
				'steel',
				{ shade: 2 }
			)
		],
		'from-left',
		0
	),
	part(
		[
			joined(
				form(
					limb(
						[
							[268, 76],
							[296, 60]
						],
						6
					),
					'cream',
					{ shade: 2 }
				),
				form(oval(264, 70, 8), 'cream', { shade: 2 }),
				form(oval(271, 83, 8), 'cream', { shade: 2 }),
				form(oval(293, 52, 8), 'cream', { shade: 2 }),
				form(oval(301, 65, 8), 'cream', { shade: 2 })
			)
		],
		'spin',
		1
	)
];

/* ------------------------------------------------------------------ Watch the birdie */

const photo: Node[] = [
	part([rock(190, 188, 74)], 'rise', 0),
	part(
		[
			form(
				limb(
					[
						[228, 134],
						[212, 186]
					],
					3
				),
				'wood',
				{ shade: 0 }
			),
			form(
				limb(
					[
						[232, 134],
						[234, 188]
					],
					3
				),
				'wood',
				{ shade: 0 }
			),
			form(
				limb(
					[
						[236, 134],
						[254, 184]
					],
					3
				),
				'wood',
				{ shade: 0 }
			),
			form(box(204, 82, 54, 48, 5), 'brown', { shade: 5 }),
			form(box(200, 76, 62, 9, 3), 'gold', { shade: 2 }),
			form(box(218, 128, 28, 8, 2), 'gold', { shade: 2 }),
			form(box(256, 92, 14, 28, 3), 'gold', { shade: 2 })
		],
		'stand',
		0
	),
	part(
		[
			stroke('M270 106L280 102L274 96L286 92L280 86L290 80', 'thick', 'steel'),
			form(
				blob([
					[278, 66],
					[290, 54],
					[306, 58],
					[312, 72],
					[304, 84],
					[288, 86],
					[278, 78]
				]),
				'blue',
				{ shade: 4, marks: [mark(oval(298, 78, 9, 7), 'sky')] }
			),
			form(
				poly(
					[
						[309, 64],
						[322, 68],
						[309, 74]
					],
					2
				),
				'orange',
				{ shade: 0 }
			),
			...eye(301, 65, 4.4, { look: [0.8, 0] }),
			form(
				blob([
					[280, 74],
					[268, 64],
					[272, 78],
					[266, 84],
					[280, 84]
				]),
				'blue',
				{ shade: 2 }
			),
			stroke('M290 54L286 44M294 53L294 43')
		],
		'pop',
		1
	),
	part(
		[
			...alien(164, 186, 'lilac', 74),
			form(
				blob([
					[142, 168],
					[136, 128],
					[144, 100],
					[166, 90],
					[196, 92],
					[206, 98],
					[206, 122],
					[186, 136],
					[188, 168],
					[164, 174]
				]),
				'slate',
				{ shade: 6 }
			),
			form(
				limb(
					[
						[176, 150],
						[200, 156],
						[214, 148]
					],
					4.4
				),
				'lilac',
				{ shade: 0 }
			),
			form(oval(216, 146, 5), 'red', { shade: 0 }),
			form(
				limb(
					[
						[150, 124],
						[122, 108],
						[118, 78]
					],
					4.4
				),
				'lilac',
				{ shade: 0 }
			),
			form(box(98, 56, 42, 12, 3), 'steel', { shade: 3 })
		],
		'hop',
		0
	),
	part(
		[
			form(oval(106, 44, 10), 'white', { shade: 2 }),
			form(oval(122, 36, 13), 'white', { shade: 3 }),
			form(oval(138, 45, 9), 'white', { shade: 2 })
		],
		'inflate',
		2
	)
];

/* ------------------------------------------------------------------ Washing day at the saucers' */

const saucer = (x: number, y: number, tone: Tone, folk: Tone): Node[] => [
	form(oval(x, y - 17, 11, 12), folk, { shade: 2 }),
	form(oval(x - 4, y - 19, 2.6, 3.6), 'ink', { edge: 'none', shade: 0 }),
	form(oval(x + 4, y - 19, 2.6, 3.6), 'ink', { edge: 'none', shade: 0 }),
	stroke(`M${x - 4} ${y - 12}Q${x} ${y - 9} ${x + 4} ${y - 12}`, 'thin'),
	form(
		`M${x - 21} ${y - 3}C${x - 21} ${y - 26} ${x - 12} ${y - 36} ${x} ${y - 36}C${x + 12} ${y - 36} ${x + 21} ${y - 26} ${x + 21} ${y - 3}Z`,
		'glass',
		{
			clear: true,
			shade: 0,
			lights: [
				limb(
					[
						[x - 14, y - 14],
						[x - 8, y - 27]
					],
					1.8
				)
			]
		}
	),
	form(oval(x, y + 3, 38, 12), tone, { shade: 5, lights: [oval(x - 12, y - 3, 12, 2)] }),
	...[-22, -8, 8, 22].map((dx) =>
		form(oval(x + dx, y + 7 - Math.abs(dx) * 0.1, 3), 'yellow', { edge: 'thin', shade: 0 })
	)
];

const laundry: Node[] = [
	part([stroke('M150 52Q214 84 286 52', 'thick', 'white')], 'fade', 0),
	part(saucer(122, 48, 'steel', 'green'), 'from-left', 0),
	part(saucer(312, 46, 'steel', 'pink'), 'from-right', 0),
	part(
		[
			form(
				blob(
					[
						[158, 64],
						[170, 60],
						[184, 62],
						[196, 66],
						[214, 82],
						[206, 92],
						[198, 86],
						[212, 106],
						[204, 114],
						[194, 102],
						[194, 134],
						[162, 134],
						[162, 102],
						[150, 112],
						[142, 104],
						[158, 86],
						[148, 90],
						[142, 80]
					],
					0.1
				),
				'red',
				{
					shade: 5,
					marks: [
						mark('M150 108L206 108L206 116L150 116Z', 'white'),
						mark(roundedStarPath(178, 90, 9, 4), 'yellow')
					]
				}
			),
			form(box(164, 56, 5, 12, 2), 'wood', { edge: 'thin', shade: 0 }),
			form(box(186, 59, 5, 12, 2), 'wood', { edge: 'thin', shade: 0 })
		],
		'swing',
		1
	),
	part(
		[
			form(
				poly(
					[
						[220, 70],
						[262, 66],
						[274, 128],
						[258, 130],
						[248, 92],
						[248, 130],
						[233, 130],
						[234, 92],
						[222, 132],
						[207, 128]
					],
					3
				),
				'blue',
				{
					shade: 4,
					marks: [
						mark('M216 66L266 62L267 74L217 78Z', 'sky'),
						mark(box(212, 108, 14, 12, 1), 'yellow')
					]
				}
			),
			form(box(224, 64, 5, 12, 2), 'wood', { edge: 'thin', shade: 0 }),
			form(box(254, 61, 5, 12, 2), 'wood', { edge: 'thin', shade: 0 })
		],
		'swing',
		2
	),
	part(
		[
			form(
				blob(
					[
						[176, 176],
						[184, 166],
						[228, 164],
						[238, 174],
						[232, 202],
						[184, 204]
					],
					0.12
				),
				'peach',
				{
					shade: 5,
					marks: [
						mark('M174 180L240 178L240 184L174 186ZM176 192L238 190L238 195L176 197Z', 'wood')
					]
				}
			),
			form(
				blob([
					[186, 168],
					[192, 154],
					[206, 158],
					[218, 150],
					[230, 166]
				]),
				'violet',
				{ shade: 3 }
			)
		],
		'float',
		1
	)
];

/* ------------------------------------------------------------------ The ice cream van */

const iceCream: Node[] = [
	part(
		[
			flame(118, 176, 1),
			form(
				blob(
					[
						[118, 194],
						[116, 120],
						[124, 108],
						[214, 106],
						[224, 116],
						[236, 144],
						[262, 152],
						[268, 166],
						[266, 194]
					],
					0.08
				),
				'pink',
				{
					shade: 8,
					marks: [mark('M100 176L280 176L280 184L100 184Z', 'white')]
				}
			),
			form(
				poly(
					[
						[222, 122],
						[233, 146],
						[210, 146],
						[210, 122]
					],
					3
				),
				'glass',
				{
					shade: 0,
					lights: [
						limb(
							[
								[216, 138],
								[220, 128]
							],
							1.8
						)
					]
				}
			),
			form(box(130, 124, 66, 40, 4), 'night', { shade: 0 }),
			form(oval(163, 146, 17, 19), 'green', { shade: 4 }),
			form(box(128, 160, 70, 8, 3), 'white', { shade: 2 }),
			...eye(163, 142, 8.6, { look: [0.3, 0.2], iris: 'violet' }),
			...smile(163, 154, 6),
			form(box(148, 122, 30, 9, 3), 'white', { shade: 2 }),
			form(
				'M122 108L204 108L208 124Q201 131 194 124Q187 131 180 124Q173 131 166 124Q159 131 152 124Q145 131 138 124Q131 131 118 124Z',
				'white',
				{
					shade: 0,
					marks: [
						mark(
							'M138 106L152 106L152 130L138 130ZM166 106L180 106L180 130L166 130ZM194 106L210 106L210 130L194 130Z',
							'red'
						)
					]
				}
			),
			form(oval(264, 168, 5, 6), 'yellow', { shade: 0 }),
			form(oval(144, 196, 14), 'night', { shade: 0, marks: [mark(oval(144, 196, 6), 'steel')] }),
			form(oval(238, 196, 14), 'night', { shade: 0, marks: [mark(oval(238, 196, 6), 'steel')] })
		],
		'from-left',
		0
	),
	part(
		[
			form(
				poly(
					[
						[150, 78],
						[186, 78],
						[168, 110]
					],
					3
				),
				'peach',
				{
					shade: 4,
					marks: [
						mark(
							'M150 82L176 106L173 110L147 86ZM162 76L182 94L179 98L159 80ZM186 82L160 106L163 110L189 86ZM174 76L154 94L157 98L177 80Z',
							'wood'
						)
					]
				}
			),
			form(oval(168, 66, 22), 'sky', {
				shade: 6,
				marks: [
					mark(
						blob([
							[156, 52],
							[172, 54],
							[170, 66],
							[156, 70],
							[148, 62]
						]),
						'green'
					),
					mark(oval(182, 74, 8, 5), 'green')
				],
				lights: [oval(158, 56, 4, 3, -30)]
			})
		],
		'hop',
		1
	),
	part(
		[
			form(oval(168, 30, 17), 'orange', {
				shade: 5,
				marks: [mark('M148 24Q168 32 188 24L188 30Q168 38 148 30Z', 'yellow')],
				lights: [oval(160, 22, 4, 3, -30)]
			}),
			stroke('M152 36C136 46 142 48 168 38C194 26 200 18 184 23', 'wide', 'gold'),
			form(oval(169, 9, 5.4), 'red', { shade: 0 })
		],
		'drop',
		2
	)
];

/* ------------------------------------------------------------------ The planet that bites into a moon */

const gourmand: Node[] = [
	part(
		[
			form(oval(184, 106, 54, 51), 'sky', {
				shade: 10,
				marks: [
					mark(
						blob([
							[126, 92],
							[150, 66],
							[176, 62],
							[168, 76],
							[150, 84],
							[146, 98],
							[130, 106]
						]),
						'sea'
					),
					mark(
						blob([
							[204, 142],
							[232, 128],
							[244, 140],
							[220, 164],
							[200, 160]
						]),
						'sea'
					)
				],
				lights: [oval(146, 72, 5, 11, 46)]
			}),
			shut(168, 90, 9),
			shut(206, 88, 9),
			mark(oval(156, 112, 11, 8), 'pink'),
			form(
				blob([
					[186, 112],
					[204, 106],
					[226, 104],
					[232, 116],
					[222, 132],
					[204, 134],
					[190, 126]
				]),
				'ink',
				{ shade: 0, marks: [mark(oval(206, 130, 14, 7), 'coral')] }
			),
			stroke('M180 108Q182 114 187 116')
		],
		'squash',
		1
	),
	part(
		[
			form(
				blob(
					[
						[142, 150],
						[184, 162],
						[224, 148],
						[236, 176],
						[216, 200],
						[184, 207],
						[152, 200],
						[132, 176]
					],
					0.14
				),
				'white',
				{
					shade: 6,
					marks: [
						mark(
							'M120 170L244 170L244 176L120 176ZM120 188L244 188L244 194L120 194ZM158 140L164 140L164 212L158 212ZM202 140L208 140L208 212L202 212Z',
							'coral'
						)
					]
				}
			),
			form(
				poly(
					[
						[180, 158],
						[162, 149],
						[162, 167]
					],
					3
				),
				'white',
				{ shade: 2 }
			),
			form(
				poly(
					[
						[188, 158],
						[206, 149],
						[206, 167]
					],
					3
				),
				'white',
				{ shade: 2 }
			),
			form(oval(184, 158, 5), 'white', { shade: 0 })
		],
		'rise',
		0
	),
	part(
		[
			form(
				blob(
					[
						[232, 96],
						[240, 78],
						[262, 70],
						[284, 82],
						[288, 104],
						[274, 122],
						[250, 126],
						[240, 118],
						[246, 110],
						[236, 106],
						[242, 98]
					],
					0.14
				),
				'peach',
				{
					shade: 5,
					marks: [
						mark(oval(258, 86, 4), 'brown'),
						mark(oval(274, 94, 4), 'brown'),
						mark(oval(260, 106, 4), 'brown'),
						mark(oval(276, 110, 3), 'brown')
					]
				}
			)
		],
		'from-right',
		0
	),
	part(
		(
			[
				[232, 140, 3.4],
				[244, 138, 2.6],
				[238, 152, 2.6],
				[252, 148, 3.2],
				[228, 84, 2.6]
			] as const
		).map(([x, y, r]) => form(oval(x, y, r), 'peach', { edge: 'thin', shade: 0 })),
		'pop',
		2
	)
];

/** The scenes of the second set, by the name `content/common/scenes.json` gives them. */
export const ROCKET_ENCORE: Readonly<Record<string, readonly Node[]>> = {
	'snail-race': snail,
	'giant-cat': cat,
	'banana-moon': banana,
	'sleepy-moon': nap,
	'lost-socks': socks,
	'bus-stop': busStop,
	'duck-crossing': ducks,
	'short-arms': tyrant,
	'pizza-surf': pizza,
	'chilly-planet': chilly,
	'space-dog': dog,
	'birdie-photo': photo,
	'saucer-laundry': laundry,
	'ice-cream-van': iceCream,
	'hungry-planet': gourmand
};
