/*
 * The second set of surprise scenes of « La recette farfelue » (ADR-116), in the 520 x 240 space of
 * the kitchen: the shelf at 108, the soup at 163, the front of the pot from 134 to 217, the counter
 * at 211. `behind` is drawn before the pot, `soup` in it, `front` over everything. The ingredient of
 * the group is the slot of each scene: about 50 x 64, its middle at 0.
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
	type Node
} from '../shared/art/art';
import { roundedStarPath, type XY } from '$lib/ui/companion/geometry';

export interface RecipeScene {
	readonly behind?: readonly Node[];
	readonly soup?: readonly Node[];
	readonly front?: readonly Node[];
}

/** The ingredient, its middle at `x`, `y`. */
function ingredient(x: number, y: number, scale = 0.8, angle = 0): Node {
	return part(
		[{ slot: 'ingredient' }],
		undefined,
		undefined,
		`translate(${x} ${y}) rotate(${angle}) scale(${scale})`
	);
}

const ground = (cx: number, half: number, y = 212): Node => ({
	...mark(oval(cx, y, half, 3.4), 'ink'),
	clear: true
});

const heart = (x: number, y: number, size: number): string => {
	const at = (dx: number, dy: number) => `${x + dx * size} ${y + dy * size}`;
	return `M${at(0, 1)}C${at(-1.1, 0.3)} ${at(-1.2, -0.3)} ${at(-1, -0.6)}C${at(-0.7, -1.1)} ${at(-0.2, -0.9)} ${at(0, -0.4)}C${at(0.2, -0.9)} ${at(0.7, -1.1)} ${at(1, -0.6)}C${at(1.2, -0.3)} ${at(1.1, 0.3)} ${at(0, 1)}Z`;
};

const toque = (x: number, y: number, size: number): Node =>
	part(
		[
			form(
				blob([
					[-22, -6],
					[-34, -20],
					[-26, -38],
					[-8, -40],
					[4, -48],
					[20, -40],
					[34, -32],
					[32, -14],
					[22, -6]
				]),
				'white',
				{ shade: 5 }
			),
			stroke('M-10 -10Q-12 -20 -9 -28M8 -10Q11 -20 9 -28', 'thin'),
			form(box(-22, -8, 44, 14, 3), 'white', { shade: 3 })
		],
		undefined,
		undefined,
		`translate(${x} ${y}) scale(${size})`
	);

/* ------------------------------------------------------------------ Eight arms in the kitchen */

const suckers = (points: readonly XY[]): Node[] =>
	points.map(([x, y]) => mark(oval(x, y, 2.6), 'blush'));

const octopus: RecipeScene = {
	behind: [],
	soup: [
		part(
			[
				form(
					limb(
						[
							[236, 150],
							[190, 128],
							[160, 96],
							[166, 60]
						],
						11,
						6
					),
					'rose',
					{ shade: 4 }
				),
				form(
					limb(
						[
							[286, 150],
							[330, 128],
							[362, 98],
							[356, 62]
						],
						11,
						6
					),
					'rose',
					{ shade: 4 }
				),
				...suckers([
					[196, 136],
					[180, 124],
					[168, 108],
					[326, 136],
					[342, 124],
					[354, 108]
				]),
				form(
					blob([
						[226, 164],
						[222, 130],
						[212, 104],
						[220, 72],
						[260, 54],
						[300, 72],
						[308, 104],
						[298, 130],
						[294, 164]
					]),
					'rose',
					{ shade: 9, lights: [oval(232, 86, 6, 13, 24)] }
				),
				...eye(243, 108, 12, { iris: 'violet', look: [-0.6, -0.5] }),
				...eye(277, 108, 12, { iris: 'violet', look: [0.6, -0.5] }),
				mark(oval(226, 124, 7, 4.4), 'coral'),
				mark(oval(294, 124, 7, 4.4), 'coral'),
				...smile(260, 124, 10, 9),
				toque(262, 62, 1)
			],
			'rise',
			0
		)
	],
	front: [
		part(
			[
				stroke('M166 64L150 22', 'wide', 'wood'),
				form(oval(146, 12, 8, 12, -20), 'wood', { shade: 3 }),
				form(
					blob([
						[158, 66],
						[160, 54],
						[170, 50],
						[176, 58],
						[170, 70]
					]),
					'rose',
					{ shade: 2 }
				)
			],
			'swing',
			1
		),
		part(
			[
				ingredient(366, 26, 0.62, 12),
				form(
					blob([
						[346, 62],
						[348, 50],
						[360, 47],
						[368, 56],
						[362, 68]
					]),
					'rose',
					{ shade: 2 }
				)
			],
			'swing',
			1
		),
		part(
			[
				form(
					limb(
						[
							[226, 158],
							[196, 176],
							[170, 168],
							[160, 190],
							[176, 202]
						],
						10,
						5
					),
					'rose',
					{ shade: 4 }
				),
				form(
					limb(
						[
							[294, 158],
							[322, 178],
							[348, 168],
							[360, 188],
							[346, 202]
						],
						10,
						5
					),
					'rose',
					{ shade: 4 }
				),
				form(
					limb(
						[
							[248, 164],
							[240, 188],
							[252, 204],
							[266, 196]
						],
						10,
						5
					),
					'rose',
					{ shade: 4 }
				),
				...suckers([
					[204, 176],
					[186, 176],
					[316, 178],
					[334, 177],
					[242, 186],
					[247, 198]
				])
			],
			'rise',
			1
		)
	]
};

/* ------------------------------------------------------------------ The sock fisher */

const penguin: Node[] = [
	form(
		blob([
			[196, 104],
			[212, 100],
			[222, 108],
			[216, 116],
			[198, 114]
		]),
		'orange',
		{ shade: 2 }
	),
	form(
		blob([
			[226, 106],
			[242, 100],
			[252, 108],
			[246, 116],
			[228, 114]
		]),
		'orange',
		{ shade: 2 }
	),
	form(
		blob([
			[222, 22],
			[246, 32],
			[252, 58],
			[256, 88],
			[244, 110],
			[222, 112],
			[200, 110],
			[188, 88],
			[192, 58],
			[198, 32]
		]),
		'night',
		{ shade: 7, lights: [oval(203, 48, 3, 10, 14)] }
	),
	form(
		blob([
			[224, 40],
			[236, 34],
			[245, 44],
			[244, 62],
			[248, 86],
			[240, 106],
			[222, 109],
			[204, 106],
			[197, 86],
			[201, 62],
			[202, 44],
			[212, 34]
		]),
		'white',
		{ edge: 'thin', shade: 5 }
	),
	...eye(215, 48, 6.6, { look: [0.9, 0.6], iris: 'brown' }),
	...eye(233, 48, 6.6, { look: [0.9, 0.6], iris: 'brown' }),
	form(
		poly(
			[
				[216, 57],
				[234, 56],
				[228, 66]
			],
			2
		),
		'orange',
		{ shade: 2 }
	),
	form(
		blob([
			[192, 60],
			[180, 78],
			[180, 96],
			[190, 92],
			[198, 76]
		]),
		'night',
		{ shade: 2 }
	),
	form(
		blob([
			[192, 30],
			[202, 12],
			[222, 6],
			[244, 12],
			[252, 30],
			[222, 26]
		]),
		'yellow',
		{ shade: 4 }
	),
	form(
		limb(
			[
				[180, 30],
				[200, 27],
				[222, 25],
				[246, 27],
				[264, 30]
			],
			4
		),
		'yellow',
		{ shade: 2 }
	)
];

const fisher: RecipeScene = {
	soup: [ingredient(206, 158, 0.72)],
	front: [
		part([
			part(penguin, 'hop', 0),
			part(
				[
					form(
						limb(
							[
								[236, 92],
								[330, 24]
							],
							2.8
						),
						'wood',
						{ shade: 0 }
					),
					form(
						blob([
							[250, 62],
							[262, 72],
							[256, 86],
							[240, 92],
							[236, 80],
							[246, 74]
						]),
						'night',
						{ shade: 2 }
					),
					stroke('M330 24Q334 60 332 98', 'thin'),
					part(
						[
							stroke('M332 98Q332 106 326 106', 'thick', 'steel'),
							form(
								blob(
									[
										[312, 104],
										[340, 102],
										[342, 126],
										[350, 138],
										[370, 144],
										[370, 158],
										[346, 160],
										[318, 158],
										[314, 134]
									],
									0.13
								),
								'red',
								{
									shade: 5,
									marks: [
										mark(
											'M308 112L346 110L346 117L308 119ZM308 126L350 124L350 131L308 133Z',
											'white'
										),
										mark(oval(366, 152, 9, 12), 'white'),
										mark(oval(318, 156, 9, 9), 'white')
									]
								}
							),
							form(box(309, 98, 34, 10, 4), 'white', { shade: 2 }),
							mark('M328 158C328 158 322 168 328 171C334 168 328 158 328 158Z', 'moss'),
							mark('M352 160C352 160 346 170 352 173C358 170 352 160 352 160Z', 'moss')
						],
						'rise',
						1
					)
				],
				'nod',
				1
			)
		])
	]
};

/* ------------------------------------------------------------------ The masked thief */

const raccoonPaw = (x: number): Node[] => [
	form(
		blob([
			[x - 12, 164],
			[x - 11, 146],
			[x, 140],
			[x + 11, 146],
			[x + 12, 164],
			[x, 170]
		]),
		'slate',
		{ shade: 3 }
	),
	stroke(`M${x - 4} 168L${x - 4} 160M${x + 4} 168L${x + 4} 160`, 'thin')
];

const thief: RecipeScene = {
	behind: [
		part(
			[
				form(
					limb(
						[
							[316, 176],
							[372, 160],
							[392, 116],
							[380, 76]
						],
						13,
						9
					),
					'grey',
					{
						shade: 4,
						marks: [
							mark(
								'M330 140L352 186L366 186L346 140ZM360 128L398 158L406 146L366 116ZM370 92L410 104L410 90L366 78Z',
								'night'
							)
						]
					}
				)
			],
			'swing',
			2
		),
		part(
			[
				form(
					blob([
						[206, 168],
						[204, 130],
						[224, 110],
						[260, 104],
						[296, 110],
						[316, 130],
						[314, 168]
					]),
					'grey',
					{ shade: 8 }
				),
				form(
					blob([
						[212, 74],
						[204, 44],
						[222, 38],
						[238, 54]
					]),
					'grey',
					{ shade: 3, marks: [mark(oval(217, 54, 6, 9, -20), 'night')] }
				),
				form(
					blob([
						[308, 74],
						[316, 44],
						[298, 38],
						[282, 54]
					]),
					'grey',
					{ shade: 3, marks: [mark(oval(303, 54, 6, 9, 20), 'night')] }
				),
				form(
					blob([
						[260, 48],
						[294, 54],
						[314, 80],
						[322, 100],
						[302, 114],
						[282, 126],
						[260, 132],
						[238, 126],
						[218, 114],
						[198, 100],
						[206, 80],
						[226, 54]
					]),
					'grey',
					{
						shade: 7,
						marks: [
							mark(
								blob([
									[260, 92],
									[276, 104],
									[282, 122],
									[260, 136],
									[238, 122],
									[244, 104]
								]),
								'white'
							),
							mark(
								blob([
									[196, 96],
									[214, 76],
									[240, 74],
									[258, 88],
									[262, 88],
									[280, 74],
									[306, 76],
									[324, 96],
									[300, 104],
									[276, 102],
									[262, 96],
									[258, 96],
									[244, 102],
									[220, 104]
								]),
								'night'
							),
							mark(
								blob([
									[254, 46],
									[266, 46],
									[264, 78],
									[260, 84],
									[256, 78]
								]),
								'slate'
							)
						]
					}
				),
				...eye(239, 89, 9, { look: [1, 0], iris: 'gold' }),
				...eye(281, 89, 9, { look: [1, 0], iris: 'gold' }),
				form(oval(260, 109, 7, 5), 'ink', {
					edge: 'none',
					shade: 0,
					lights: [oval(258, 107, 2.4, 1.2)]
				}),
				stroke('M260 114Q260 122 268 122Q275 121 278 116')
			],
			'rise',
			0
		)
	],
	front: [
		part([...raccoonPaw(206)], 'rise', 0),
		part(
			[
				form(
					limb(
						[
							[306, 146],
							[332, 120],
							[338, 88]
						],
						11,
						9
					),
					'grey',
					{ shade: 3 }
				),
				ingredient(350, 48, 0.74, 10),
				form(
					blob([
						[326, 92],
						[326, 76],
						[338, 68],
						[350, 74],
						[350, 92],
						[338, 98]
					]),
					'slate',
					{ shade: 3 }
				),
				stroke('M334 70L334 78M342 70L342 78', 'thin')
			],
			'rise',
			1
		),
		part([stroke('M392 42L404 34M396 56L410 56M384 30L390 18', 'wide', 'gold')], 'pop', 2)
	]
};

/* ------------------------------------------------------------------ The soup erupts */

const geyser: RecipeScene = {
	soup: [
		part(
			[
				form(
					blob([
						[196, 170],
						[214, 150],
						[222, 112],
						[217, 92],
						[198, 78],
						[206, 64],
						[228, 68],
						[246, 62],
						[262, 68],
						[282, 62],
						[300, 70],
						[318, 64],
						[326, 78],
						[305, 92],
						[298, 112],
						[306, 150],
						[326, 170]
					]),
					'soup',
					{
						shade: 9,
						lights: [
							limb(
								[
									[232, 146],
									[238, 112],
									[234, 86]
								],
								4,
								3
							),
							limb(
								[
									[252, 132],
									[254, 100]
								],
								2.4
							)
						]
					}
				),
				stroke('M276 148Q268 118 276 84M290 140Q284 120 288 98', 'thin')
			],
			'rise',
			0
		),
		part(
			[
				part([ingredient(262, 46, 0.66)], 'float', 1),
				joined(
					...(
						[
							[214, 72, 11],
							[236, 78, 13],
							[262, 76, 14],
							[288, 78, 12],
							[308, 72, 11]
						] as const
					).map(([x, y, r]) => form(oval(x, y, r), 'mint', { shade: 3 }))
				)
			],
			'rise',
			0
		)
	],
	front: [
		part(
			(
				[
					[172, 84, -36],
					[150, 118, -58],
					[348, 80, 36],
					[374, 116, 58],
					[188, 34, -20],
					[338, 32, 24]
				] as const
			).map(([x, y, angle]) =>
				part(
					[
						form('M0 -13C4 -5 8 0 8 5C8 10 4 13 0 13C-4 13 -8 10 -8 5C-8 0 -4 -5 0 -13Z', 'soup', {
							shade: 3,
							lights: [oval(-3, 4, 1.6, 3)]
						})
					],
					undefined,
					undefined,
					`translate(${x} ${y}) rotate(${angle})`
				)
			),
			'pop',
			1
		)
	]
};

/* ------------------------------------------------------------------ Delivered by scooter */

const wheel = (x: number): Node[] => [
	form(oval(x, 198, 15), 'night', {
		shade: 0,
		marks: [mark(oval(x, 198, 8), 'steel'), mark(oval(x, 198, 3), 'night')]
	})
];

const scooter: RecipeScene = {
	soup: [],
	front: [
		ground(74, 70, 213),
		part(
			[
				stroke('M14 122Q2 116 4 102M10 138Q-4 138 -8 128', 'thick', 'steel'),
				...wheel(32),
				form(
					blob(
						[
							[14, 190],
							[10, 166],
							[26, 154],
							[66, 156],
							[74, 176],
							[98, 180],
							[108, 160],
							[116, 132],
							[124, 134],
							[124, 168],
							[112, 196],
							[52, 196],
							[48, 182],
							[30, 176]
						],
						0.12
					),
					'red',
					{ shade: 6, lights: [oval(32, 162, 12, 3, -6)] }
				),
				...wheel(118),
				form(
					blob([
						[96, 188],
						[104, 174],
						[122, 172],
						[134, 184],
						[118, 184],
						[106, 192]
					]),
					'red',
					{ shade: 3 }
				),
				form(
					limb(
						[
							[120, 138],
							[112, 112]
						],
						3
					),
					'steel',
					{ shade: 0 }
				),
				form(oval(127, 142, 6, 7), 'yellow', { shade: 2 }),
				form(box(28, 146, 46, 10, 4), 'brown', { shade: 3 }),
				form(
					limb(
						[
							[42, 148],
							[18, 160],
							[4, 150]
						],
						2.6,
						1.8
					),
					'pink',
					{ shade: 0 }
				),
				form(
					limb(
						[
							[58, 142],
							[84, 152],
							[86, 178]
						],
						8,
						6
					),
					'grey',
					{ shade: 2 }
				),
				form(oval(92, 180, 11, 6), 'grey', { shade: 2 }),
				form(
					blob([
						[52, 94],
						[72, 100],
						[76, 124],
						[74, 148],
						[54, 152],
						[40, 144],
						[40, 116]
					]),
					'blue',
					{ shade: 5 }
				),
				form(
					limb(
						[
							[62, 112],
							[86, 124],
							[110, 114]
						],
						6,
						5
					),
					'blue',
					{ shade: 2 }
				),
				form(oval(112, 112, 6), 'grey', { shade: 2 }),
				form(oval(36, 62, 17, 18), 'grey', {
					shade: 3,
					marks: [mark(oval(36, 63, 10, 11), 'pink')]
				}),
				form(
					blob([
						[44, 76],
						[58, 54],
						[80, 52],
						[96, 66],
						[112, 82],
						[104, 92],
						[82, 98],
						[56, 96]
					]),
					'grey',
					{ shade: 5 }
				),
				form(oval(112, 82, 5, 4.6), 'pink', { shade: 0 }),
				...eye(84, 73, 7.4, { look: [0.8, 0.1], iris: 'brown' }),
				stroke('M104 91Q96 96 88 92M100 84L118 92M100 86L114 98', 'thin'),
				form(
					blob([
						[44, 72],
						[46, 50],
						[64, 38],
						[84, 42],
						[96, 60],
						[70, 62]
					]),
					'orange',
					{ shade: 5, lights: [oval(60, 48, 7, 3, -28)] }
				),
				stroke('M52 70Q58 88 74 96'),
				form(box(-4, 110, 40, 36, 3), 'wood', {
					shade: 5,
					marks: [form(heart(16, 130, 8), 'red', { edge: 'none', shade: 0 })]
				}),
				part([ingredient(16, 88, 0.62)], 'hop', 1)
			],
			'from-left',
			0,
			'translate(14 23) scale(0.9)'
		)
	]
};

/* ------------------------------------------------------------------ The submarine of the soup */

const submarine: RecipeScene = {
	soup: [
		part(
			[
				form(
					limb(
						[
							[300, 84],
							[300, 30],
							[322, 26]
						],
						5
					),
					'steel',
					{ shade: 2 }
				),
				form(oval(326, 26, 6, 9), 'glass', { shade: 2, lights: [oval(325, 23, 1.8, 3)] }),
				part([ingredient(250, 62, 0.72)], 'hop', 2),
				form(
					poly(
						[
							[222, 128],
							[226, 82],
							[278, 82],
							[284, 128]
						],
						6
					),
					'orange',
					{ shade: 5 }
				),
				form(box(220, 76, 62, 10, 4), 'rust', { shade: 3 }),
				form(
					blob([
						[146, 150],
						[166, 122],
						[214, 110],
						[270, 108],
						[326, 116],
						[360, 138],
						[366, 158],
						[330, 184],
						[190, 184],
						[152, 168]
					]),
					'orange',
					{
						shade: 10,
						lights: [oval(196, 124, 20, 4, -14)],
						marks: [mark('M140 160L380 160L380 190L140 190Z', 'rust')]
					}
				),
				...[206, 252, 298].map((x) =>
					form(oval(x, 138, 13), 'steel', {
						shade: 0,
						marks: [
							form(oval(x, 138, 9), 'glass', {
								edge: 'thin',
								shade: 3,
								lights: [oval(x - 3, 134, 2, 3, 30)]
							})
						]
					})
				),
				...eye(252, 139, 5, { iris: 'moss', look: [1, 0] }),
				form(
					blob([
						[334, 130],
						[346, 140],
						[346, 150],
						[330, 148]
					]),
					'yellow',
					{ shade: 2 }
				)
			],
			'rise',
			0
		)
	],
	front: [
		part(
			[
				form(oval(186, 158, 13, 6), 'mint', { edge: 'thin', shade: 0 }),
				form(oval(348, 160, 11, 5), 'mint', { edge: 'thin', shade: 0 }),
				form(oval(142, 92, 9), 'soup', { clear: true, shade: 0, lights: [oval(139, 89, 2.6)] }),
				form(oval(128, 66, 6), 'soup', { clear: true, shade: 0, lights: [oval(126, 64, 1.8)] }),
				form(oval(154, 58, 4), 'soup', { clear: true, shade: 0 })
			],
			'rise',
			1
		)
	]
};

/* ------------------------------------------------------------------ The elephant and the pepper */

const elephant: RecipeScene = {
	behind: [
		part(
			[
				form(
					blob([
						[-40, 240],
						[-36, 150],
						[-10, 112],
						[40, 104],
						[92, 124],
						[112, 170],
						[112, 240]
					]),
					'steel',
					{ shade: 9 }
				),
				form(
					blob([
						[16, 44],
						[-18, 30],
						[-34, 66],
						[-24, 108],
						[6, 118],
						[24, 92]
					]),
					'steel',
					{
						shade: 6,
						marks: [
							mark(
								blob([
									[8, 54],
									[-12, 46],
									[-20, 70],
									[-12, 98],
									[6, 102],
									[14, 84]
								]),
								'pink'
							)
						]
					}
				),
				form(
					blob([
						[20, 60],
						[34, 32],
						[64, 22],
						[94, 34],
						[108, 62],
						[106, 96],
						[84, 118],
						[48, 118],
						[24, 96]
					]),
					'steel',
					{ shade: 8, lights: [oval(46, 44, 9, 5, -32)] }
				),
				form(
					limb(
						[
							[92, 82],
							[128, 96],
							[150, 80],
							[156, 50],
							[176, 38]
						],
						17,
						9
					),
					'steel',
					{ shade: 5 }
				),
				stroke(
					'M118 82Q114 94 116 108M132 78Q132 90 138 98M140 68Q148 74 158 78M144 54Q152 58 164 60',
					'thin'
				),
				form(
					blob([
						[80, 104],
						[96, 112],
						[110, 124],
						[102, 128],
						[84, 120]
					]),
					'white',
					{ shade: 2 }
				),
				stroke('M32 66L46 72L32 78M72 66L58 72L72 78', 'wide'),
				stroke('M28 56Q38 50 46 58M58 58Q66 50 76 54', 'wide'),
				mark(oval(44, 92, 9, 6), 'pink'),
				form(
					limb(
						[
							[52, 22],
							[56, 8]
						],
						3,
						2
					),
					'steel',
					{ shade: 0 }
				),
				stroke('M60 24Q66 12 74 12')
			],
			'from-left',
			0,
			'translate(36 8) scale(0.84)'
		)
	],
	soup: [part([ingredient(300, 148, 0.8, 12)], 'shake', 2)],
	front: [
		part(
			[
				part(
					[
						form(
							blob([
								[-10, -20],
								[-13, 4],
								[-9, 24],
								[9, 24],
								[13, 4],
								[10, -20]
							]),
							'wood',
							{ shade: 4 }
						),
						form(oval(0, -24, 8, 7), 'brown', { shade: 2 }),
						form(box(-12, 20, 24, 8, 3), 'brown', { shade: 2 })
					],
					undefined,
					undefined,
					'translate(196 40) rotate(126)'
				),
				form(
					blob([
						[168, 32],
						[180, 26],
						[188, 34],
						[184, 50],
						[172, 50]
					]),
					'steel',
					{ shade: 2 }
				)
			],
			'shake',
			1
		),
		part(
			(
				[
					[222, 62],
					[232, 74],
					[218, 78],
					[244, 86],
					[228, 94],
					[214, 98],
					[250, 104],
					[236, 112],
					[222, 116],
					[260, 120],
					[244, 128],
					[210, 124]
				] as const
			).map(([x, y], index) => mark(oval(x, y, index % 3 === 0 ? 2.8 : 2), 'ink')),
			'drop',
			1
		)
	]
};

/* ------------------------------------------------------------------ On a strand of spaghetti */

const fork = (x: number): Node[] => [
	form(
		poly(
			[
				[x - 4, 214],
				[x - 3, 128],
				[x + 3, 128],
				[x + 4, 214]
			],
			2
		),
		'steel',
		{ shade: 2 }
	),
	form(
		`M${x - 14} 84C${x - 14} 84 ${x - 16} 124 ${x - 4} 130L${x + 4} 130C${x + 16} 124 ${x + 14} 84 ${x + 14} 84L${x + 9} 84L${x + 8} 108L${x + 4} 108L${x + 3} 84L${x - 3} 84L${x - 4} 108L${x - 8} 108L${x - 9} 84Z`,
		'steel',
		{ shade: 2 }
	),
	form(oval(x, 213, 17, 5), 'gold', { shade: 2 })
];

const tightrope: RecipeScene = {
	front: [
		...fork(106),
		...fork(414),
		stroke('M112 108Q180 110 240 124Q330 124 408 108', 'wide'),
		stroke('M112 108Q180 110 240 124Q330 124 408 108', 'thick', 'yellow'),
		part(
			[
				form(
					limb(
						[
							[256, 92],
							[300, 62]
						],
						2.6
					),
					'wood',
					{ shade: 0 }
				),
				form(
					'M252 46C258 18 300 0 336 22C348 32 352 44 350 56C340 50 332 52 328 60C318 50 306 48 300 58C292 46 282 42 274 48C268 40 258 38 252 46Z',
					'pink',
					{
						shade: 6,
						marks: [
							mark(
								'M274 48C276 26 292 14 308 12C302 24 298 40 300 58C292 46 282 42 274 48ZM328 60C330 40 324 24 308 12C330 14 352 34 350 56C340 50 332 52 328 60Z',
								'rose'
							)
						]
					}
				),
				form(oval(309, 10, 3.6), 'yellow', { shade: 0 }),
				ingredient(240, 96, 0.84, -6)
			],
			'swing',
			0
		),
		part([stroke('M206 54L196 46M200 72L188 70', 'wide', 'gold')], 'pop', 2)
	],
	soup: [
		part(
			[
				form('M298 170C300 146 310 130 330 122C326 136 328 154 336 170Z', 'steel', { shade: 4 }),
				form('M182 170C184 152 192 140 208 134C205 146 207 158 213 170Z', 'steel', { shade: 3 }),
				stroke(
					'M288 172Q296 166 304 172Q312 178 320 172Q328 166 336 172Q342 176 348 172M172 172Q180 166 188 172Q196 178 204 172Q212 166 220 172',
					'thick',
					'white'
				)
			],
			'float',
			0
		)
	]
};

/* ------------------------------------------------------------------ A shark? */

const shark: RecipeScene = {
	behind: [],
	soup: [
		part([ingredient(338, 140, 0.66, 16)], 'shake', 1),
		part(
			[
				form(
					blob([
						[172, 118],
						[150, 98],
						[142, 108],
						[150, 126],
						[140, 146],
						[150, 154],
						[174, 138]
					]),
					'rust',
					{ shade: 3 }
				),
				form(
					blob([
						[166, 128],
						[188, 104],
						[224, 98],
						[258, 108],
						[274, 128],
						[258, 150],
						[224, 162],
						[188, 152]
					]),
					'orange',
					{
						shade: 8,
						lights: [oval(204, 110, 15, 3.4, -10)],
						marks: [
							mark(
								blob([
									[200, 100],
									[212, 98],
									[216, 130],
									[208, 158],
									[196, 156],
									[204, 128]
								]),
								'white'
							)
						]
					}
				),
				...eye(246, 122, 8.6, { look: [1, -0.2], iris: 'brown' }),
				stroke('M240 108L256 111', 'wide'),
				stroke('M258 138Q250 142 244 138'),
				form(
					blob([
						[218, 134],
						[204, 138],
						[198, 150],
						[212, 152],
						[222, 144]
					]),
					'rust',
					{ shade: 2 }
				),
				form(
					'M196 100C200 64 226 36 262 26C250 46 246 74 252 102C234 94 214 94 196 100Z',
					'steel',
					{
						shade: 7,
						lights: [
							limb(
								[
									[212, 84],
									[222, 62]
								],
								3,
								2
							)
						]
					}
				),
				stroke('M232 46L240 52M226 54L234 60', 'thick'),
				stroke('M204 98Q210 140 216 162M234 98Q232 130 224 162', 'thick', 'red'),
				form(
					blob([
						[204, 90],
						[196, 84],
						[194, 94],
						[202, 98],
						[196, 106],
						[208, 104]
					]),
					'red',
					{ shade: 0 }
				)
			],
			'rise',
			0
		)
	],
	front: [
		part([stroke('M372 104L384 96M376 118L390 118M362 92L368 80', 'wide', 'red')], 'pop', 2),
		part(
			[
				form(oval(176, 158, 12, 5), 'mint', { edge: 'thin', shade: 0 }),
				form(oval(268, 162, 14, 5), 'mint', { edge: 'thin', shade: 0 })
			],
			'pop',
			0
		)
	]
};

/* ------------------------------------------------------------------ The capybara takes the waters */

const capybara: RecipeScene = {
	soup: [
		part(
			[
				form(
					blob([
						[178, 172],
						[176, 142],
						[196, 124],
						[240, 120],
						[300, 126],
						[330, 146],
						[334, 172]
					]),
					'wood',
					{ shade: 8 }
				),
				form(oval(216, 66, 10, 12, -14), 'brown', { shade: 3 }),
				form(oval(292, 64, 10, 12, 14), 'brown', { shade: 3 }),
				form(
					blob(
						[
							[254, 62],
							[286, 64],
							[306, 80],
							[310, 106],
							[304, 134],
							[284, 148],
							[254, 151],
							[224, 148],
							[204, 134],
							[198, 106],
							[202, 80],
							[222, 64]
						],
						0.18
					),
					'wood',
					{
						shade: 8,
						lights: [oval(216, 88, 4, 9, 20)]
					}
				),
				form(
					blob(
						[
							[254, 104],
							[276, 106],
							[288, 120],
							[284, 138],
							[254, 146],
							[224, 138],
							[220, 120],
							[232, 106]
						],
						0.18
					),
					'brown',
					{ edge: 'thin', shade: 0 }
				),
				mark(oval(241, 116, 4, 3), 'ink'),
				mark(oval(267, 116, 4, 3), 'ink'),
				stroke('M254 124L254 130Q246 138 238 132M254 130Q262 138 270 132'),
				shut(224, 92, 9, false),
				shut(284, 92, 9, false),
				mark(oval(213, 108, 8, 5), 'coral'),
				mark(oval(295, 108, 8, 5), 'coral')
			],
			'rise',
			0
		)
	],
	front: [
		part(
			[
				form(
					blob([
						[214, 66],
						[224, 56],
						[254, 54],
						[284, 56],
						[294, 66],
						[254, 74]
					]),
					'white',
					{ shade: 3, marks: [mark('M210 58L300 58L300 62L210 62Z', 'sky')] }
				),
				ingredient(254, 36, 0.66)
			],
			'drop',
			1
		),
		part(
			[
				stroke('M164 128Q154 116 164 104Q174 92 164 78', 'wide', 'steel'),
				stroke('M350 124Q340 112 350 100Q360 88 350 74', 'wide', 'steel'),
				stroke('M384 132Q376 122 384 112Q392 102 384 92', 'wide', 'steel')
			],
			'rise',
			1
		),
		part(
			[
				form(
					blob(
						[
							[80, 212],
							[78, 196],
							[84, 186],
							[112, 186],
							[118, 196],
							[116, 212]
						],
						0.1
					),
					'rose',
					{ shade: 4 }
				),
				form(oval(98, 187, 16, 4), 'green', { edge: 'thin', shade: 0 }),
				stroke('M96 186L104 158', 'wide', 'sky'),
				form(oval(112, 182, 9), 'yellow', { shade: 2 })
			],
			'drop',
			0
		)
	]
};

/* ------------------------------------------------------------------ The robot cook */

const robot: RecipeScene = {
	behind: [
		part(
			[
				form(box(206, 118, 108, 70, 10), 'sea', { shade: 9 }),
				form(box(240, 104, 40, 18, 4), 'steel', { shade: 3 }),
				form(
					limb(
						[
							[260, 38],
							[260, 20]
						],
						2.4
					),
					'steel',
					{ shade: 0 }
				),
				part([form(oval(260, 15, 7), 'red', { shade: 2 })], 'pop', 1),
				form(box(184, 62, 16, 26, 5), 'steel', { shade: 3 }),
				form(box(320, 62, 16, 26, 5), 'steel', { shade: 3 }),
				form(box(196, 36, 128, 74, 16), 'sea', { shade: 9, lights: [oval(214, 48, 9, 3.4, -24)] }),
				form(box(210, 49, 100, 48, 10), 'night', { shade: 0 }),
				part(
					[
						form(heart(238, 72, 11), 'coral', { edge: 'none', shade: 0 }),
						form(heart(282, 72, 11), 'coral', { edge: 'none', shade: 0 })
					],
					'pop',
					1
				),
				stroke('M250 85Q260 93 270 85', 'wide', 'coral')
			],
			'rise',
			0
		)
	],
	soup: [ingredient(212, 158, 0.72)],
	front: [
		part(
			[
				form(
					limb(
						[
							[312, 136],
							[344, 132],
							[352, 108],
							[326, 92]
						],
						4.6
					),
					'steel',
					{ shade: 2 }
				),
				form(box(304, 84, 22, 16, 4), 'steel', { shade: 3 }),
				form(
					limb(
						[
							[306, 100],
							[300, 122]
						],
						3
					),
					'steel',
					{ shade: 0 }
				),
				stroke(
					'M299 120Q276 140 288 164Q300 176 304 160Q312 136 299 120M299 120Q290 142 296 166M299 120Q302 144 300 166',
					'thick',
					'slate'
				)
			],
			'shake',
			1
		),
		part(
			[
				form(
					limb(
						[
							[210, 136],
							[174, 128],
							[164, 96],
							[148, 66]
						],
						4.6
					),
					'steel',
					{ shade: 2 }
				),
				form(box(136, 54, 20, 18, 4), 'steel', { shade: 3 }),
				form(box(136, 22, 22, 28, 4), 'white', { shade: 3 }),
				form(box(138, 14, 18, 10, 3), 'red', { shade: 2 }),
				mark(oval(147, 38, 5), 'sky')
			],
			'swing',
			1
		),
		part(
			[
				form(oval(326, 150, 6), 'mint', { edge: 'thin', shade: 0 }),
				form(oval(270, 136, 5), 'mint', { edge: 'thin', shade: 0 }),
				form(oval(338, 134, 4), 'mint', { edge: 'thin', shade: 0 })
			],
			'pop',
			2
		)
	]
};

/* ------------------------------------------------------------------ The jury of mice */

const MICE = [
	{ x: 196, coat: 'grey', bow: 'red' },
	{ x: 260, coat: 'sand', bow: 'blue' },
	{ x: 324, coat: 'wood', bow: 'gold' }
] as const;

const jury: RecipeScene = {
	soup: [part([ingredient(260, 156, 0.84)], 'hop', 0)],
	front: MICE.map(({ x, coat, bow }, index) =>
		part(
			[
				form(
					limb(
						[
							[x + 10, 102],
							[x + 26, 106],
							[x + 28, 124]
						],
						2,
						1.4
					),
					'pink',
					{ shade: 0 }
				),
				form(
					blob([
						[x - 15, 106],
						[x - 15, 84],
						[x, 72],
						[x + 15, 84],
						[x + 15, 106],
						[x, 109]
					]),
					coat,
					{ shade: 4 }
				),
				form(oval(x - 14, 48, 11, 12), coat, {
					shade: 2,
					marks: [mark(oval(x - 14, 49, 6.6, 7.4), 'pink')]
				}),
				form(oval(x + 14, 48, 11, 12), coat, {
					shade: 2,
					marks: [mark(oval(x + 14, 49, 6.6, 7.4), 'pink')]
				}),
				form(
					blob([
						[x, 46],
						[x + 15, 52],
						[x + 18, 66],
						[x + 8, 77],
						[x, 80],
						[x - 8, 77],
						[x - 18, 66],
						[x - 15, 52]
					]),
					coat,
					{ shade: 4 }
				),
				...(index === 1
					? [shut(x - 7, 62, 4.6), shut(x + 7, 62, 4.6)]
					: [...eye(x - 7, 61, 4.8), ...eye(x + 7, 61, 4.8)]),
				form(oval(x, 70, 3, 2.4), 'pink', { edge: 'thin', shade: 0 }),
				stroke(`M${x - 4} 75Q${x} 78 ${x + 4} 75`, 'thin'),
				form(
					poly(
						[
							[x - 1, 84],
							[x - 10, 79],
							[x - 10, 89]
						],
						2
					),
					bow,
					{ edge: 'thin', shade: 0 }
				),
				form(
					poly(
						[
							[x + 1, 84],
							[x + 10, 79],
							[x + 10, 89]
						],
						2
					),
					bow,
					{ edge: 'thin', shade: 0 }
				),
				part(
					[
						form(
							limb(
								[
									[x - 14, 90],
									[x - 20, 74],
									[x - 15, 36]
								],
								1.6
							),
							'wood',
							{ edge: 'thin', shade: 0 }
						),
						form(oval(x - 18, 78, 4.4), coat, { edge: 'thin', shade: 0 }),
						form(oval(x - 13, 20, 18), 'white', { shade: 3 }),
						index === 0
							? form(roundedStarPath(x - 13, 20, 12, 5.6), 'yellow', { edge: 'thin', shade: 0 })
							: index === 1
								? form(heart(x - 13, 21, 10), 'red', { edge: 'thin', shade: 0 })
								: form(oval(x - 13, 20, 11), 'yellow', {
										edge: 'thin',
										shade: 0,
										marks: [
											mark(oval(x - 17, 17, 1.6), 'ink'),
											mark(oval(x - 9, 17, 1.6), 'ink'),
											mark(
												`M${x - 20} 22L${x - 6} 22C${x - 7} 30 ${x - 19} 30 ${x - 20} 22Z`,
												'ink'
											)
										]
									})
					],
					'rise',
					index === 0 ? 0 : index === 1 ? 1 : 2
				)
			],
			'rise',
			0
		)
	)
};

/* ------------------------------------------------------------------ The cat who would be a witch */

const witch: RecipeScene = {
	behind: [
		part(
			[
				form(
					limb(
						[
							[196, 190],
							[150, 176],
							[126, 136],
							[142, 100],
							[132, 74]
						],
						9,
						6
					),
					'night',
					{ shade: 3 }
				)
			],
			'swing',
			1
		),
		part(
			[
				form(
					blob([
						[200, 184],
						[204, 136],
						[232, 118],
						[272, 118],
						[300, 136],
						[304, 184]
					]),
					'night',
					{ shade: 7 }
				),
				form(
					poly(
						[
							[206, 104],
							[200, 52],
							[240, 76]
						],
						5
					),
					'night',
					{ shade: 3, marks: [mark('M210 92L206 66L226 78Z', 'rose')] }
				),
				form(
					poly(
						[
							[300, 104],
							[306, 52],
							[266, 76]
						],
						5
					),
					'night',
					{ shade: 3, marks: [mark('M296 92L300 66L280 78Z', 'rose')] }
				),
				form(
					blob([
						[253, 70],
						[290, 78],
						[308, 100],
						[302, 124],
						[278, 138],
						[253, 141],
						[228, 138],
						[204, 124],
						[198, 100],
						[216, 78]
					]),
					'night',
					{ shade: 0, lights: [oval(214, 98, 3, 8, 30)] }
				),
				...eye(234, 104, 12, { iris: 'yellow', look: [0.3, 0.8] }),
				...eye(272, 104, 12, { iris: 'yellow', look: [0.3, 0.8] }),
				form(
					blob([
						[248, 118],
						[258, 118],
						[253, 124]
					]),
					'pink',
					{ edge: 'none', shade: 0 }
				),
				stroke('M253 124Q252 132 244 131M253 124Q254 132 262 131', 'thick', 'white'),
				stroke('M220 120L190 114M220 125L192 128M286 120L316 114M286 125L314 128', 'thin', 'white'),
				form(
					blob(
						[
							[212, 78],
							[226, 44],
							[238, 20],
							[258, 6],
							[284, 4],
							[292, 14],
							[276, 20],
							[280, 44],
							[294, 78],
							[253, 86]
						],
						0.12
					),
					'violet',
					{ shade: 6, marks: [mark('M204 62Q253 76 302 62L306 78Q253 92 200 78Z', 'yellow')] }
				),
				form(
					limb(
						[
							[184, 82],
							[216, 80],
							[253, 84],
							[290, 80],
							[322, 82]
						],
						5
					),
					'violet',
					{ shade: 3 }
				)
			],
			'rise',
			0
		)
	],
	soup: [part([ingredient(212, 156, 0.68, -10)], 'float', 2)],
	front: [
		part(
			[
				form(
					limb(
						[
							[318, 168],
							[356, 66]
						],
						4.4
					),
					'wood',
					{ shade: 2 }
				),
				form(
					limb(
						[
							[300, 146],
							[326, 140],
							[340, 116]
						],
						9,
						8
					),
					'night',
					{ shade: 2 }
				),
				form(oval(341, 112, 10, 9), 'night', { shade: 2, lights: [oval(338, 108, 3, 2)] })
			],
			'swing',
			1
		),
		part(
			(
				[
					[176, 118, 11],
					[160, 84, 7],
					[186, 64, 5],
					[374, 126, 9],
					[388, 94, 6],
					[372, 62, 8]
				] as const
			).map(([x, y, r]) =>
				form(oval(x, y, r), 'lilac', {
					shade: 2,
					lights: [oval(x - r * 0.35, y - r * 0.35, r * 0.3)]
				})
			),
			'rise',
			1
		)
	]
};

/* ------------------------------------------------------------------ The ants move in */

const ANTS = [26, 60, 94] as const;

const ant = (x: number, y: number): Node[] => [
	stroke(
		`M${x - 6} ${y + 4}L${x - 12} ${y + 14}M${x} ${y + 4}L${x} ${y + 14}M${x + 6} ${y + 4}L${x + 11} ${y + 14}`,
		'thick'
	),
	form(oval(x - 11, y, 9, 7), 'brown', { shade: 2 }),
	form(oval(x, y + 1, 5, 4.6), 'brown', { shade: 0 }),
	form(oval(x + 10, y - 4, 8, 7.6), 'brown', { shade: 2 }),
	form(oval(x + 12, y - 5, 2.8, 3.2), 'white', {
		edge: 'thin',
		shade: 0,
		marks: [mark(oval(x + 13, y - 5, 1.5), 'ink')]
	}),
	stroke(
		`M${x + 11} ${y - 11}Q${x + 12} ${y - 20} ${x + 19} ${y - 20}M${x + 7} ${y - 11}Q${x + 5} ${y - 19} ${x + 9} ${y - 23}`,
		'thin'
	)
];

const ants: RecipeScene = {
	front: [
		part(
			[
				...[0, 1, 2, 3, 4, 5].map((step) =>
					stroke(
						`M${117 + step * 7} ${200 - step * 12}L${131 + step * 7} ${204 - step * 12}`,
						'wide',
						'wood'
					)
				),
				form(
					limb(
						[
							[112, 210],
							[156, 130]
						],
						2.8
					),
					'wood',
					{ shade: 0 }
				),
				form(
					limb(
						[
							[130, 212],
							[172, 136]
						],
						2.8
					),
					'wood',
					{ shade: 0 }
				)
			],
			'stand',
			0
		),
		part(
			[
				ground(50, 54),
				...ANTS.flatMap((x) => ant(x, 196)),
				part([ingredient(60, 150, 1.02, 86)], 'hop', 1)
			],
			'from-left',
			0
		),
		part(
			[part([...ant(0, 0)], undefined, undefined, 'translate(142 152) rotate(-58)')],
			'from-left',
			1
		),
		part(
			[
				...ant(216, 120),
				form(
					poly(
						[
							[222, 96],
							[254, 86],
							[250, 100],
							[256, 108],
							[224, 112]
						],
						2
					),
					'red',
					{ shade: 2 }
				),
				form(
					limb(
						[
							[221, 126],
							[221, 90]
						],
						1.8
					),
					'wood',
					{ edge: 'thin', shade: 0 }
				)
			],
			'drop',
			2,
			'translate(-20 4)'
		)
	]
};

/* ------------------------------------------------------------------ The crocodile's teeth */

const tooth = (x: number, y: number, up: boolean, lean = 0): Node =>
	form(
		poly(
			[
				[x - 6, y],
				[x + 6, y - lean],
				[x, y + (up ? -14 : 14)]
			],
			1.6
		),
		'white',
		{ shade: 2 }
	);

const crocodile: RecipeScene = {
	soup: [
		part(
			[
				form(
					blob([
						[172, 176],
						[158, 130],
						[166, 88],
						[190, 74],
						[214, 92],
						[218, 130],
						[240, 176]
					]),
					'green',
					{ shade: 7 }
				),
				form(
					blob(
						[
							[192, 140],
							[206, 92],
							[240, 74],
							[316, 38],
							[336, 42],
							[334, 60],
							[268, 104],
							[224, 136],
							[226, 142],
							[300, 144],
							[352, 132],
							[366, 142],
							[352, 166],
							[200, 172]
						],
						0.13
					),
					'green',
					{ shade: 7 }
				),
				form(
					blob(
						[
							[214, 134],
							[250, 104],
							[322, 62],
							[324, 68],
							[262, 116],
							[236, 136],
							[300, 144],
							[346, 138],
							[346, 146],
							[300, 156],
							[226, 152]
						],
						0.12
					),
					'coral',
					{ edge: 'thin', shade: 0 }
				),
				...(
					[
						[262, 112, -7],
						[280, 100, -7],
						[298, 88, -7],
						[316, 76, -7]
					] as const
				).map(([x, y, lean]) => tooth(x, y - 10, false, -lean)),
				...[272, 292, 312, 332].map((x) => tooth(x, 147, true)),
				form(oval(200, 72, 17, 18), 'green', { shade: 4 }),
				...eye(203, 72, 11, { iris: 'gold', look: [0.8, 0.5] }),
				mark(oval(322, 46, 3, 2.4), 'ink'),
				mark(oval(190, 116, 9, 6), 'moss'),
				mark(oval(180, 138, 5, 4), 'moss')
			],
			'rise',
			0
		),
		part([ingredient(248, 126, 0.5, 8)], 'hop', 2)
	],
	front: [
		part(
			[
				form(
					limb(
						[
							[258, 128],
							[336, 104]
						],
						3
					),
					'sky',
					{ shade: 0 }
				),
				stroke('M316 104L312 94M322 102L318 92M328 100L324 90M334 98L330 88', 'wide', 'white')
			],
			'shake',
			1
		),
		part(
			(
				[
					[306, 86, 8],
					[318, 92, 6],
					[346, 84, 5],
					[352, 66, 7],
					[338, 124, 6]
				] as const
			).map(([x, y, r]) => form(oval(x, y, r), 'white', { shade: 2 })),
			'pop',
			2
		)
	]
};

/** The scenes of the second set, by the name `content/common/scenes.json` gives them. */
export const RECIPE_ENCORE: Readonly<Record<string, RecipeScene>> = {
	'octopus-cook': octopus,
	'sock-fishing': fisher,
	'masked-thief': thief,
	'soup-geyser': geyser,
	'mouse-scooter': scooter,
	'soup-submarine': submarine,
	'pepper-elephant': elephant,
	'spaghetti-walk': tightrope,
	'fake-shark': shark,
	'capybara-bath': capybara,
	'robot-cook': robot,
	'mouse-jury': jury,
	'witch-cat': witch,
	'ant-crew': ants,
	'crocodile-teeth': crocodile
};
