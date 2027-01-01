<script lang="ts">
	import { tick } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import type { SoundPlayer } from '$lib/audio';
	import type { VoicePlayer } from '$lib/audio/voice-types';
	import type { RewardCatalogue, RewardDefinition } from '$lib/engine/rewards';
	import { m } from '$lib/paraglide/messages.js';
	import { getLocale } from '$lib/paraglide/runtime.js';
	import type { HideoutChange } from '$lib/state/belongings';
	import { HIDEOUT_AMBIENCES, PLACED_SIZES } from '$lib/state/profile';
	import type {
		HideoutAmbience,
		HideoutState,
		PlacedAt,
		PlacedObject,
		PlacedSize
	} from '$lib/state/types';
	import type { Frame } from '$lib/ui/companion/geometry';
	import { trophyKeys } from '$lib/ui/companion/items';
	import RewardPicture from '$lib/ui/companion/RewardPicture.svelte';
	import Button from '$lib/ui/components/Button.svelte';
	import ListenButton from '$lib/ui/components/ListenButton.svelte';
	import ScreenFrame from '$lib/ui/components/ScreenFrame.svelte';
	import { draggable, type DragCallbacks, type DragPoint } from '$lib/ui/hideout/drag';
	import HideoutIcon from '$lib/ui/hideout/HideoutIcon.svelte';
	import HideoutScene, {
		type SceneMark,
		type SceneObject
	} from '$lib/ui/hideout/HideoutScene.svelte';
	import {
		COMPANION_TARGET,
		companionBeside,
		isInside,
		landingAt,
		nudged,
		objectFrame,
		poseOf,
		roomiest,
		sameTarget,
		scenePoint,
		shareOf,
		zoneOf,
		type Direction,
		type HideoutTarget
	} from '$lib/ui/hideout/layout';
	import { COMPANION_SPOT } from '$lib/ui/hideout/places';
	import {
		arrangeHideout,
		familyOf,
		HIDEOUT_RULES,
		isWearable,
		OBJECT_FAMILIES,
		spotsFor,
		storedObjects,
		type ArrangedObject,
		type HideoutRoom,
		type ObjectFamily
	} from './hideout';

	/*
	 * « Ma cabane » (ADR-071): the child takes an object and sets it down where it likes, room by room.
	 * An object is dragged with a mouse, a finger or a pen, or taken by a click, a touch or Enter and
	 * set down by another on a place that lights up or anywhere in the room (WCAG 2.5.7). An object of
	 * the room, touched, answers, and its tools show: move, turn, resize, put away. « Mes objets »
	 * holds what is not in the cabin; the companion wears what is dropped on it. Every change is kept
	 * at once, and can be taken back.
	 */

	interface Props {
		catalogue: RewardCatalogue;
		/** Identifiers of what the child owns (`ownedRewards`). */
		owned: ReadonlySet<string>;
		/** The rooms open to this child, the first one always (`openRooms`). */
		rooms: readonly HideoutRoom[];
		/** What the profile keeps (`Profile.hideout`). */
		hideout: HideoutState;
		/** What the profile keeps the companion wearing, to take a change back. */
		chosenItemIds: readonly string[];
		/** Identifiers of the items the companion really wears, none of them in the cabin. */
		wornIds: readonly string[];
		saveFailed: boolean;
		/** Calm motion: nothing answers by moving, and the companion stays where it is. */
		still: boolean;
		/** Every change is kept at once. */
		onchange: (change: HideoutChange) => void;
		onback: () => void;
		/** Heard, softly, when an object lands (it follows the sound setting of the profile). */
		sounds?: SoundPlayer;
		/** Says the sentence of the cabin when the child asks for it, once it is recorded; never by itself. */
		voice: VoicePlayer;
	}

	let {
		catalogue,
		owned,
		rooms,
		hideout,
		chosenItemIds,
		wornIds,
		saveFailed,
		still,
		onchange,
		onback,
		sounds,
		voice
	}: Props = $props();

	const ROOM_LABELS: Readonly<Record<string, () => string>> = {
		tree: m.play_hideout_room_tree,
		kitchen: m.play_hideout_room_kitchen,
		stars: m.play_hideout_room_stars,
		garden: m.play_hideout_room_garden,
		garage: m.play_hideout_room_garage,
		post: m.play_hideout_room_post,
		travel: m.play_hideout_room_travel
	};
	const PLACE_LABELS: Readonly<Record<string, () => string>> = {
		ceiling: m.play_hideout_place_ceiling,
		wall: m.play_hideout_place_wall,
		pegs: m.play_hideout_place_pegs,
		window: m.play_hideout_place_window,
		shelf: m.play_hideout_place_shelf,
		'coat-stand': m.play_hideout_place_coat_stand,
		chest: m.play_hideout_place_chest,
		desk: m.play_hideout_place_desk,
		rug: m.play_hideout_place_rug,
		corner: m.play_hideout_place_corner,
		hook: m.play_hideout_place_hook,
		fridge: m.play_hideout_place_fridge,
		counter: m.play_hideout_place_counter,
		table: m.play_hideout_place_table,
		floor: m.play_hideout_place_floor,
		rocket: m.play_hideout_place_rocket,
		branch: m.play_hideout_place_branch,
		line: m.play_hideout_place_line,
		stump: m.play_hideout_place_stump,
		bench: m.play_hideout_place_bench,
		'bench-seat': m.play_hideout_place_bench_seat,
		tires: m.play_hideout_place_tires,
		board: m.play_hideout_place_board,
		mailbox: m.play_hideout_place_mailbox,
		case: m.play_hideout_place_case,
		cabinet: m.play_hideout_place_cabinet
	};
	const FAMILY_LABELS: Readonly<Record<ObjectFamily, () => string>> = {
		wear: m.play_hideout_family_wear,
		medals: m.play_hideout_family_medals,
		keys: m.play_hideout_family_keys,
		souvenirs: m.play_hideout_family_souvenirs
	};
	const AMBIENCE_LABELS: Readonly<Record<HideoutAmbience, () => string>> = {
		day: m.play_hideout_ambience_day,
		evening: m.play_hideout_ambience_evening,
		party: m.play_hideout_ambience_party
	};
	const DIRECTIONS: readonly {
		readonly id: Direction;
		readonly label: () => string;
		readonly done: (inputs: { item: string }) => string;
	}[] = [
		{ id: 'left', label: m.play_hideout_nudge_left, done: m.play_hideout_moved_left },
		{ id: 'up', label: m.play_hideout_nudge_up, done: m.play_hideout_moved_up },
		{ id: 'down', label: m.play_hideout_nudge_down, done: m.play_hideout_moved_down },
		{ id: 'right', label: m.play_hideout_nudge_right, done: m.play_hideout_moved_right }
	];
	const rules = HIDEOUT_RULES;
	/** Fewer objects than this are seen at a glance: nothing to sort. */
	const SORT_FROM = 9;
	/** After this many changes, a word says that the map is still there; then again as often. */
	const REMINDER_EVERY = 10;
	const UNDO_MAX = 30;

	interface Held {
		readonly reward: RewardDefinition;
		/** Where it is set down, when it is. */
		readonly from: PlacedObject | null;
	}

	/** Where an object can be let go. */
	type Aim =
		| HideoutTarget
		| { readonly kind: 'here'; readonly at: PlacedAt }
		| { readonly kind: 'room'; readonly roomId: string }
		| { readonly kind: 'store' };

	interface Before {
		readonly objects: readonly PlacedObject[];
		readonly wornItemIds: readonly string[];
		/** An object moved step by step: the steps are taken back together. */
		readonly nudging: string | null;
		readonly roomId: string;
	}

	let chosenRoomId = $state('');
	let held = $state<Held | null>(null);
	/** The object held is being dragged, under the hand at `hand`. */
	let dragging = $state(false);
	let hand = $state<DragPoint | null>(null);
	let aimed = $state<Aim | null>(null);
	/** The object of the room whose tools are shown. */
	let selectedId = $state<string | null>(null);
	let landed = $state<{ readonly id: string; readonly run: number } | null>(null);
	let reacting = $state<{ readonly id: string; readonly run: number } | null>(null);
	let companion = $state<{ readonly x: number; readonly flip: boolean }>({
		x: COMPANION_SPOT.x,
		flip: false
	});
	let family = $state<ObjectFamily | null>(null);
	let undoable = $state.raw<readonly Before[]>([]);
	let changeCount = 0;
	let status = $state('');
	/** The object of « Mes objets », and the one of the room, reached by Tab (roving focus). */
	let currentTile = $state<string | null>(null);
	let currentObject = $state<string | null>(null);
	let root = $state<HTMLElement>();
	let sceneBox = $state<HTMLElement>();
	let storage = $state<HTMLElement>();
	let sceneSticky = $state(false);
	let sceneStuck = $state(false);
	/** « Mes objets » is beside the cabin: it scrolls by itself, the page stays (audit V-18). */
	let storageBeside = $state(false);

	const room = $derived(rooms.find(({ id }) => id === chosenRoomId) ?? rooms[0]);
	const roomId = $derived(room?.id ?? '');
	const arranged = $derived(arrangeHideout(hideout, rules, catalogue, owned));
	const here = $derived(arranged.filter(({ placed }) => placed.roomId === roomId));
	const objects = $derived<readonly SceneObject[]>(
		here.flatMap(({ reward, placed }) => {
			const pose = poseOf(placed, reward.artId);
			return pose
				? [
						{
							id: reward.id,
							artId: reward.artId,
							keys: trophyKeys(reward),
							pose,
							free: !('spotId' in placed.at)
						}
					]
				: [];
		})
	);
	const stored = $derived(storedObjects(arranged, rules, catalogue, owned));
	const families = $derived(
		OBJECT_FAMILIES.filter((one) => stored.some((reward) => familyOf(reward) === one))
	);
	const sortable = $derived(stored.length >= SORT_FROM && families.length > 1);
	const shownFamily = $derived(
		sortable && family !== null && families.includes(family) ? family : null
	);
	const listed = $derived(
		shownFamily === null ? stored : stored.filter((reward) => familyOf(reward) === shownFamily)
	);
	const worn = $derived(new Set(wornIds));
	const ownsAnything = $derived(arranged.length > 0 || stored.length > 0);
	const hint = m.play_hideout_hint();
	/** The sentence that tells what to do is on screen: nothing held or just done replaces it. */
	const hinting = $derived(status === '' && ownsAnything);
	const targets = $derived(held === null ? [] : targetsOf(held));
	/** The object held can go back to « Mes objets »: it is in the cabin, or on the companion. */
	const canStore = $derived(held !== null && (held.from !== null || worn.has(held.reward.id)));
	const selected = $derived(
		held === null ? (here.find(({ reward }) => reward.id === selectedId) ?? null) : null
	);
	const marks = $derived<readonly SceneMark[]>(marksOf());
	const tabTile = $derived(
		listed.some((reward) => reward.id === currentTile) ? currentTile : (listed[0]?.id ?? null)
	);
	const tabObject = $derived(
		here.some(({ reward }) => reward.id === currentObject)
			? currentObject
			: (here[0]?.reward.id ?? null)
	);

	function roomLabel(id: string): string {
		return ROOM_LABELS[id]?.() ?? id;
	}

	/** « Étagère », or « Étagère 2 » when the room has several. */
	function placeLabel(spotId: string): string {
		const spot = room?.spots.find(({ id }) => id === spotId);
		if (!room || !spot) return spotId;
		const label = PLACE_LABELS[spot.label]?.() ?? spot.label;
		const alike = room.spots.filter((one) => one.label === spot.label);
		return alike.length > 1
			? m.play_hideout_place_number({ place: label, number: alike.indexOf(spot) + 1 })
			: label;
	}

	/** A title of the catalogue inside a sentence: « la toque de chef ». */
	function inSentence(title: string): string {
		return title.charAt(0).toLocaleLowerCase(getLocale()) + title.slice(1);
	}

	function objectName({ reward, placed }: ArrangedObject): string {
		return 'spotId' in placed.at
			? m.play_hideout_place_with({
					place: placeLabel(placed.at.spotId),
					item: inSentence(reward.title)
				})
			: reward.title;
	}

	function targetKey(target: HideoutTarget): string {
		return target.kind === 'spot' ? target.spotId : target.kind;
	}

	function targetName(target: HideoutTarget): string {
		return target.kind === 'spot'
			? m.play_hideout_place_free({ place: placeLabel(target.spotId) })
			: m.play_hideout_companion();
	}

	function canWearNow(reward: RewardDefinition): boolean {
		return isWearable(reward) && !worn.has(reward.id);
	}

	/** The marked places of the room that the object may take and that no other object holds. */
	function freeSpots(reward: RewardDefinition, inRoom: HideoutRoom | undefined): readonly string[] {
		if (!inRoom) return [];
		const taken = new Set(
			arranged.flatMap(({ placed }) =>
				placed.roomId === inRoom.id && placed.objectId !== reward.id && 'spotId' in placed.at
					? [placed.at.spotId]
					: []
			)
		);
		return spotsFor(rules, inRoom, reward)
			.map(({ id }) => id)
			.filter((id) => !taken.has(id));
	}

	function isAt(from: PlacedObject | null, inRoomId: string, at: PlacedAt): boolean {
		return (
			from?.roomId === inRoomId &&
			'spotId' in from.at &&
			'spotId' in at &&
			from.at.spotId === at.spotId
		);
	}

	/** The places lit for the object held, in the order of the room: never where it already is. */
	function targetsOf({ reward, from }: Held): readonly HideoutTarget[] {
		const list: HideoutTarget[] = freeSpots(reward, room)
			.filter((spotId) => !isAt(from, roomId, { spotId }))
			.map((spotId) => ({ kind: 'spot', spotId }));
		if (canWearNow(reward)) list.push(COMPANION_TARGET);
		return list;
	}

	function marksOf(): readonly SceneMark[] {
		const aim = aimed;
		const lit = targets.flatMap((target) => {
			const frame = zoneOf(roomId, target, companion.x);
			const isAimed =
				aim !== null &&
				(aim.kind === 'spot' || aim.kind === 'companion') &&
				sameTarget(target, aim);
			return frame ? [{ id: targetKey(target), frame, aimed: isAimed }] : [];
		});
		if (held === null || aim?.kind !== 'here') return lit;
		const frame = objectFrame(
			{ roomId, at: aim.at, flipped: false, size: held.from?.size ?? 'normal' },
			held.reward.artId
		);
		return frame ? [...lit, { id: 'here', frame, aimed: true }] : lit;
	}

	function inside(point: DragPoint, box: DOMRect): boolean {
		return (
			point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom
		);
	}

	/** Where the object held lands, let go at this point of the screen; `null`: it goes back. */
	function aimAt(point: DragPoint): Aim | null {
		if (held === null) return null;
		const { reward, from } = held;
		const other = [...(root?.querySelectorAll<HTMLElement>('[data-hideout-room]') ?? [])].find(
			(button) => inside(point, button.getBoundingClientRect())
		)?.dataset['hideoutRoom'];
		if (other !== undefined) return other === roomId ? null : { kind: 'room', roomId: other };
		if (canStore && storage && inside(point, storage.getBoundingClientRect())) {
			return { kind: 'store' };
		}
		if (!sceneBox) return null;
		const at = scenePoint(point.x, point.y, sceneBox.getBoundingClientRect());
		const zone = zoneOf(roomId, COMPANION_TARGET, companion.x);
		if (canWearNow(reward) && zone && isInside(at, zone)) return COMPANION_TARGET;
		const size = from?.size ?? 'normal';
		const landing = landingAt(roomId, reward.artId, size, at, freeSpots(reward, room));
		if (landing === null || isAt(from, roomId, landing)) return null;
		return 'spotId' in landing
			? { kind: 'spot', spotId: landing.spotId }
			: { kind: 'here', at: landing };
	}

	/** The element of an object, wherever it is now: in the room or in « Mes objets ». */
	function elementOf(rewardId: string): HTMLElement | null {
		const id = CSS.escape(rewardId);
		return (
			root?.querySelector<HTMLElement>(
				`[data-hideout-object="${id}"], [data-hideout-tile="${id}"]`
			) ?? null
		);
	}

	/** Keeps a change, and how things were before it. */
	function change(what: HideoutChange, nudging: string | null = null) {
		const last = undoable.at(-1);
		if (nudging === null || last?.nudging !== nudging) {
			undoable = [
				...undoable.slice(1 - UNDO_MAX),
				{ objects: hideout.objects, wornItemIds: chosenItemIds, nudging, roomId }
			];
		}
		onchange(what);
		if (nudging === null) changeCount++;
	}

	/** Says what was done and, now and then, that the map is there when the child wants it. */
	function say(done: string) {
		status =
			changeCount > 0 && changeCount % REMINDER_EVERY === 0
				? `${done} ${m.play_hideout_map_reminder()}`
				: done;
	}

	function letGo() {
		held = null;
		dragging = false;
		hand = null;
		aimed = null;
	}

	function take(reward: RewardDefinition, from: PlacedObject | null) {
		held = { reward, from };
		selectedId = null;
		aimed = null;
		const said = canWearNow(reward) ? m.play_hideout_taken_wearable : m.play_hideout_taken;
		status = said({ item: reward.title });
	}

	/** Taken without dragging: the places it may go become buttons, the first one focused. */
	async function takeToChoose(reward: RewardDefinition, from: PlacedObject | null) {
		take(reward, from);
		await tick();
		const first =
			root?.querySelector<HTMLElement>('[data-hideout-target]') ??
			root?.querySelector<HTMLElement>('[data-hideout-anywhere]');
		first?.focus();
	}

	/** The object held goes back where it was; nothing changes. */
	async function putBack() {
		const was = held;
		letGo();
		status = '';
		if (was === null) return;
		if (was.from !== null) chosenRoomId = was.from.roomId;
		await tick();
		elementOf(was.reward.id)?.focus();
	}

	async function setDown(reward: RewardDefinition, inRoomId: string, at: PlacedAt) {
		if (inRoomId !== roomId) enter(inRoomId);
		change({ kind: 'set-down', objectId: reward.id, roomId: inRoomId, at });
		const item = inSentence(reward.title);
		say(
			'spotId' in at
				? m.play_hideout_done_put({ place: placeLabel(at.spotId), item })
				: m.play_hideout_done_put_here({ item })
		);
		landed = { id: reward.id, run: (landed?.run ?? 0) + 1 };
		sounds?.play('correct');
		await follow(reward.id);
	}

	/** The focus goes with the object. */
	async function follow(rewardId: string) {
		currentTile = rewardId;
		currentObject = rewardId;
		await tick();
		elementOf(rewardId)?.focus();
	}

	async function land(aim: Aim) {
		const was = held;
		if (was === null) return;
		const { reward } = was;
		letGo();
		switch (aim.kind) {
			case 'store':
				return putAway(reward);
			case 'companion':
				return wear(reward);
			case 'room':
				return settleIn(reward, aim.roomId, was.from?.size ?? 'normal');
			case 'spot':
				return setDown(reward, roomId, { spotId: aim.spotId });
			case 'here':
				return setDown(reward, roomId, aim.at);
		}
	}

	/** Set down where the room has most space: no pointing needed. */
	async function settleIn(reward: RewardDefinition, inRoomId: string, size: PlacedSize) {
		const frames = arranged.flatMap(({ reward: one, placed }) => {
			if (placed.roomId !== inRoomId || one.id === reward.id) return [];
			const frame = objectFrame(placed, one.artId);
			return frame ? [frame] : [];
		});
		const dino = zoneOf(inRoomId, COMPANION_TARGET);
		const at = roomiest(
			inRoomId,
			reward.artId,
			size,
			freeSpots(
				reward,
				rooms.find(({ id }) => id === inRoomId)
			),
			dino ? [...frames, dino] : frames
		);
		if (at !== null) await setDown(reward, inRoomId, at);
	}

	/** The object held goes where this room has most space. */
	async function settle() {
		const was = held;
		if (was === null) return;
		letGo();
		await settleIn(was.reward, roomId, was.from?.size ?? 'normal');
	}

	async function putAway(reward: RewardDefinition) {
		const item = inSentence(reward.title);
		const takenOff = worn.has(reward.id);
		selectedId = null;
		change({ kind: 'put-away', objectId: reward.id });
		say(takenOff ? m.play_hideout_done_take_off({ item }) : m.play_hideout_done_store({ item }));
		if (shownFamily !== null && shownFamily !== familyOf(reward)) family = null;
		await follow(reward.id);
	}

	async function wear(reward: RewardDefinition) {
		selectedId = null;
		change({ kind: 'wear', objectId: reward.id });
		say(m.play_hideout_done_wear({ item: inSentence(reward.title) }));
		sounds?.play('correct');
		if (shownFamily !== null && shownFamily !== familyOf(reward)) family = null;
		await follow(reward.id);
	}

	/** A click, a touch or Enter on an object of « Mes objets » takes it, or puts it back. */
	function pressTile(reward: RewardDefinition) {
		if (held?.reward.id === reward.id) void putBack();
		else void takeToChoose(reward, null);
	}

	/** An object of the room touched answers, the companion comes to it, and its tools show. */
	function pressObject({ reward, placed }: ArrangedObject) {
		if (held !== null) {
			void putBack();
			return;
		}
		currentObject = reward.id;
		if (!still) {
			reacting = { id: reward.id, run: (reacting?.run ?? 0) + 1 };
			const frame = objectFrame(placed, reward.artId);
			if (frame) companion = companionBeside(frame);
		}
		selectedId = reward.id;
		status = m.play_hideout_selected();
	}

	async function closeTools() {
		const was = selectedId;
		selectedId = null;
		status = '';
		if (was === null) return;
		await tick();
		elementOf(was)?.focus();
	}

	function nudge({ reward, placed }: ArrangedObject, direction: (typeof DIRECTIONS)[number]) {
		const item = reward.title;
		const at = nudged(placed, reward.artId, direction.id);
		if (at === null) {
			status = m.play_hideout_moved_no_further({ item });
			return;
		}
		change({ kind: 'set-down', objectId: reward.id, roomId, at }, reward.id);
		status = direction.done({ item });
	}

	function flip({ reward, placed }: ArrangedObject) {
		change({
			kind: 'adjust',
			objectId: reward.id,
			flipped: !placed.flipped,
			size: placed.size
		});
		say(m.play_hideout_done_flip({ item: inSentence(reward.title) }));
	}

	function sizeBeside(size: PlacedSize, step: 1 | -1): PlacedSize | null {
		return PLACED_SIZES[PLACED_SIZES.indexOf(size) + step] ?? null;
	}

	function resize({ reward, placed }: ArrangedObject, step: 1 | -1) {
		const size = sizeBeside(placed.size, step);
		const item = inSentence(reward.title);
		if (size === null) {
			status = step > 0 ? m.play_hideout_largest({ item }) : m.play_hideout_smallest({ item });
			return;
		}
		change({ kind: 'adjust', objectId: reward.id, flipped: placed.flipped, size });
		say(step > 0 ? m.play_hideout_done_larger({ item }) : m.play_hideout_done_smaller({ item }));
	}

	/** Goes into a room; an object held comes along. */
	function enter(id: string) {
		chosenRoomId = id;
		selectedId = null;
		landed = null;
		reacting = null;
		companion = { x: COMPANION_SPOT.x, flip: false };
	}

	function chooseRoom(id: string) {
		if (id === roomId) return;
		enter(id);
		const now = m.play_hideout_room_now({ room: roomLabel(id) });
		status = held === null ? now : `${now} ${m.play_hideout_taken({ item: held.reward.title })}`;
	}

	function undo() {
		const before = undoable.at(-1);
		if (!before) return;
		undoable = undoable.slice(0, -1);
		letGo();
		if (before.roomId !== roomId && rooms.some(({ id }) => id === before.roomId)) {
			enter(before.roomId);
		}
		selectedId = null;
		onchange({ kind: 'restore', objects: before.objects, wornItemIds: before.wornItemIds });
		status = m.play_hideout_undone();
	}

	function clearRoom() {
		if (here.length === 0) return;
		letGo();
		selectedId = null;
		change({ kind: 'clear-room', roomId });
		status = m.play_hideout_cleared();
	}

	/** The mood already chosen, pressed again, gives the cabin back to the theme of the screen. */
	function chooseAmbience(ambience: HideoutAmbience) {
		onchange({ kind: 'ambience', ambience: hideout.ambience === ambience ? null : ambience });
	}

	function chooseFamily(one: ObjectFamily | null) {
		family = one;
		currentTile = null;
	}

	function dragOf(reward: RewardDefinition, from: PlacedObject | null): () => DragCallbacks {
		return () => ({
			start: (point) => {
				take(reward, from);
				dragging = true;
				hand = point;
			},
			move: (point) => {
				hand = point;
				aimed = aimAt(point);
			},
			drop: (point) => {
				const aim = aimAt(point);
				void (aim === null ? putBack() : land(aim));
			},
			cancel: () => void putBack()
		});
	}

	/** Arrows go from one button to the next of a list, Home and End to its ends. */
	function rove(event: KeyboardEvent, selector: string) {
		const list = [...(root?.querySelectorAll<HTMLElement>(selector) ?? [])];
		const index = list.findIndex((button) => button === event.currentTarget);
		if (index < 0) return;
		const last = list.length - 1;
		const next =
			event.key === 'ArrowDown' || event.key === 'ArrowRight'
				? Math.min(index + 1, last)
				: event.key === 'ArrowUp' || event.key === 'ArrowLeft'
					? Math.max(index - 1, 0)
					: event.key === 'Home'
						? 0
						: event.key === 'End'
							? last
							: null;
		if (next === null) return;
		event.preventDefault();
		list[next]?.focus();
	}

	/** Escape puts the object held back, or closes its tools, before it would leave the screen. */
	function escapeFirst(event: KeyboardEvent) {
		if (event.key !== 'Escape' || (held === null && selected === null)) return;
		event.preventDefault();
		void (held === null ? closeTools() : putBack());
	}

	/**
	 * A click in the room, beside the places lit, sets the object held down there; anywhere else, it
	 * goes back. With nothing held, a click on the room closes the tools.
	 */
	function clickElsewhere(event: MouseEvent) {
		if (dragging || event.defaultPrevented) return;
		const target = event.target;
		if (target instanceof Element && target.closest('[data-hideout-hold]')) return;
		if (held === null) {
			if (selected !== null) void closeTools();
			return;
		}
		const aim = event.detail === 0 ? null : aimAt({ x: event.clientX, y: event.clientY });
		void (aim === null ? putBack() : land(aim));
	}

	/**
	 * A zone of the cabin, as hundredths of its drawing, for the button laid over it: a position
	 * computed from the drawing (rule 7 of the tokens), never a design size.
	 */
	function over(frame: Frame | null): Attachment<HTMLElement> {
		return (node) => {
			if (frame === null) return;
			const share = shareOf(frame);
			node.style.setProperty('--dd-hideout-zone-x', `${share.x}%`);
			node.style.setProperty('--dd-hideout-zone-y', `${share.y}%`);
			node.style.setProperty('--dd-hideout-zone-width', `${share.width}%`);
			node.style.setProperty('--dd-hideout-zone-height', `${share.height}%`);
		};
	}

	/** The object dragged follows the hand. */
	function followHand(point: DragPoint): Attachment<HTMLElement> {
		return (node) => {
			node.style.setProperty('--dd-hideout-drag-x', `${point.x}px`);
			node.style.setProperty('--dd-hideout-drag-y', `${point.y}px`);
		};
	}

	/** Stacked under « Mes objets », the cabin stays at the top only if it leaves most of the screen. */
	const STICKY_SHARE_MAX = 0.5;

	/**
	 * The cabin is as large as the height of the screen allows, « Mes objets » in view beside or
	 * under it (ADR-085): the room measures where it starts on the page. While the child goes down
	 * « Mes objets », the cabin stays in view; stacked above it, only when it takes less than half
	 * the screen, and what the keyboard reaches then scrolls into view below it (WCAG 2.4.11).
	 */
	const fitRoom: Attachment<HTMLElement> = (node) => {
		const html = document.documentElement;
		const measure = () => {
			const drawing = node.querySelector('[data-hideout-scene]');
			const column = node.querySelector('[data-hideout-side]');
			if (!drawing || !column) return;
			const scene = drawing.getBoundingClientRect();
			const stacked = column.getBoundingClientRect().top >= scene.bottom - 1;
			const rail = node.querySelector('[data-hideout-rooms]')?.getBoundingClientRect();
			const above = stacked && rail ? rail.height : 0;
			const top = node.getBoundingClientRect().top + window.scrollY + above;
			node.style.setProperty('--dd-hideout-scene-top', `${top}px`);
			sceneSticky = stacked
				? scene.height < window.innerHeight * STICKY_SHARE_MAX
				: scene.height <= window.innerHeight;
			sceneStuck = stacked && sceneSticky;
			storageBeside = !stacked;
			if (sceneStuck) html.style.setProperty('--dd-hideout-stuck-height', `${scene.height}px`);
			else html.style.removeProperty('--dd-hideout-stuck-height');
		};
		measure();
		const watcher = new ResizeObserver(measure);
		watcher.observe(node);
		window.addEventListener('resize', measure);
		return () => {
			watcher.disconnect();
			window.removeEventListener('resize', measure);
			html.style.removeProperty('--dd-hideout-stuck-height');
		};
	};
</script>

<svelte:window onkeydowncapture={escapeFirst} onclick={clickElsewhere} />

{#snippet dino()}
	<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
		<path d="M7 9L8.5 4.5L11 8M11 8L13 3.5L15 8M15 8L17.5 5L18 10" />
		<circle cx="12" cy="14.5" r="6.5" />
	</svg>
{/snippet}

{#snippet tools(one: ArrangedObject)}
	{@const { reward, placed } = one}
	<section
		class="tools"
		aria-labelledby="hideout-tools"
		data-hideout-tools
		data-hideout-hold
		bind:this={storage}
	>
		<h2 id="hideout-tools">{reward.title}</h2>
		<div class="actions">
			<Button variant="secondary" size="sm" onclick={() => void takeToChoose(reward, placed)}>
				<HideoutIcon name="move" />{m.play_hideout_tool_move()}
			</Button>
			<Button
				variant="secondary"
				size="sm"
				data-hideout-put-away
				onclick={() => void putAway(reward)}
			>
				<HideoutIcon name="store" />{m.play_hideout_tool_store()}
			</Button>
			<!-- Turned round, letters would read backwards: an object with keys is not offered it. -->
			{#if trophyKeys(reward).length === 0}
				<Button variant="secondary" size="sm" data-hideout-flip onclick={() => flip(one)}>
					<HideoutIcon name="flip" />{m.play_hideout_tool_flip()}
				</Button>
			{/if}
			{#if canWearNow(reward)}
				<Button variant="secondary" size="sm" data-hideout-wear onclick={() => void wear(reward)}>
					{@render dino()}{m.play_hideout_tool_wear()}
				</Button>
			{/if}
			<Button
				variant="secondary"
				size="sm"
				data-hideout-larger
				aria-disabled={sizeBeside(placed.size, 1) === null}
				onclick={() => resize(one, 1)}
			>
				<HideoutIcon name="larger" />{m.play_hideout_tool_larger()}
			</Button>
			<Button
				variant="secondary"
				size="sm"
				data-hideout-smaller
				aria-disabled={sizeBeside(placed.size, -1) === null}
				onclick={() => resize(one, -1)}
			>
				<HideoutIcon name="smaller" />{m.play_hideout_tool_smaller()}
			</Button>
		</div>
		<div class="steps" role="group" aria-label={m.play_hideout_nudge()}>
			{#each DIRECTIONS as direction (direction.id)}
				<Button
					variant="secondary"
					size="sm"
					aria-label={direction.label()}
					title={direction.label()}
					data-hideout-nudge={direction.id}
					onclick={() => nudge(one, direction)}
				>
					<HideoutIcon name={direction.id} />
				</Button>
			{/each}
		</div>
		<div class="done">
			<Button size="sm" data-hideout-close onclick={() => void closeTools()}>
				{m.play_hideout_tool_done()}
			</Button>
		</div>
	</section>
{/snippet}

<ScreenFrame
	title={m.play_hideout_title()}
	spacious
	compact
	back={{ label: m.play_hideout_back(), onclick: onback }}
>
	<div class="room" bind:this={root} {@attach fitRoom}>
		{#if rooms.length > 1}
			<div
				class="rooms"
				role="group"
				aria-label={m.play_hideout_rooms()}
				data-hideout-rooms
				data-hideout-hold
			>
				{#each rooms as one (one.id)}
					<button
						type="button"
						class="door"
						data-hideout-room={one.id}
						data-aimed={(aimed?.kind === 'room' && aimed.roomId === one.id) || undefined}
						aria-current={one.id === roomId ? 'true' : undefined}
						onclick={() => chooseRoom(one.id)}
					>
						<HideoutIcon name={one.id} />
						<span>{roomLabel(one.id)}</span>
					</button>
				{/each}
			</div>
		{/if}
		<div class="stage">
			<div
				class="scene"
				data-hideout-scene
				data-sticky={sceneSticky || undefined}
				data-stuck={sceneStuck || undefined}
				data-holding={held !== null || undefined}
				bind:this={sceneBox}
			>
				<HideoutScene
					{roomId}
					{objects}
					{marks}
					held={held?.reward.id ?? null}
					{dragging}
					{landed}
					{reacting}
					ambience={hideout.ambience}
					{companion}
					still={held !== null}
				/>
				<div class="layer">
					{#each here as one (one.reward.id)}
						{@const { reward, placed } = one}
						{@const isHeld = held?.reward.id === reward.id}
						{#if held === null || isHeld}
							<button
								type="button"
								class="object"
								data-hideout-object={reward.id}
								data-hideout-hold
								data-place={'spotId' in placed.at ? placed.at.spotId : 'free'}
								data-held={isHeld || undefined}
								tabindex={reward.id === tabObject ? 0 : -1}
								aria-pressed={isHeld || selectedId === reward.id}
								aria-label={objectName(one)}
								{@attach over(objectFrame(placed, reward.artId))}
								{@attach draggable(dragOf(reward, placed))}
								onclick={() => pressObject(one)}
								onfocus={() => (currentObject = reward.id)}
								onkeydown={(event) => rove(event, '[data-hideout-object]')}
							></button>
						{/if}
					{/each}
					{#each targets as target (`${roomId}-${targetKey(target)}`)}
						<button
							type="button"
							class="target"
							data-hideout-target={targetKey(target)}
							data-hideout-hold
							aria-label={targetName(target)}
							{@attach over(zoneOf(roomId, target, companion.x))}
							onclick={() => void land(target)}
							onfocus={() => (aimed = target)}
							onblur={() => (aimed = null)}
							onpointerenter={() => {
								if (!dragging) aimed = target;
							}}
							onpointerleave={() => {
								if (!dragging) aimed = null;
							}}
							onkeydown={(event) => rove(event, '[data-hideout-target]')}
						></button>
					{/each}
				</div>
			</div>

			{#if ownsAnything}
				<div class="bar" data-hideout-hold data-hideout-bar>
					<div class="moods" role="group" aria-label={m.play_hideout_ambience()}>
						{#each HIDEOUT_AMBIENCES as ambience (ambience)}
							<Button
								variant={hideout.ambience === ambience ? 'primary' : 'secondary'}
								size="sm"
								data-hideout-ambience={ambience}
								aria-pressed={hideout.ambience === ambience}
								onclick={() => chooseAmbience(ambience)}
							>
								<HideoutIcon name={ambience} />{AMBIENCE_LABELS[ambience]()}
							</Button>
						{/each}
					</div>
					<div class="moods">
						<Button
							variant="secondary"
							size="sm"
							data-hideout-undo
							aria-disabled={undoable.length === 0}
							onclick={undo}
						>
							<HideoutIcon name="undo" />{m.play_hideout_undo()}
						</Button>
						<Button
							variant="secondary"
							size="sm"
							data-hideout-clear
							aria-disabled={here.length === 0}
							onclick={clearRoom}
						>
							<HideoutIcon name="store" />{m.play_hideout_clear()}
						</Button>
					</div>
				</div>
			{/if}
		</div>

		<div class="side" data-hideout-side data-beside={storageBeside || undefined}>
			<!-- « Écouter » beside the sentence that tells what to do, once it is recorded (answer C4). -->
			<div class="said" data-hideout-said>
				{#if hinting}
					<ListenButton text={hint} player={voice} />
				{/if}
				<p class="status" role="status" data-hideout-status>
					{status || (ownsAnything ? hint : m.play_hideout_welcome())}
				</p>
			</div>
			{#if selected}
				{@render tools(selected)}
			{:else if ownsAnything}
				<section
					class="storage"
					aria-labelledby="hideout-storage"
					data-hideout-storage
					data-lit={(canStore && dragging) || undefined}
					data-aimed={aimed?.kind === 'store' || undefined}
					bind:this={storage}
				>
					<div class="storage-head">
						<h2 id="hideout-storage">
							{shownFamily === null ? m.play_hideout_storage() : FAMILY_LABELS[shownFamily]()}
						</h2>
						{#if held}
							<div class="moods" data-hideout-hold>
								<Button
									variant="secondary"
									size="sm"
									data-hideout-anywhere
									onclick={() => void settle()}
								>
									{m.play_hideout_anywhere()}
								</Button>
								{#if canStore}
									<Button
										variant="secondary"
										size="sm"
										data-hideout-put-away
										onclick={() => void land({ kind: 'store' })}
									>
										{m.play_hideout_tool_store()}
									</Button>
								{/if}
							</div>
						{:else if sortable}
							<div class="families" role="group" aria-label={m.play_hideout_families()}>
								{#each [null, ...families] as one (one)}
									{@const label = one === null ? m.play_hideout_family_all() : FAMILY_LABELS[one]()}
									<button
										type="button"
										class="family"
										data-hideout-family={one ?? 'all'}
										aria-pressed={shownFamily === one}
										aria-label={label}
										title={label}
										onclick={() => chooseFamily(one)}
									>
										<HideoutIcon name={one ?? 'all'} />
									</button>
								{/each}
							</div>
						{/if}
					</div>
					{#if stored.length === 0}
						<p class="hint">{m.play_hideout_storage_empty()}</p>
					{:else}
						<ul class="tiles">
							{#each listed as reward (reward.id)}
								{@const wornNow = worn.has(reward.id)}
								{@const isHeld = held?.reward.id === reward.id}
								<li>
									<button
										type="button"
										class="tile"
										data-hideout-tile={reward.id}
										data-hideout-hold
										data-held={isHeld || undefined}
										data-dragging={(isHeld && dragging) || undefined}
										data-worn={wornNow || undefined}
										tabindex={reward.id === tabTile ? 0 : -1}
										aria-pressed={isHeld}
										aria-label={wornNow
											? m.play_hideout_object_worn({ item: reward.title })
											: reward.title}
										{@attach draggable(dragOf(reward, null))}
										onclick={() => pressTile(reward)}
										onfocus={() => (currentTile = reward.id)}
										onkeydown={(event) => rove(event, '[data-hideout-tile]')}
									>
										<span class="thumb" aria-hidden="true">
											<RewardPicture
												artId={reward.artId}
												kind={reward.kind}
												owned
												label={reward.title}
												keys={trophyKeys(reward)}
											/>
										</span>
										{#if wornNow}
											<span class="badge" aria-hidden="true">{@render dino()}</span>
										{/if}
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				</section>
			{/if}
			{#if saveFailed}
				<p class="warning" role="alert">{m.play_hideout_save_error()}</p>
			{/if}
		</div>
	</div>

	{#if dragging && held && hand}
		<div class="ghost" aria-hidden="true" data-hideout-ghost {@attach followHand(hand)}>
			<RewardPicture
				artId={held.reward.artId}
				kind={held.reward.kind}
				owned
				label={held.reward.title}
				keys={trophyKeys(held.reward)}
			/>
		</div>
	{/if}
</ScreenFrame>

<style>
	/*
	 * What the keyboard reaches scrolls into view below the cabin when it stays at the top above
	 * « Mes objets », never under it (2.4.11): its measured height (`fitRoom`).
	 */
	:global(html:has([data-hideout-scene][data-stuck])) {
		scroll-padding-block-start: calc(var(--dd-hideout-stuck-height) + var(--dd-space-md));
	}

	/*
	 * The doors, the cabin over its bar, « Mes objets »: side by side where there is room for it. The
	 * cabin is as tall as the screen below the title and above its bar (1.75 times as wide as tall).
	 */
	.room {
		display: grid;
		grid-template-columns:
			auto minmax(
				0,
				max(
					calc(
						var(--dd-size-viewport-full) * 1.75 - var(--dd-hideout-scene-top) * 1.75 -
							var(--dd-size-touch-target-min) * 1.75 - var(--dd-space-xl) * 1.75
					),
					var(--dd-size-hideout-scene-min)
				)
			)
			minmax(var(--dd-size-hideout-storage), 1fr);
		grid-template-areas: 'rooms stage side';
		align-items: start;
		gap: var(--dd-space-sm) var(--dd-space-md);
		inline-size: 100%;
	}

	.rooms {
		grid-area: rooms;
		display: grid;
		gap: var(--dd-space-xs);
	}

	/* A door: what the room is, drawn and written. */
	.door {
		display: grid;
		justify-items: center;
		align-content: center;
		inline-size: var(--dd-size-hideout-door);
		min-block-size: var(--dd-size-touch-target-min);
		padding: var(--dd-space-xs);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		color: var(--dd-color-text-primary);
		font-family: inherit;
		font-size: var(--dd-font-size-sm);
		font-weight: var(--dd-font-weight-bold);
		line-height: var(--dd-line-height-tight);
		cursor: pointer;
	}

	.door:hover {
		background-color: var(--dd-color-surface-sunken);
	}

	.door[aria-current] {
		border-color: var(--dd-color-accent-base);
		background-color: var(--dd-color-accent-base);
		color: var(--dd-color-text-on-accent);
	}

	.door[data-aimed] {
		border-color: var(--dd-color-hideout-mark);
		border-width: var(--dd-border-width-target);
	}

	.door:focus-visible,
	.family:focus-visible {
		outline-style: solid;
		outline-width: var(--dd-border-width-focus);
		outline-color: var(--dd-color-focus-ring);
		outline-offset: var(--dd-border-width-thick);
	}

	/* The cabin and its bar: one column, or two rows of the page on a narrow screen. */
	.stage {
		grid-area: stage;
		display: grid;
		gap: var(--dd-space-sm);
	}

	.scene {
		position: relative;
		z-index: var(--dd-z-index-sticky);
		overflow: hidden;
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-subtle);
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-surface-base);
		box-shadow: var(--dd-shadow-md);
	}

	.bar {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: var(--dd-space-sm);
	}

	.moods,
	.families,
	.actions,
	.steps {
		display: flex;
		flex-wrap: wrap;
		gap: var(--dd-space-sm);
	}

	.scene[data-sticky] {
		position: sticky;
		inset-block-start: 0;
	}

	/* The buttons laid over the drawing, each over its object, its place or the companion. */
	.layer {
		position: absolute;
		inset: 0;
	}

	.object,
	.target {
		position: absolute;
		inset-block-start: var(--dd-hideout-zone-y);
		inset-inline-start: var(--dd-hideout-zone-x);
		inline-size: var(--dd-hideout-zone-width);
		min-inline-size: var(--dd-size-touch-target-min);
		block-size: var(--dd-hideout-zone-height);
		min-block-size: var(--dd-size-touch-target-min);
		padding: 0;
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: transparent;
		border-radius: var(--dd-radius-md);
		background-color: transparent;
		cursor: pointer;
		translate: -50% -50%;
	}

	/* A finger on an object drags it; elsewhere on the cabin, it scrolls the page. */
	.object,
	.tile {
		cursor: grab;
		touch-action: none;
		user-select: none;
	}

	.object:hover {
		border-style: dashed;
		border-color: var(--dd-color-hideout-mark);
	}

	.target {
		z-index: var(--dd-z-index-raised);
	}

	.object[aria-pressed='true'] {
		border-style: solid;
		border-color: var(--dd-color-hideout-mark);
	}

	.object[data-held] {
		border-style: solid;
		border-color: var(--dd-color-hideout-mark);
		border-width: var(--dd-border-width-target);
	}

	/* Inside the button: the cabin clips what goes beyond its rounded edge. */
	.object:focus-visible,
	.target:focus-visible {
		outline-style: solid;
		outline-width: var(--dd-border-width-focus);
		outline-color: var(--dd-color-focus-ring);
		outline-offset: calc(var(--dd-border-width-focus) * -1);
	}

	.tile:focus-visible {
		outline-style: solid;
		outline-width: var(--dd-border-width-focus);
		outline-color: var(--dd-color-focus-ring);
		outline-offset: var(--dd-border-width-thick);
	}

	.side {
		grid-area: side;
		display: grid;
		gap: var(--dd-space-sm);
		text-align: start;
	}

	/*
	 * Beside the cabin, « Mes objets » goes down to the foot of the screen and scrolls by itself: the
	 * cabin, where the objects go, never leaves the screen.
	 */
	.side[data-beside] {
		grid-template-rows: auto minmax(0, 1fr) auto;
		min-block-size: var(--dd-size-hideout-storage-min);
		max-block-size: calc(
			var(--dd-size-viewport-full) - var(--dd-hideout-scene-top) - var(--dd-space-xl)
		);
	}

	.side[data-beside] .storage {
		grid-template-rows: auto minmax(0, 1fr);
		min-block-size: 0;
	}

	/*
	 * Room for what an object draws around itself: its mark, its frame, its shadow once lifted. The
	 * frame says that the list is a box of its own, with more in it, where the scroll bar hides.
	 */
	.side[data-beside] .tiles {
		border-color: var(--dd-color-border-subtle);
		border-style: solid;
		border-width: var(--dd-border-width-thin);
		border-radius: var(--dd-radius-md);
		align-content: start;
		overflow-y: auto;
		padding: var(--dd-space-sm);
	}

	/* A narrow screen, or one taller than wide: the doors, the cabin, its bar, then the objects. */
	@media (orientation: portrait), (max-width: 59.99rem) {
		.room {
			grid-template-columns: minmax(0, 1fr);
			grid-template-areas:
				'rooms'
				'scene'
				'bar'
				'side';
		}

		.stage {
			display: contents;
		}

		.scene {
			grid-area: scene;
		}

		.bar {
			grid-area: bar;
		}

		.rooms {
			display: flex;
			flex-wrap: wrap;
		}

		.door {
			flex: 1 1 var(--dd-size-hideout-door-min);
			inline-size: auto;
		}
	}

	/* A phone held sideways: the cabin whole on the screen, rather than as wide as it. */
	@media (orientation: landscape) and (max-width: 59.99rem) {
		.room {
			grid-template-columns:
				minmax(
					0,
					max(
						calc(
							var(--dd-size-viewport-full) * 1.75 - var(--dd-hideout-scene-top) * 1.75 -
								var(--dd-size-touch-target-min) * 1.75 - var(--dd-space-xl) * 1.75
						),
						var(--dd-size-hideout-scene-min)
					)
				)
				1fr;
			grid-template-areas:
				'rooms rooms'
				'scene .'
				'bar bar'
				'side side';
		}
	}

	.said {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--dd-space-sm) var(--dd-space-md);
	}

	.status {
		flex: 1 1 auto;
		min-block-size: calc(var(--dd-font-size-base) * 1.6);
		font-weight: var(--dd-font-weight-bold);
	}

	.storage {
		display: grid;
		gap: var(--dd-space-sm);
		padding: var(--dd-space-sm);
		border-width: var(--dd-border-width-thick);
		border-style: dashed;
		border-color: transparent;
		border-radius: var(--dd-radius-lg);
	}

	/* An object of the cabin dragged can go back here: the frame shows it, fuller under the hand. */
	.storage[data-lit] {
		border-color: var(--dd-color-hideout-mark);
	}

	.storage[data-aimed] {
		border-style: solid;
		border-width: var(--dd-border-width-target);
		background-color: var(--dd-color-surface-sunken);
	}

	.storage-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--dd-space-sm);
		min-block-size: var(--dd-size-touch-target-min);
	}

	.family {
		display: grid;
		place-items: center;
		inline-size: var(--dd-size-touch-target-min);
		block-size: var(--dd-size-touch-target-min);
		padding: 0;
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		color: var(--dd-color-text-primary);
		cursor: pointer;
	}

	.family:hover {
		background-color: var(--dd-color-surface-sunken);
	}

	.family[aria-pressed='true'] {
		border-color: var(--dd-color-accent-base);
		background-color: var(--dd-color-accent-base);
		color: var(--dd-color-text-on-accent);
	}

	/* What can be done with the object touched, in the place of « Mes objets ». */
	.tools {
		display: grid;
		align-content: start;
		gap: var(--dd-space-md);
		padding: var(--dd-space-sm);
	}

	.side[data-beside] .tools {
		overflow-y: auto;
	}

	.actions {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	/* A button of two or three words on a narrow panel. */
	.actions :global(button),
	.bar :global(button) {
		padding-inline: var(--dd-space-sm);
	}

	/* The object's own mark of the companion, as large as the other icons of the tools. */
	.actions svg {
		flex: none;
		inline-size: var(--dd-size-icon);
		block-size: var(--dd-size-icon);
		fill: transparent;
		stroke: currentColor;
		stroke-width: var(--dd-border-width-thick);
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}

	h2 {
		font-size: var(--dd-font-size-xl);
		font-weight: var(--dd-font-weight-bold);
	}

	.hint {
		color: var(--dd-color-text-secondary);
	}

	/* Room between the objects: a finger there scrolls the page. */
	.tiles {
		display: flex;
		flex-wrap: wrap;
		gap: var(--dd-space-md);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.tile {
		position: relative;
		display: grid;
		place-items: center;
		inline-size: var(--dd-size-hideout-tile);
		block-size: var(--dd-size-hideout-tile);
		padding: 0;
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		transition-property: translate, scale, box-shadow, opacity;
		transition-duration: var(--dd-duration-hideout-lift);
		transition-timing-function: var(--dd-easing-standard);
	}

	.tile:hover {
		background-color: var(--dd-color-surface-sunken);
	}

	/* Taken, the object rises; dragged away, it leaves its trace until it lands. */
	.tile[data-held] {
		border-color: var(--dd-color-hideout-mark);
		border-width: var(--dd-border-width-target);
		box-shadow: var(--dd-shadow-lg);
		translate: 0 calc(var(--dd-space-xs) * -1);
		scale: var(--dd-scale-lift);
	}

	.tile[data-dragging] {
		box-shadow: none;
		opacity: var(--dd-opacity-hideout-left);
		translate: 0 0;
		scale: 1;
	}

	.thumb {
		display: block;
		inline-size: var(--dd-size-hideout-thumb);
		pointer-events: none;
	}

	/* What the companion wears carries its mark: a shape, not only a colour. */
	.badge {
		position: absolute;
		inset-block-start: calc(var(--dd-space-xs) * -1);
		inset-inline-end: calc(var(--dd-space-xs) * -1);
		display: grid;
		place-items: center;
		inline-size: var(--dd-size-hideout-badge);
		block-size: var(--dd-size-hideout-badge);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-surface-raised);
		padding: var(--dd-space-xs);
		border-radius: var(--dd-radius-pill);
		background-color: var(--dd-color-accent-base);
	}

	.badge svg {
		inline-size: 100%;
		block-size: 100%;
		fill: transparent;
		stroke: var(--dd-color-text-on-accent);
		stroke-width: var(--dd-border-width-drawing-bold);
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}

	/* The object under the hand, lifted above everything, never in the way of what is below. */
	@keyframes dd-hideout-lift {
		0% {
			scale: 1;
		}

		100% {
			scale: var(--dd-scale-lift);
		}
	}

	.ghost {
		position: fixed;
		inset-block-start: var(--dd-hideout-drag-y);
		inset-inline-start: var(--dd-hideout-drag-x);
		z-index: var(--dd-z-index-overlay);
		inline-size: var(--dd-size-hideout-ghost);
		padding: var(--dd-space-xs);
		border-width: var(--dd-border-width-target);
		border-style: solid;
		border-color: var(--dd-color-hideout-mark);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		box-shadow: var(--dd-shadow-lg);
		pointer-events: none;
		translate: -50% -75%;
		scale: var(--dd-scale-lift);
		animation-name: dd-hideout-lift;
		animation-duration: var(--dd-duration-hideout-lift);
		animation-timing-function: var(--dd-easing-standard);
	}

	.warning {
		color: var(--dd-color-error-text);
		font-weight: var(--dd-font-weight-bold);
	}
</style>
