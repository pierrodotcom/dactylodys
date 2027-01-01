import { isDetour, isTour } from '$lib/engine/progression/definition';
import { isLessonUnlocked } from '$lib/engine/progression/progress';
import type {
	LessonDefinition,
	ProgressionDefinition,
	ProgressState,
	StarCount,
	WorldDefinition
} from '$lib/engine/progression/types';

/** `done`: passed at least once. `current`: open, to play. `locked`: the lesson before is not passed. */
export type LessonStatus = 'done' | 'current' | 'locked';

/** Absorbs the rounding error of an accuracy computed as a ratio, as the engine does. */
const ACCURACY_EPSILON = 1e-9;

function progressOf(progress: ProgressState, lessonId: string) {
	return Object.hasOwn(progress.lessons, lessonId) ? progress.lessons[lessonId] : undefined;
}

/**
 * `openedWorldIds`: the worlds the adult opened ahead (`Profile.openedWorldIds`);
 * `keptOpenLessonIds`: the lessons kept open since the order changed (`Profile.keptOpenLessonIds`).
 */
export function lessonStatus(
	progression: ProgressionDefinition,
	progress: ProgressState,
	lessonId: string,
	openedWorldIds: readonly string[],
	keptOpenLessonIds: readonly string[] = []
): LessonStatus {
	if (!isLessonUnlocked(progression, progress, lessonId, openedWorldIds, keptOpenLessonIds)) {
		return 'locked';
	}
	const best = progressOf(progress, lessonId)?.bestAccuracy;
	const passed = best !== undefined && best + ACCURACY_EPSILON >= progression.rules.unlockAccuracy;
	return passed ? 'done' : 'current';
}

export function lessonStars(progress: ProgressState, lessonId: string): StarCount {
	return progressOf(progress, lessonId)?.stars ?? 0;
}

function lessonsOf(progression: ProgressionDefinition): readonly LessonDefinition[] {
	return progression.worlds.flatMap((world) => world.lessons);
}

/**
 * The lesson "next lesson" leads to: after a lesson on the way, the next one on the way (a detour
 * is never where the way goes on); after a detour, the lesson that follows it, unless it is a
 * grand tour, which is never proposed: the way goes on. A detour never holds the child either:
 * when the detour after it is still closed (`isOpen` says so), the way goes on. `null` after the
 * last one.
 */
export function nextLessonId(
	progression: ProgressionDefinition,
	lessonId: string,
	isOpen: (lessonId: string) => boolean = () => true
): string | null {
	const lessons = lessonsOf(progression);
	const index = lessons.findIndex((lesson) => lesson.id === lessonId);
	if (index < 0) return null;
	const after = lessons.slice(index + 1);
	const onTheWay = after.find((lesson) => !isDetour(lesson));
	const following = after[0];
	const next =
		isDetour(lessons[index] as LessonDefinition) &&
		following !== undefined &&
		!isTour(following) &&
		(!isDetour(following) || isOpen(following.id))
			? following
			: onTheWay;
	return next?.id ?? null;
}

export function worldOfLesson(
	progression: ProgressionDefinition,
	lessonId: string
): WorldDefinition | undefined {
	return progression.worlds.find((world) => world.lessons.some((lesson) => lesson.id === lessonId));
}

/**
 * The lesson the map proposes: the first lesson on the way that is open and not passed yet, so
 * that a child who passed lessons further on (in another order, ADR-075) is led to those that came
 * before them since, with nothing closed. A world the adult opened ahead is where the child goes
 * on: no lesson before it is proposed while it has one to play. A lesson set aside
 * (`Profile.setAsideLessonIds`) stays open and is proposed again once no other one is to play.
 * Never a detour; once the way is finished, its last lesson.
 */
export function focusLessonId(
	progression: ProgressionDefinition,
	progress: ProgressState,
	openedWorldIds: readonly string[],
	keptOpenLessonIds: readonly string[] = [],
	setAsideLessonIds: readonly string[] = []
): string | null {
	const lessons = lessonsOf(progression);
	const statusOf = (lesson: LessonDefinition) =>
		lessonStatus(progression, progress, lesson.id, openedWorldIds, keptOpenLessonIds);
	const way = lessons.filter((lesson) => !isDetour(lesson));
	const open = way.filter((lesson) => statusOf(lesson) === 'current');
	const ahead = open.filter((lesson) => !setAsideLessonIds.includes(lesson.id));
	const toPlay = ahead.length > 0 ? ahead : open;
	if (toPlay.length === 0) {
		return way.findLast((lesson) => statusOf(lesson) !== 'locked')?.id ?? null;
	}
	const from = openedAhead(progression, openedWorldIds);
	const proposed = toPlay.find((lesson) => lessons.indexOf(lesson) >= from) ?? toPlay[0];
	return proposed?.id ?? null;
}

/** Rank, from 0, of the first lesson of the furthest world the adult opened ahead; 0 without any. */
function openedAhead(
	progression: ProgressionDefinition,
	openedWorldIds: readonly string[]
): number {
	const lessons = lessonsOf(progression);
	return Math.max(
		0,
		...progression.worlds
			.filter((world) => openedWorldIds.includes(world.id))
			.map((world) => lessons.findIndex((lesson) => lesson.id === world.lessons[0]?.id))
	);
}

/**
 * Where "next lesson" leads this child after a play: `nextLessonId`, except that a child is not
 * sent on to a lesson never passed while a lesson on the way that now comes before it waits to be
 * played. So a child who passed lessons in another order (ADR-075) goes through those that came
 * before them since, one "next lesson" after the other, without being made to. A lesson that is
 * not passed changes nothing, and neither does a lesson before a world the adult opened ahead, nor
 * one set aside: the child goes back to it when they like.
 */
export function followingLessonId(
	progression: ProgressionDefinition,
	progress: ProgressState,
	lessonId: string,
	openedWorldIds: readonly string[],
	keptOpenLessonIds: readonly string[] = [],
	setAsideLessonIds: readonly string[] = []
): string | null {
	const statusOf = (id: string) =>
		lessonStatus(progression, progress, id, openedWorldIds, keptOpenLessonIds);
	const next = nextLessonId(progression, lessonId, (id) => statusOf(id) !== 'locked');
	if (next === null || statusOf(lessonId) !== 'done' || statusOf(next) === 'done') return next;
	const lessons = lessonsOf(progression);
	const until = lessons.findIndex((lesson) => lesson.id === next);
	const waiting = lessons
		.slice(openedAhead(progression, openedWorldIds), until)
		.find(
			(lesson) =>
				!isDetour(lesson) &&
				lesson.id !== lessonId &&
				!setAsideLessonIds.includes(lesson.id) &&
				statusOf(lesson.id) === 'current'
		);
	return waiting?.id ?? next;
}

export interface MapLesson {
	readonly id: string;
	readonly title: string;
	/** Rank among the lessons on the way, from 1; `null` for a detour, which has no number. */
	readonly number: number | null;
	/** A lesson nothing waits for (`LessonDefinition.optional`): shown as a way to go further. */
	readonly detour: boolean;
	/**
	 * The grand tour of its world (`LessonDefinition.tour`), a detour too: shown at the end of its
	 * world as a tour of the world, apart from the detours that go further.
	 */
	readonly tour: boolean;
	readonly status: LessonStatus;
	readonly stars: StarCount;
	/** Which side of the path the lesson sits on; they alternate along the whole path. */
	readonly side: 0 | 1;
}

export interface MapWorld {
	readonly id: string;
	readonly title: string;
	/** The world of the most advanced open lesson. */
	readonly current: boolean;
	readonly lessons: readonly MapLesson[];
}

export interface WorldMapLayout {
	readonly worlds: readonly MapWorld[];
	/** The lesson the page scrolls to. */
	readonly focusId: string | null;
	/** Every lesson on the way is passed: no world is under way any more. */
	readonly finished: boolean;
}

/** Every world one after the other, locked lessons included, the current world and lesson marked. */
export function layoutMap(
	progression: ProgressionDefinition,
	progress: ProgressState,
	openedWorldIds: readonly string[],
	keptOpenLessonIds: readonly string[] = [],
	setAsideLessonIds: readonly string[] = []
): WorldMapLayout {
	const focusId = focusLessonId(
		progression,
		progress,
		openedWorldIds,
		keptOpenLessonIds,
		setAsideLessonIds
	);
	let number = 0;
	let place = 0;
	const worlds = progression.worlds.map((world): MapWorld => {
		const lessons = world.lessons.map((lesson): MapLesson => {
			const detour = isDetour(lesson);
			if (!detour) number += 1;
			place += 1;
			return {
				id: lesson.id,
				title: lesson.title,
				number: detour ? null : number,
				detour,
				tour: isTour(lesson),
				status: lessonStatus(progression, progress, lesson.id, openedWorldIds, keptOpenLessonIds),
				stars: lessonStars(progress, lesson.id),
				side: place % 2 === 0 ? 1 : 0
			};
		});
		return {
			id: world.id,
			title: world.title,
			current: focusId !== null && world.lessons.some((lesson) => lesson.id === focusId),
			lessons
		};
	});
	const way = worlds.flatMap((world) => world.lessons).filter((lesson) => !lesson.detour);
	const finished = way.length > 0 && way.every((lesson) => lesson.status === 'done');
	return { worlds, focusId, finished };
}

/**
 * A world folded in one line when the map or the notebook opens (audit E-19): its whole way is
 * passed and it is not the world to play. The world to play, a world under way and a world not
 * opened yet are shown whole, as before. Nothing is kept: the folds are worked out at each visit.
 */
export function isFoldedOnArrival(world: MapWorld): boolean {
	if (world.current) return false;
	const way = world.lessons.filter((lesson) => !lesson.detour);
	return way.length > 0 && way.every((lesson) => lesson.status === 'done');
}

/** The identifiers of the worlds folded on arrival, in the order of the map. */
export function foldedOnArrival(layout: WorldMapLayout): ReadonlySet<string> {
	return new Set(layout.worlds.filter(isFoldedOnArrival).map((world) => world.id));
}

/**
 * A world still to come: none of its lessons is open. The map shows it as a postcard, its lessons
 * on demand (audit V-04). A world the adult opened, one with a lesson kept open or set aside, and
 * the world of the proposed lesson have an open lesson: they are never folded for that.
 */
export function isStillToCome(world: MapWorld): boolean {
	return !world.current && world.lessons.length > 0 && !world.lessons.some(isOpen);
}

/** The worlds still to come, each with the title of the world before it: when it opens. */
export function worldsToCome(layout: WorldMapLayout): ReadonlyMap<string, string> {
	return new Map(
		layout.worlds.flatMap((world, index) =>
			isStillToCome(world) ? [[world.id, layout.worlds[index - 1]?.title ?? ''] as const] : []
		)
	);
}

/** The stars won in every lesson of the world, detours included: its folded line shows them. */
export function worldStars(world: MapWorld): number {
	return world.lessons.reduce((total, lesson) => total + lesson.stars, 0);
}

/** The grand tour of the world, whose stamp its folded line shows; `null` without one. */
export function tourOfWorld(world: MapWorld): string | null {
	return world.lessons.find((lesson) => lesson.tour)?.id ?? null;
}

/** The world of the map a lesson belongs to. */
export function mapWorldOf(layout: WorldMapLayout, lessonId: string): MapWorld | undefined {
	return layout.worlds.find((world) => world.lessons.some((lesson) => lesson.id === lessonId));
}

/** A move of the companion on the map, between the exercises (ADR-027). */
export type MapMove = 'next' | 'previous' | 'first' | 'last';

const MOVES_BY_KEY: Readonly<Record<string, MapMove>> = {
	ArrowRight: 'next',
	ArrowDown: 'next',
	ArrowLeft: 'previous',
	ArrowUp: 'previous',
	Home: 'first',
	End: 'last'
};

/** The move a key asks for on the map; `null`: the key is not one of the map's. */
export function mapMoveForKey(key: string): MapMove | null {
	return Object.hasOwn(MOVES_BY_KEY, key) ? (MOVES_BY_KEY[key] ?? null) : null;
}

function isOpen(lesson: MapLesson): boolean {
	return lesson.status !== 'locked';
}

/**
 * Where a move leads from a lesson, along the whole path and from one world to the next; locked
 * lessons are stepped over. `null`: no open lesson that way, the companion stays where it is.
 */
export function moveOnMap(
	layout: WorldMapLayout,
	fromId: string | null,
	move: MapMove
): string | null {
	const lessons = layout.worlds.flatMap((world) => world.lessons);
	if (move === 'first') return lessons.find(isOpen)?.id ?? null;
	if (move === 'last') return lessons.findLast(isOpen)?.id ?? null;
	const index = lessons.findIndex((lesson) => lesson.id === fromId);
	if (index < 0) return null;
	const ahead = move === 'next' ? lessons.slice(index + 1) : lessons.slice(0, index).reverse();
	return ahead.find(isOpen)?.id ?? null;
}

/** Whether a lesson of the map can be opened. */
export function isOpenOnMap(layout: WorldMapLayout, lessonId: string): boolean {
	return layout.worlds.some((world) =>
		world.lessons.some((lesson) => lesson.id === lessonId && isOpen(lesson))
	);
}

/** The hint of the arrows is shown once they can move the companion: two open lessons or more. */
export function showsKeysHint(layout: WorldMapLayout): boolean {
	return layout.worlds.flatMap((world) => world.lessons).filter(isOpen).length >= 2;
}

export interface Box {
	readonly left: number;
	readonly top: number;
	readonly width: number;
	readonly height: number;
}

/**
 * Where the companion stands beside a lesson, in the frame of the trail: in the middle of the room
 * the path leaves free beside the lesson, level with the lesson's middle.
 */
export function companionSpot(
	trail: Box,
	room: Box,
	lesson: Box,
	companion: { readonly width: number; readonly height: number },
	side: 0 | 1
): { x: number; y: number } {
	const free =
		side === 0
			? { start: lesson.left + lesson.width, end: room.left + room.width }
			: { start: room.left, end: lesson.left };
	return {
		x: (free.start + free.end) / 2 - companion.width / 2 - trail.left,
		y: lesson.top + lesson.height / 2 - companion.height / 2 - trail.top
	};
}
