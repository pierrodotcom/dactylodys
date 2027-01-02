import type { Settings } from './types';

/** The subset of `Element` that `applySettings` needs, so it can be tested without a DOM. */
export interface SettingsRoot {
	setAttribute(name: string, value: string): void;
	removeAttribute(name: string): void;
}

const FOLLOW_SYSTEM = 'system';
const THEME_ATTRIBUTE = 'data-theme';
const MOTION_ATTRIBUTE = 'data-motion';
const TEXT_SCALE_ATTRIBUTE = 'data-text-scale';
const TEXT_SPACING_ATTRIBUTE = 'data-text-spacing';
/** `off` when the light effects are cut; absent when they are shown. */
const EFFECTS_ATTRIBUTE = 'data-effects';
const EFFECTS_OFF = 'off';

function setAttributeOrRemove(root: SettingsRoot, name: string, value: string | null) {
	if (value === null) root.removeAttribute(name);
	else root.setAttribute(name, value);
}

function unlessSystem(value: string): string | null {
	return value === FOLLOW_SYSTEM ? null : value;
}

export function applySettings(settings: Settings, root: SettingsRoot): void {
	setAttributeOrRemove(root, THEME_ATTRIBUTE, unlessSystem(settings.theme));
	setAttributeOrRemove(root, MOTION_ATTRIBUTE, unlessSystem(settings.motion));
	root.setAttribute(TEXT_SCALE_ATTRIBUTE, settings.textScale);
	root.setAttribute(TEXT_SPACING_ATTRIBUTE, settings.textSpacing);
	setAttributeOrRemove(root, EFFECTS_ATTRIBUTE, settings.effects ? null : EFFECTS_OFF);
}

/** What `applySettings` changes, read as well, so that it can be put back. */
export interface BorrowedRoot extends SettingsRoot {
	getAttribute(name: string): string | null;
}

/**
 * The settings of a child for one screen of another space; the function returned puts back what was
 * there before.
 */
export function borrowSettings(settings: Settings, root: BorrowedRoot): () => void {
	const before = [
		THEME_ATTRIBUTE,
		MOTION_ATTRIBUTE,
		TEXT_SCALE_ATTRIBUTE,
		TEXT_SPACING_ATTRIBUTE,
		EFFECTS_ATTRIBUTE
	].map((name) => [name, root.getAttribute(name)] as const);
	applySettings(settings, root);
	return () => {
		for (const [name, value] of before) setAttributeOrRemove(root, name, value);
	};
}
