import { readFileSync } from 'node:fs';
import * as nodeModule from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOL_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const REPO_ROOT = resolve(TOOL_DIR, '..', '..');

/**
 * The key of a text, the list of the texts and the formats of the files are written once, in the
 * TypeScript of the app: the tools load those very modules rather than a copy that could drift.
 * Node runs them by stripping their types; this hook finds their extensionless imports.
 */
export function allowTypeScriptImports() {
	if (typeof nodeModule.registerHooks !== 'function' || !process.features.typescript) {
		throw new Error(`Cet outil demande Node 24 ou plus récent (ici : ${process.version}).`);
	}
	nodeModule.registerHooks({
		resolve(specifier, context, nextResolve) {
			try {
				return nextResolve(specifier, context);
			} catch (error) {
				if (!specifier.startsWith('.')) throw error;
				return nextResolve(`${specifier}.ts`, context);
			}
		}
	});
}

export function readJson(path) {
	return JSON.parse(readFileSync(path, 'utf8'));
}

/** Every text the voice says today in this language. Call `allowTypeScriptImports` first. */
export async function readVoiceTexts(locale) {
	const { lookReminders, voiceLocale, voiceTexts } =
		await import('../../../src/lib/audio/voice-texts.ts');
	const { journeyTexts, questionTexts, spokenMessages } =
		await import('../../../src/lib/audio/voice-messages.ts');
	// The reminders and the messages said by the games are listed by the page too: without them,
	// --prune would delete their clips.
	const messages = readJson(join(REPO_ROOT, 'messages', `${locale}.json`));
	const reminders = lookReminders(messages);
	const spoken = spokenMessages(messages);
	const texts = new Map();
	for (const source of readJson(join(TOOL_DIR, 'config.json')).sources) {
		const progression = readJson(join(REPO_ROOT, source.progression));
		if (voiceLocale(progression) !== locale) continue;
		const story = source.story ? readJson(join(REPO_ROOT, source.story)) : undefined;
		const asked = source.questions
			? questionTexts(readJson(join(REPO_ROOT, source.questions)))
			: [];
		const travelled = source.journey ? journeyTexts(readJson(join(REPO_ROOT, source.journey))) : [];
		for (const text of voiceTexts(progression, story, reminders, [
			...spoken,
			...asked,
			...travelled
		])) {
			if (!texts.has(text.key)) texts.set(text.key, text);
		}
	}
	if (texts.size === 0) {
		throw new Error(`Aucun parcours pour la langue « ${locale} » dans config.json.`);
	}
	return [...texts.values()];
}
