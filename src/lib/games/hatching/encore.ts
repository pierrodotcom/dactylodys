/*
 * The second set of surprise scenes of « L'éclosion » (ADR-116): each one is the whole picture in
 * front of the landscape, in the 520 x 280 space of the scene, the near ground at 262. The companion
 * looks on from the lower right corner (from x 405, below y 145), which stays free.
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
	stroke,
	type Node
} from '../shared/art/art';
import { baby, babyBody, babyHead } from '../shared/art/baby';
import { roundedStarPath } from '$lib/ui/companion/geometry';
import {
	EGG_LIGHTS,
	EGG_LOW_LIGHT,
	EGG_PATH,
	EGG_SHADE,
	SHELL_BOTTOM_PATH,
	SHELL_BOTTOM_RIM,
	SHELL_BOTTOM_SHADE,
	SHELL_INSIDE_PATH,
	SHELL_INSIDE_SHADE,
	SHELL_TOP_PATH,
	SHELL_TOP_RIM,
	SHELL_TOP_SHADE,
	SPOTS_BOTTOM,
	SPOTS_TOP
} from './shapes';

/** Where the 120 x 150 drawings of the egg and its baby stand, as in the first set. */
const EGG = 'translate(166 36) scale(1.533)';

const spots = (list: readonly string[]) => list.map((d) => mark(d, 'shell-spot'));

const shellBack: Node[] = [{ ...form(SHELL_INSIDE_PATH, 'cream'), shade: SHELL_INSIDE_SHADE }];

const shellFront: Node[] = [
	{
		...form(SHELL_BOTTOM_PATH, 'shell', { marks: spots(SPOTS_BOTTOM), lights: [EGG_LOW_LIGHT] }),
		shade: SHELL_BOTTOM_SHADE
	},
	form(SHELL_BOTTOM_RIM, 'cream', { edge: 'thin', shade: 0 })
];

const shellCap: Node[] = [
	{
		...form(SHELL_TOP_PATH, 'shell', { marks: spots(SPOTS_TOP), lights: EGG_LIGHTS }),
		shade: SHELL_TOP_SHADE
	},
	form(SHELL_TOP_RIM, 'cream', { edge: 'thin', shade: 0 })
];

const wholeEgg: Node = {
	...form(EGG_PATH, 'shell', {
		marks: spots([...SPOTS_TOP, ...SPOTS_BOTTOM]),
		lights: [...EGG_LIGHTS, EGG_LOW_LIGHT]
	}),
	shade: EGG_SHADE
};

/** The shade on the grass under something that stands there. */
function ground(cx: number, half: number, y = 263): Node {
	return { ...mark(oval(cx, y, half, 5), 'moss'), clear: true };
}

function at(x: number, y: number, scale: number, angle = 0): string {
	return `translate(${x} ${y}) scale(${scale})${angle === 0 ? '' : ` rotate(${angle} 60 75)`}`;
}

/* ------------------------------------------------------------------ Nesting eggs */

const NESTED = { middle: at(200, 52, 0.98), small: at(224, 62, 0.6), baby: at(231, 48, 0.48) };

const nesting: Node[] = [
	ground(84, 74),
	ground(258, 64),
	part(shellCap, 'drop', 0, 'translate(20 142) scale(1.02)'),
	part(shellCap, 'drop', 1, 'translate(118 182) scale(0.62)'),
	part(shellBack, undefined, undefined, EGG),
	part(
		[
			part(shellBack, undefined, undefined, NESTED.middle),
			part(
				[
					part(shellBack, undefined, undefined, NESTED.small),
					part([part(baby({ arms: 'up' }), undefined, undefined, NESTED.baby)], 'rise', 2),
					part(shellFront, undefined, undefined, NESTED.small)
				],
				'rise',
				1
			),
			part(shellFront, undefined, undefined, NESTED.middle)
		],
		'rise',
		0
	),
	part(shellFront, undefined, undefined, EGG)
];

/* ------------------------------------------------------------------ The hen and her odd chick */

const hen: Node[] = [
	stroke('M74 236L72 258M72 258L60 262M72 258L74 263M72 258L86 262', 'wide', 'rust'),
	stroke('M108 236L110 258M110 258L98 262M110 258L112 263M110 258L124 262', 'wide', 'rust'),
	joined(
		form(
			limb(
				[
					[44, 176],
					[22, 150],
					[20, 122]
				],
				10,
				6
			),
			'sand'
		),
		form(
			limb(
				[
					[44, 184],
					[14, 168],
					[4, 144]
				],
				10,
				6
			),
			'cream'
		),
		form(
			limb(
				[
					[46, 194],
					[16, 188],
					[-2, 172]
				],
				10,
				6
			),
			'sand'
		),
		form(
			blob([
				[38, 176],
				[62, 170],
				[84, 150],
				[90, 116],
				[100, 92],
				[122, 84],
				[142, 96],
				[146, 118],
				[144, 150],
				[150, 184],
				[138, 222],
				[106, 242],
				[66, 238],
				[40, 214]
			]),
			'cream',
			{ shade: 8, lights: [oval(103, 112, 4, 13, 14)] }
		)
	),
	part(
		[
			joined(
				form(oval(108, 82, 8, 9, -20), 'red', { shade: 2 }),
				form(oval(121, 75, 8, 11), 'red', { shade: 2 }),
				form(oval(134, 81, 7, 9, 20), 'red', { shade: 2 })
			),
			form(
				blob([
					[100, 96],
					[108, 86],
					[122, 83],
					[136, 87],
					[142, 98],
					[122, 94]
				]),
				'cream',
				{
					edge: 'none',
					shade: 0
				}
			),
			form(
				blob([
					[146, 124],
					[152, 132],
					[150, 144],
					[142, 144],
					[140, 132]
				]),
				'red',
				{ shade: 2 }
			),
			form(
				poly(
					[
						[143, 108],
						[168, 118],
						[144, 126]
					],
					3
				),
				'orange',
				{ shade: 3 }
			),
			stroke('M144 117.6L160 118.4', 'thin'),
			...eye(112, 108, 8.4, { look: [1, 0.3], iris: 'rust' }),
			...eye(131, 106, 9.4, { look: [1, 0.3], iris: 'rust' }),
			stroke('M102 92Q108 88 114 91M126 89Q133 85 140 90')
		],
		'shake',
		2
	)
];

const henWing: Node = form(
	blob([
		[62, 182],
		[90, 168],
		[122, 176],
		[156, 172],
		[188, 176],
		[200, 186],
		[184, 194],
		[190, 202],
		[168, 206],
		[166, 214],
		[142, 214],
		[106, 222],
		[72, 212]
	]),
	'sand',
	{ shade: 6 }
);

const odd: Node[] = [
	ground(88, 62),
	ground(258, 64),
	part(hen, 'from-left', 0, 'translate(10 0)'),
	part(shellBack, undefined, undefined, EGG),
	part([part(baby({ eyes: 'wide', look: [-1, -0.1] }), undefined, undefined, EGG)], 'rise', 1),
	part(shellFront, undefined, undefined, EGG),
	part([henWing, stroke('M96 192Q120 200 150 194M104 206Q124 210 144 205', 'thin')], 'from-left', 0)
];

/* ------------------------------------------------------------------ Chewing gum */

const gum: Node[] = [
	ground(258, 64),
	ground(106, 52),
	part(shellCap, 'drop', 0, 'translate(50 158) scale(0.95) rotate(-16 60 75)'),
	part(shellBack, undefined, undefined, EGG),
	part(baby({ eyes: 'wide', look: [0.1, 1], mouth: 'none' }), undefined, undefined, EGG),
	part(shellFront, undefined, undefined, EGG),
	part(
		[
			form(oval(258, 205, 55, 56), 'pink', {
				shade: 10,
				lights: [oval(228, 182, 9, 17, 36), oval(240, 164, 4, 5, 40)]
			}),
			stroke('M284 242Q298 232 303 214', 'thick', 'white'),
			form(
				blob([
					[249, 148],
					[258, 145],
					[267, 148],
					[269, 154],
					[258, 158],
					[247, 154]
				]),
				'pink',
				{
					shade: 0
				}
			)
		],
		'inflate',
		0
	)
];

/* ------------------------------------------------------------------ The lift */

const DOOR = box(212, 104, 92, 146, 4);

const suitcase: Node[] = [
	stroke('M273 218Q273 209 280 209Q287 209 287 218', 'wide'),
	form(box(266, 218, 28, 28, 4), 'wood', {
		shade: 4,
		marks: [mark(box(271, 212, 4, 36, 0.1), 'brown'), mark(box(285, 212, 4, 36, 0.1), 'brown')]
	}),
	form(roundedStarPath(280, 232, 4.6, 2.2), 'yellow', { edge: 'none', shade: 0 })
];

const lift: Node[] = [
	ground(258, 66),
	part([wholeEgg], undefined, undefined, EGG),
	form(box(204, 96, 108, 158, 6), 'gold', { shade: 5 }),
	form(DOOR, 'peach', {
		shade: 0,
		marks: [
			mark(box(212, 236, 92, 20, 0.1), 'rust'),
			form(box(224, 116, 26, 20, 2), 'sky', { edge: 'thin', shade: 0 }),
			mark('M226 134L234 124L240 130L244 126L249 134Z', 'moss')
		]
	}),
	part(
		[
			part(
				baby({
					feet: true,
					worn: [
						form(
							blob([
								[42, 20],
								[44, 4],
								[60, 0],
								[76, 4],
								[78, 20],
								[60, 24]
							]),
							'red',
							{
								shade: 4
							}
						),
						form(
							limb(
								[
									[41, 20],
									[60, 24],
									[79, 20]
								],
								3
							),
							'gold',
							{ shade: 0 }
						)
					],
					plates: false
				}),
				undefined,
				undefined,
				at(196, 138, 0.8)
			),
			...suitcase
		],
		'hop',
		2
	),
	part([form(box(212, 104, 9, 146, 2), 'steel', { shade: 4 })], 'part-left', 1),
	part([form(box(295, 104, 9, 146, 2), 'steel', { shade: 4 })], 'part-right', 1),
	form(box(232, 74, 52, 20, 9), 'night', { shade: 0 }),
	mark(oval(244, 84, 4.4), 'steel'),
	mark(oval(258, 84, 4.4), 'steel'),
	part([mark(oval(272, 84, 5.4), 'yellow')], 'pop', 1)
];

/* ------------------------------------------------------------------ A very small ghost */

const SHEET = blob(
	[
		[258, 62],
		[300, 72],
		[318, 108],
		[330, 120],
		[352, 104],
		[366, 114],
		[358, 144],
		[336, 172],
		[340, 214],
		[346, 244],
		[326, 238],
		[310, 250],
		[290, 240],
		[272, 252],
		[252, 241],
		[232, 252],
		[214, 240],
		[194, 249],
		[174, 240],
		[180, 212],
		[182, 172],
		[160, 146],
		[150, 116],
		[164, 104],
		[186, 120],
		[198, 108],
		[216, 72]
	],
	0.17
);

const ghost: Node[] = [
	ground(258, 84),
	ground(84, 62),
	part(shellCap, 'drop', 0, 'translate(20 154) scale(1) rotate(-24 60 75)'),
	part(
		[
			part(
				babyBody({ arms: 'none', feet: true }),
				undefined,
				undefined,
				'translate(166 54) scale(1.533)'
			),
			form(
				limb(
					[
						[322, 232],
						[352, 240],
						[372, 222]
					],
					11,
					3
				),
				'baby'
			),
			form(
				poly(
					[
						[246, 68],
						[258, 40],
						[270, 68]
					],
					4
				),
				'cream',
				{ shade: 4 }
			),
			form(
				poly(
					[
						[208, 84],
						[204, 58],
						[230, 70]
					],
					4
				),
				'cream',
				{ shade: 4 }
			),
			form(
				poly(
					[
						[308, 84],
						[312, 58],
						[286, 70]
					],
					4
				),
				'cream',
				{ shade: 4 }
			),
			form(SHEET, 'cream', { shade: 12, lights: [oval(212, 108, 6, 18, 24)] }),
			stroke('M206 190Q200 216 205 238M258 204Q254 226 257 240M312 190Q318 216 312 240', 'thin'),
			stroke('M182 128Q196 150 194 168M334 128Q322 150 324 168', 'thin'),
			...eye(236, 126, 15, { iris: 'baby-plate', look: [0.2, 0] }),
			...eye(280, 126, 15, { iris: 'baby-plate', look: [0.2, 0] }),
			form(oval(258, 166, 12, 15), 'ink', {
				shade: 0,
				marks: [mark(oval(258, 178, 8, 6), 'coral')]
			}),
			form(box(300, 196, 22, 20, 3), 'sky', { edge: 'thin', shade: 0 }),
			stroke(
				'M297 199L302 199M297 206L302 206M297 213L302 213M320 199L325 199M320 206L325 206M320 213L325 213',
				'thin'
			)
		],
		'rise',
		1
	)
];

/* ------------------------------------------------------------------ The bath */

const FOAM = [
	[172, 168, 13],
	[190, 176, 14],
	[210, 180, 13],
	[230, 184, 14],
	[252, 184, 13],
	[272, 185, 14],
	[294, 181, 14],
	[314, 176, 13],
	[333, 168, 13],
	[344, 160, 9],
	[202, 168, 10],
	[318, 164, 9]
] as const;

const duck: Node[] = [
	joined(
		form(
			blob([
				[292, 160],
				[298, 148],
				[310, 150],
				[322, 146],
				[334, 138],
				[336, 156],
				[322, 170],
				[302, 170]
			]),
			'yellow'
		),
		form(oval(302, 139, 12, 11.5), 'yellow', { shade: 3, lights: [oval(297, 133, 3, 2)] })
	),
	form(
		blob([
			[291, 138],
			[280, 139],
			[279, 144],
			[291, 146]
		]),
		'rust',
		{ shade: 2 }
	),
	form(oval(299, 137, 2.4, 2.9), 'ink', {
		edge: 'none',
		shade: 0,
		marks: [mark(oval(298.2, 136, 0.9), 'white')]
	}),
	stroke('M312 156Q320 162 328 152')
];

const bath: Node[] = [
	ground(258, 64),
	ground(92, 52),
	part(shellBack, undefined, undefined, EGG),
	part(
		[
			form(
				limb(
					[
						[216, 116],
						[190, 54]
					],
					4
				),
				'wood',
				{ shade: 2 }
			),
			form(oval(183, 38, 10, 19, -22), 'wood', { shade: 4 }),
			stroke('M170 27L161 30M171 34L162 38M174 41L165 46M178 48L170 54', 'wide', 'sky')
		],
		'swing',
		1
	),
	part(
		baby({
			eyes: 'happy',
			left: 'up',
			worn: [
				joined(
					...(
						[
							[42, 22, 9],
							[54, 14, 11],
							[68, 15, 10],
							[79, 23, 8],
							[60, 24, 11],
							[57, 2, 8],
							[66, -5, 6]
						] as const
					).map(([x, y, r]) => form(oval(x, y, r), 'white', { shade: 2 }))
				)
			]
		}),
		undefined,
		undefined,
		EGG
	),
	part(shellFront, undefined, undefined, EGG),
	part([joined(...FOAM.map(([x, y, r]) => form(oval(x, y, r), 'white', { shade: 3 })))], 'rise', 0),
	part(duck, 'float', 1),
	part(
		[
			[108, 74, 13],
			[132, 112, 8],
			[84, 118, 6],
			[372, 70, 11],
			[352, 104, 6],
			[150, 48, 5]
		].map(([x = 0, y = 0, r = 0]) =>
			form(oval(x, y, r), 'glass', {
				clear: true,
				shade: 0,
				lights: [oval(x - r * 0.35, y - r * 0.35, r * 0.28)]
			})
		),
		'rise',
		1
	),
	form(box(64, 226, 30, 38, 6), 'rose', {
		shade: 5,
		marks: [mark(box(64, 238, 30, 14, 0.1), 'cream')]
	}),
	form(box(71, 214, 16, 13, 3), 'white', { shade: 3 }),
	form(oval(112, 256, 16, 8), 'mint', { shade: 3 })
];

/* ------------------------------------------------------------------ The rock star */

const guitar: Node[] = [
	form(
		limb(
			[
				[252, 192],
				[356, 128]
			],
			5.4
		),
		'wood',
		{ shade: 3 }
	),
	form(
		poly(
			[
				[346, 126],
				[366, 104],
				[382, 112],
				[366, 134]
			],
			4
		),
		'red',
		{ shade: 3 }
	),
	form(
		blob([
			[176, 196],
			[196, 178],
			[218, 190],
			[236, 168],
			[258, 164],
			[256, 182],
			[268, 194],
			[284, 196],
			[272, 216],
			[246, 220],
			[232, 236],
			[204, 244],
			[180, 226]
		]),
		'red',
		{ shade: 7, lights: [oval(198, 192, 11, 3.4, -32)] }
	),
	form(
		blob([
			[206, 206],
			[226, 196],
			[250, 192],
			[254, 204],
			[232, 214],
			[214, 224]
		]),
		'cream',
		{ edge: 'thin', shade: 0 }
	),
	stroke('M214 218L358 124M218 222L361 128', 'thin', 'steel'),
	form(box(208, 212, 5, 14, 1), 'ink', { edge: 'none', shade: 0 }),
	mark(oval(196, 224, 3), 'gold'),
	mark(oval(206, 232, 3), 'gold')
];

const rock: Node[] = [
	ground(258, 58),
	ground(84, 66),
	form(box(26, 166, 116, 96, 7), 'slate', { shade: 8 }),
	form(box(36, 188, 96, 66, 4), 'night', { shade: 0 }),
	form(oval(84, 221, 28), 'slate', {
		shade: 0,
		marks: [mark(oval(84, 221, 19), 'night'), mark(oval(84, 221, 9), 'steel')]
	}),
	...[44, 60, 76, 92].map((x) => mark(oval(x, 177, 4), x === 92 ? 'red' : 'gold')),
	part([part(shellCap, undefined, undefined, 'translate(46 76) scale(0.66)')], 'hop', 1),
	part(
		[
			part(
				baby({
					feet: true,
					arms: 'none',
					eyes: 'none',
					worn: [
						form(roundedStarPath(46, 45, 17, 9), 'night', {
							shade: 0,
							lights: [oval(41, 41, 4, 2.4, -40)]
						}),
						form(roundedStarPath(74, 45, 17, 9), 'night', {
							shade: 0,
							lights: [oval(69, 41, 4, 2.4, -40)]
						}),
						stroke('M57 43Q60 41 63 43', 'wide')
					]
				}),
				undefined,
				undefined,
				'translate(166 54) scale(1.533)'
			),
			form(
				limb(
					[
						[304, 192],
						[330, 186],
						[323, 164]
					],
					9,
					7.5
				),
				'baby',
				{ shade: 3 }
			),
			part(guitar, 'nod', 1, 'translate(-4 16)'),
			joined(
				form(
					limb(
						[
							[213, 184],
							[188, 206],
							[212, 224]
						],
						9.5,
						7.5
					),
					'baby',
					{ shade: 3 }
				),
				form(oval(220, 224, 9, 8), 'baby', { shade: 2 })
			),
			form(oval(321, 163, 9, 8.4), 'baby', { shade: 2 }),
			stroke('M315 159L318 165M321 157L323 164', 'thin')
		],
		'rise',
		0
	),
	part(
		[
			form(oval(374, 76, 8, 6, -18), 'rose', { edge: 'none', shade: 0 }),
			stroke('M381 73L381 42Q392 46 394 58', 'wide', 'rose'),
			form(oval(158, 64, 8, 6, -18), 'rose', { edge: 'none', shade: 0 }),
			form(oval(182, 56, 8, 6, -18), 'rose', { edge: 'none', shade: 0 }),
			stroke('M165 61L165 30L189 23L189 53', 'wide', 'rose')
		],
		'pop',
		2
	)
];

/* ------------------------------------------------------------------ The snail that took the wrong shell */

const ON_BACK = at(184, 52, 1.28);

const snail: Node[] = [
	ground(236, 130),
	form(
		blob([
			[92, 262],
			[88, 244],
			[100, 222],
			[104, 190],
			[96, 160],
			[104, 138],
			[126, 130],
			[146, 140],
			[150, 166],
			[150, 200],
			[172, 226],
			[230, 234],
			[300, 236],
			[344, 244],
			[382, 258],
			[360, 264],
			[220, 265]
		]),
		'peach',
		{ shade: 8, lights: [oval(112, 176, 4, 18, 4)] }
	),
	stroke(
		'M108 262Q116 254 124 262M140 263Q148 255 156 263M174 263Q182 255 190 263M208 263Q216 255 224 263M242 263Q250 255 258 263M276 263Q284 255 292 263M310 263Q318 255 326 263',
		'thin'
	),
	part(
		[
			joined(
				form(
					limb(
						[
							[112, 142],
							[98, 116],
							[92, 88]
						],
						6,
						5
					),
					'peach',
					{ shade: 2 }
				),
				form(
					limb(
						[
							[134, 140],
							[140, 112],
							[150, 86]
						],
						6,
						5
					),
					'peach',
					{ shade: 2 }
				)
			),
			...eye(91, 80, 13, { look: [1, 0], iris: 'moss' }),
			...eye(153, 78, 13, { look: [1, 0], iris: 'moss' })
		],
		'nod',
		1
	),
	mark(oval(104, 168, 8, 5), 'coral'),
	mark(oval(144, 168, 6, 5), 'coral'),
	form(oval(126, 172, 6, 7.4), 'ink', { shade: 0 }),
	part(
		[
			part(shellBack, undefined, undefined, ON_BACK),
			part(
				[
					part(
						baby({
							eyes: 'happy',
							plates: false,
							worn: [
								part(
									shellCap,
									undefined,
									undefined,
									'translate(20 -27) scale(0.66) rotate(7 60 75)'
								)
							]
						}),
						undefined,
						undefined,
						ON_BACK
					)
				],
				'rise',
				1
			),
			part(shellFront, undefined, undefined, ON_BACK)
		],
		'shake',
		1
	)
];

/* ------------------------------------------------------------------ Mama */

const mama: Node[] = [
	ground(258, 64),
	part(shellBack, undefined, undefined, EGG),
	part(baby({ eyes: 'happy', arms: 'up' }), 'rise', 0, EGG),
	part(shellFront, undefined, undefined, EGG),
	part(
		[
			...(
				[
					[-4, 128, -74],
					[14, 92, -50],
					[38, 58, -34],
					[70, 30, -14],
					[106, 14, 6]
				] as const
			).map(([x, y, angle]) =>
				part(
					[
						form(
							blob([
								[0, 8],
								[-15, -4],
								[-10, -24],
								[4, -38],
								[14, -18],
								[13, 2]
							]),
							'baby-plate',
							{ shade: 4 }
						),
						stroke('M0 2Q2 -14 3 -26', 'thin')
					],
					undefined,
					undefined,
					`translate(${x} ${y}) rotate(${angle})`
				)
			),
			form(
				blob([
					[-30, 300],
					[-20, 200],
					[-6, 140],
					[12, 92],
					[42, 52],
					[84, 26],
					[122, 22],
					[150, 40],
					[172, 62],
					[204, 74],
					[220, 92],
					[214, 114],
					[188, 128],
					[152, 132],
					[126, 140],
					[112, 168],
					[108, 220],
					[116, 300]
				]),
				'baby',
				{
					shade: 12,
					lights: [
						blob([
							[28, 84],
							[50, 58],
							[84, 38],
							[60, 64],
							[38, 92]
						])
					]
				}
			),
			form(
				blob([
					[36, 300],
					[40, 230],
					[58, 180],
					[84, 160],
					[106, 172],
					[106, 300]
				]),
				'baby-belly',
				{ edge: 'thin', shade: 0 }
			),
			stroke('M44 222Q74 234 106 224M38 254Q72 266 108 256M58 190Q82 200 106 192', 'thin'),
			form(oval(206, 86, 3, 4, -40), 'ink', { edge: 'none', shade: 0 }),
			stroke('M214 110Q184 122 158 110Q152 106 152 100'),
			mark(oval(146, 96, 12, 8), 'baby-cheek'),
			shut(122, 76, 15),
			stroke('M106 70L98 64M110 62L104 54M118 58L115 49', 'thick'),
			stroke('M104 44Q120 34 136 44', 'wide'),
			form(
				blob([
					[86, 66],
					[72, 58],
					[64, 66],
					[72, 78],
					[86, 78]
				]),
				'baby',
				{ shade: 3 }
			)
		],
		'from-left',
		0,
		'translate(31 24) scale(0.86)'
	),
	part(
		[
			form(
				'M232 58C232 58 212 46 212 32C212 22 226 18 232 29C238 18 252 22 252 32C252 46 232 58 232 58Z',
				'red',
				{ shade: 4, lights: [oval(220, 30, 3, 4, 30)] }
			),
			form(
				'M198 34C198 34 188 28 188 21C188 16 195 14 198 19C201 14 208 16 208 21C208 28 198 34 198 34Z',
				'coral',
				{ shade: 2 }
			)
		],
		'pop',
		2
	)
];

/* ------------------------------------------------------------------ Nobody here but a grown-up */

const disguise: Node[] = [
	ground(258, 70),
	part(shellBack, undefined, undefined, EGG),
	part(
		[
			...baby({
				right: 'none',
				plates: false,
				mouth: 'none',
				worn: [
					form(
						blob([
							[32, 24],
							[34, 4],
							[46, -8],
							[60, -11],
							[74, -8],
							[86, 4],
							[88, 24],
							[60, 28]
						]),
						'slate',
						{ shade: 5, lights: [oval(44, 3, 3, 6, 30)] }
					),
					form(
						blob([
							[30, 16],
							[60, 21],
							[90, 16],
							[90, 23],
							[60, 28],
							[30, 23]
						]),
						'red',
						{ edge: 'thin', shade: 0 }
					),
					form(
						limb(
							[
								[18, 22],
								[34, 28],
								[60, 30],
								[86, 28],
								[102, 22]
							],
							3.4
						),
						'slate',
						{ shade: 2 }
					),
					stroke(oval(46, 46, 12.6, 12.6), 'wide'),
					stroke(oval(74, 46, 12.6, 12.6), 'wide'),
					form(
						blob([
							[60, 44],
							[65, 52],
							[67, 62],
							[60, 66],
							[53, 62],
							[55, 52]
						]),
						'blush',
						{ shade: 3, lights: [oval(57.6, 55, 1.6, 4)] }
					),
					form(
						blob([
							[60, 64],
							[70, 62],
							[82, 68],
							[92, 60],
							[90, 72],
							[78, 78],
							[60, 72],
							[42, 78],
							[30, 72],
							[28, 60],
							[38, 68],
							[50, 62]
						]),
						'ink',
						{ shade: 0 }
					)
				]
			}),
			form(
				poly(
					[
						[55, 88],
						[65, 88],
						[63, 95],
						[69, 122],
						[60, 131],
						[51, 122],
						[57, 95]
					],
					1.6
				),
				'red',
				{
					shade: 2,
					marks: [mark('M48 104L72 98L72 103L48 109ZM48 116L72 110L72 115L48 121Z', 'yellow')]
				}
			)
		],
		'rise',
		0,
		EGG
	),
	form(
		limb(
			[
				[300, 184],
				[336, 176],
				[350, 122]
			],
			10,
			7
		),
		'baby',
		{ shade: 3 }
	),
	part(shellFront, undefined, undefined, EGG),
	part(
		[
			form(box(342, 66, 62, 50, 4), 'white', { shade: 3 }),
			form(oval(362, 86, 10, 11), 'green', {
				edge: 'thin',
				shade: 0,
				marks: [mark(oval(359, 84, 1.6), 'ink'), mark(oval(366, 84, 1.6), 'ink')]
			}),
			stroke('M358 90Q362 94 366 90', 'thin'),
			stroke('M378 80L396 80M378 88L396 88M378 96L390 96M350 106L396 106', 'thin'),
			form(oval(351, 117, 9, 8), 'baby', { shade: 2 })
		],
		'rise',
		2
	),
	part(
		[
			stroke('M92 214Q92 200 108 200Q124 200 124 214', 'wide'),
			form(box(66, 214, 84, 50, 6), 'brown', {
				shade: 7,
				marks: [mark(box(60, 234, 96, 4, 0.1), 'ink')]
			}),
			form(box(100, 229, 16, 12, 2), 'gold', { shade: 2 })
		],
		'drop',
		1
	)
];

/* ------------------------------------------------------------------ The alarm clock */

const snooze: Node[] = [
	ground(258, 64),
	ground(92, 44),
	part(shellBack, undefined, undefined, EGG),
	part(
		[
			...babyBody(),
			part(
				[
					babyHead({
						eyes: 'asleep',
						plates: false,
						mouth: 'none',
						worn: [
							form(oval(60, 69, 4, 4.6), 'ink', { shade: 0 }),
							form(
								blob([
									[31, 26],
									[38, 4],
									[60, -10],
									[84, -4],
									[102, 14],
									[110, 38],
									[104, 42],
									[94, 26],
									[88, 27],
									[60, 23]
								]),
								'blue',
								{
									shade: 5,
									marks: [
										...(
											[
												[48, 8],
												[68, 0],
												[84, 12],
												[64, 16],
												[99, 24]
											] as const
										).map(([x, y]) => mark(roundedStarPath(x, y, 4, 1.8), 'yellow'))
									]
								}
							),
							form(
								limb(
									[
										[31, 27],
										[60, 23],
										[89, 27]
									],
									5
								),
								'white',
								{ shade: 2 }
							),
							form(oval(108, 46, 8), 'white', { shade: 2 })
						]
					})
				],
				undefined,
				undefined,
				'rotate(8 60 80)'
			)
		],
		undefined,
		undefined,
		EGG
	),
	part(shellFront, undefined, undefined, EGG),
	form(
		blob([
			[168, 178],
			[186, 170],
			[206, 182],
			[232, 174],
			[258, 184],
			[284, 174],
			[310, 182],
			[332, 170],
			[348, 178],
			[346, 206],
			[336, 240],
			[318, 232],
			[300, 246],
			[280, 236],
			[258, 249],
			[236, 236],
			[216, 246],
			[198, 232],
			[180, 240],
			[170, 206]
		]),
		'violet',
		{
			shade: 7,
			marks: [
				mark(
					'M178 160L194 160L206 256L190 256ZM222 160L238 160L242 256L226 256ZM278 160L294 160L290 256L274 256ZM322 160L338 160L326 256L310 256Z',
					'lilac'
				)
			]
		}
	),
	form(
		blob([
			[166, 180],
			[186, 168],
			[206, 180],
			[232, 172],
			[258, 182],
			[284, 172],
			[310, 180],
			[332, 168],
			[350, 180],
			[330, 184],
			[310, 192],
			[284, 184],
			[258, 194],
			[232, 184],
			[206, 192],
			[186, 184]
		]),
		'cream',
		{ shade: 2 }
	),
	part(
		[
			form(
				limb(
					[
						[72, 246],
						[62, 260]
					],
					5
				),
				'gold',
				{ shade: 0 }
			),
			form(
				limb(
					[
						[112, 246],
						[122, 260]
					],
					5
				),
				'gold',
				{ shade: 0 }
			),
			form(oval(70, 172, 17, 12, -36), 'gold', { shade: 4, lights: [oval(65, 168, 4, 2, -36)] }),
			form(oval(114, 172, 17, 12, 36), 'gold', { shade: 4 }),
			stroke('M92 172L92 160', 'wide'),
			form(oval(92, 158, 6, 4), 'red', { shade: 0 }),
			form(oval(92, 212, 42), 'red', { shade: 8 }),
			form(oval(92, 212, 32), 'white', { shade: 4 }),
			...eye(81, 206, 7, { iris: 'blue', look: [0.8, -0.4] }),
			...eye(103, 206, 7, { iris: 'blue', look: [0.8, -0.4] }),
			form(oval(92, 226, 8, 9), 'ink', { shade: 0, marks: [mark(oval(92, 233, 6, 4), 'coral')] })
		],
		'shake',
		1
	),
	stroke(
		'M34 166L22 158M30 186L16 184M44 148L36 136M144 160L154 150M152 180L164 176',
		'wide',
		'red'
	),
	part(
		[
			stroke('M356 96L370 96L356 114L370 114', 'wide', 'blue'),
			stroke('M378 52L400 52L378 80L400 80', 'wide', 'blue')
		],
		'rise',
		1
	)
];

/* ------------------------------------------------------------------ The conjuror */

const rabbit: Node[] = [
	form(
		limb(
			[
				[76, 126],
				[66, 92],
				[68, 58]
			],
			9,
			8
		),
		'white',
		{ shade: 3 }
	),
	form(
		limb(
			[
				[104, 126],
				[116, 94],
				[136, 74]
			],
			9,
			8
		),
		'white',
		{ shade: 3 }
	),
	stroke('M76 116Q70 90 69 66M107 116Q118 94 130 82', 'wide', 'pink'),
	form(oval(90, 142, 30, 27), 'white', { shade: 5 }),
	...eye(79, 138, 7.6, { iris: 'rose', look: [0.8, -0.2] }),
	...eye(102, 138, 7.6, { iris: 'rose', look: [0.8, -0.2] }),
	form(
		blob([
			[86, 149],
			[95, 149],
			[90.5, 154]
		]),
		'pink',
		{ edge: 'thin', shade: 0 }
	),
	stroke('M90.5 154L90.5 157M82 156Q86 161 90.5 157Q95 161 99 156'),
	form(box(86.4, 159, 8.4, 8, 1), 'white', { edge: 'thin', shade: 0 }),
	stroke('M72 150L54 146M72 154L55 156M108 150L126 146M108 154L125 156', 'thin')
];

const conjuror: Node[] = [
	ground(258, 64),
	ground(90, 54),
	form(oval(90, 170, 50, 11), 'ink', { shade: 0 }),
	part([
		part(rabbit, 'rise', 1),
		form(
			blob([
				[54, 166],
				[60, 156],
				[72, 158],
				[74, 170],
				[60, 176]
			]),
			'white',
			{ shade: 2 }
		),
		form(
			blob([
				[126, 166],
				[120, 156],
				[108, 158],
				[106, 170],
				[120, 176]
			]),
			'white',
			{ shade: 2 }
		)
	]),
	form(
		'M40 170C44 200 50 232 54 256C66 265 114 265 126 256C130 232 136 200 140 170C122 184 58 184 40 170Z',
		'night',
		{
			shade: 7,
			marks: [mark('M42 190C60 204 120 204 138 190L136 208C118 222 62 222 45 208Z', 'red')],
			lights: [
				limb(
					[
						[56, 214],
						[62, 250]
					],
					2.6
				)
			]
		}
	),
	part(
		[
			form(
				limb(
					[
						[218, 98],
						[160, 62]
					],
					4
				),
				'ink',
				{ shade: 0 }
			),
			form(
				limb(
					[
						[172, 69.4],
						[160, 62]
					],
					4
				),
				'white',
				{ shade: 0 }
			),
			form(roundedStarPath(148, 54, 13, 6), 'yellow', { shade: 3 }),
			form(roundedStarPath(122, 24, 7, 3), 'yellow', { edge: 'thin', shade: 0 }),
			form(roundedStarPath(182, 34, 6, 2.6), 'yellow', { edge: 'thin', shade: 0 }),
			form(roundedStarPath(34, 92, 8, 3.6), 'yellow', { edge: 'thin', shade: 0 })
		],
		'pop',
		2
	),
	part(shellBack, undefined, undefined, EGG),
	part(
		baby({
			right: 'rest',
			left: 'up',
			eyes: 'open'
		}),
		undefined,
		undefined,
		EGG
	),
	part(shellFront, undefined, undefined, EGG),
	form(
		poly(
			[
				[254, 176],
				[230, 166],
				[230, 190]
			],
			4
		),
		'red',
		{ shade: 2 }
	),
	form(
		poly(
			[
				[262, 176],
				[286, 166],
				[286, 190]
			],
			4
		),
		'red',
		{ shade: 3 }
	),
	form(oval(258, 177, 6, 6.6), 'red', { shade: 2 })
];

/* ------------------------------------------------------------------ The knight and the butterfly */

const knight: Node[] = [
	ground(258, 62),
	part(
		[
			part(
				baby({
					feet: true,
					arms: 'rest',
					eyes: 'wide',
					look: [-0.7, -0.8],
					plates: false,
					worn: [
						form(
							blob(
								[
									[27, 34],
									[30, 10],
									[46, -6],
									[60, -9],
									[74, -6],
									[90, 10],
									[93, 34],
									[84, 27],
									[75, 33],
									[66, 27],
									[58, 33],
									[49, 27],
									[40, 33],
									[33, 28]
								],
								0.09
							),
							'shell',
							{
								shade: 5,
								marks: spots([oval(44, 8, 5, 4), oval(74, 4, 4, 3), oval(78, 20, 5, 4)]),
								lights: [oval(38, 12, 3, 8, 26)]
							}
						),
						form(
							blob([
								[57, -7],
								[52, -18],
								[62, -28],
								[84, -27],
								[100, -12],
								[84, -15],
								[72, -14],
								[65, -6]
							]),
							'red',
							{ shade: 4 }
						)
					]
				}),
				undefined,
				undefined,
				'translate(166 54) scale(1.533)'
			),
			form(
				blob(
					[
						[284, 172],
						[314, 164],
						[344, 172],
						[344, 206],
						[332, 232],
						[314, 244],
						[296, 232],
						[284, 206]
					],
					0.14
				),
				'blue',
				{
					shade: 7,
					marks: [
						mark('M307 160L321 160L321 250L307 250Z', 'yellow'),
						mark('M280 190L350 190L350 204L280 204Z', 'yellow')
					]
				}
			)
		],
		'hop',
		0
	),
	part(
		[
			form(
				poly(
					[
						[193, 168],
						[128, 88],
						[122, 76],
						[134, 80],
						[204, 158]
					],
					2
				),
				'wood',
				{ shade: 3 }
			),
			form(
				limb(
					[
						[184, 176],
						[212, 150]
					],
					5
				),
				'brown',
				{ shade: 2 }
			),
			form(oval(206, 172, 10, 9), 'baby', { shade: 2 })
		],
		'swing',
		0
	),
	part(
		[
			form(
				blob([
					[118, 68],
					[126, 40],
					[150, 26],
					[162, 42],
					[148, 62],
					[126, 72]
				]),
				'pink',
				{ shade: 4, marks: [mark(oval(144, 44, 7, 6), 'yellow')] }
			),
			form(
				blob([
					[114, 66],
					[102, 42],
					[78, 34],
					[72, 52],
					[88, 68],
					[108, 72]
				]),
				'pink',
				{ shade: 4, marks: [mark(oval(88, 50, 7, 6), 'yellow')] }
			),
			form(
				blob([
					[118, 72],
					[138, 72],
					[142, 86],
					[128, 92],
					[118, 80]
				]),
				'lilac',
				{ shade: 3 }
			),
			form(
				blob([
					[112, 72],
					[94, 74],
					[92, 88],
					[104, 92],
					[114, 80]
				]),
				'lilac',
				{ shade: 3 }
			),
			form(
				limb(
					[
						[116, 54],
						[115, 84]
					],
					4.6,
					3
				),
				'slate',
				{ shade: 0 }
			),
			stroke('M115 50Q110 38 102 36M117 50Q122 38 130 36', 'thick'),
			form(oval(116, 54, 7.4), 'slate', {
				shade: 0,
				marks: [mark(oval(113, 53, 2.2), 'white'), mark(oval(119, 53, 2.2), 'white')]
			})
		],
		'float',
		1
	)
];

/* ------------------------------------------------------------------ The daredevil */

const skate: Node[] = [
	{ ...mark(oval(258, 265, 104, 5), 'moss'), clear: true },
	part(
		[
			part(shellBack, undefined, undefined, 'translate(166 6) scale(1.533)'),
			part(
				baby({
					arms: 'up',
					plates: false,
					worn: [
						form(
							blob([
								[28, 32],
								[30, 12],
								[46, -4],
								[60, -7],
								[74, -4],
								[90, 12],
								[92, 32],
								[60, 26]
							]),
							'orange',
							{
								shade: 5,
								marks: [mark('M54 -10L66 -10L66 30L54 30Z', 'white')],
								lights: [oval(38, 12, 3, 8, 30)]
							}
						),
						stroke('M31 32Q32 60 46 74M89 32Q88 60 74 74')
					]
				}),
				undefined,
				undefined,
				'translate(166 6) scale(1.533)'
			),
			part(shellFront, undefined, undefined, 'translate(166 6) scale(1.533)'),
			form(
				limb(
					[
						[152, 220],
						[172, 234],
						[258, 236],
						[344, 234],
						[366, 218]
					],
					6
				),
				'rose',
				{ shade: 3 }
			),
			...[192, 324].flatMap((x) => [
				form(box(x - 9, 240, 18, 8, 2), 'steel', { shade: 2 }),
				form(oval(x - 13, 252, 10), 'yellow', {
					shade: 3,
					marks: [mark(oval(x - 13, 252, 4), 'steel')]
				}),
				form(oval(x + 13, 252, 10), 'yellow', {
					shade: 3,
					marks: [mark(oval(x + 13, 252, 4), 'steel')]
				})
			])
		],
		'from-left',
		0
	),
	part(
		[stroke('M138 120L86 120M150 150L64 150M146 182L96 182M138 210L74 210', 'wide', 'white')],
		'from-left',
		1
	)
];

/* ------------------------------------------------------------------ Up in a balloon */

const ENVELOPE =
	'M258 6C306 6 338 36 338 74C338 108 306 128 288 150L228 150C210 128 178 108 178 74C178 36 210 6 258 6Z';

const aloft: Node[] = [
	{ ...mark(oval(258, 266, 40, 4), 'moss'), clear: true },
	part(
		[
			stroke('M230 152L222 200M286 152L294 200M246 152L243 196M270 152L273 196', 'thick', 'gold'),
			part(shellBack, undefined, undefined, 'translate(212 146) scale(0.76)'),
			part(
				baby({ eyes: 'happy', left: 'up', plates: false }),
				undefined,
				undefined,
				'translate(212 149) scale(0.76)'
			),
			part(shellFront, undefined, undefined, 'translate(212 146) scale(0.76)'),
			form(ENVELOPE, 'red', {
				shade: 12,
				marks: [
					mark(
						'M258 0C222 20 206 50 210 84C214 112 232 130 240 156L252 156C240 124 234 104 234 76C234 44 244 20 258 0Z',
						'yellow'
					),
					mark(
						'M258 0C294 20 310 50 306 84C302 112 284 130 276 156L264 156C276 124 282 104 282 76C282 44 272 20 258 0Z',
						'yellow'
					)
				],
				lights: [oval(200, 56, 7, 17, 28)]
			}),
			form(box(226, 146, 64, 9, 4), 'wood', { shade: 2 }),
			stroke('M221 214L200 231M295 214L316 231', 'thick', 'gold'),
			form(
				blob([
					[200, 230],
					[208, 238],
					[206, 250],
					[194, 250],
					[192, 238]
				]),
				'sand',
				{ shade: 3 }
			),
			form(
				blob([
					[316, 230],
					[324, 238],
					[322, 250],
					[310, 250],
					[308, 238]
				]),
				'sand',
				{ shade: 3 }
			)
		],
		'rise',
		0
	),
	part(
		[
			form(
				blob([
					[92, 72],
					[110, 62],
					[128, 70],
					[132, 84],
					[116, 94],
					[96, 90]
				]),
				'sky',
				{ shade: 3, marks: [mark(oval(116, 88, 12, 6), 'white')] }
			),
			form(
				poly(
					[
						[130, 74],
						[144, 79],
						[130, 84]
					],
					2
				),
				'orange',
				{ shade: 0 }
			),
			...eye(122, 75, 5, { look: [1, 0] }),
			form(
				blob([
					[112, 76],
					[98, 52],
					[84, 46],
					[86, 62],
					[98, 80]
				]),
				'blue',
				{ shade: 3 }
			),
			form(
				poly(
					[
						[94, 76],
						[76, 72],
						[80, 88],
						[95, 86]
					],
					3
				),
				'blue',
				{ shade: 2 }
			)
		],
		'from-left',
		1
	)
];

/** The scenes of the second set, by the name `content/common/scenes.json` gives them. */
export const HATCHING_ENCORE: Readonly<Record<string, readonly Node[]>> = {
	'nesting-eggs': nesting,
	'puzzled-hen': odd,
	'bubble-gum': gum,
	'egg-lift': lift,
	'tiny-ghost': ghost,
	'bubble-bath': bath,
	'rock-star': rock,
	'wrong-shell': snail,
	'mama-kiss': mama,
	'grown-up': disguise,
	'alarm-clock': snooze,
	'rabbit-conjuror': conjuror,
	'butterfly-knight': knight,
	'egg-skateboard': skate,
	'balloon-ride': aloft
};
