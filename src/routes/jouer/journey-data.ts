import { parseJourney } from '$lib/engine/journey/definition';
import journeyData from '../../../content/fr/journey/azerty-decouverte.json';

/** The stops of the shipped progression; fetched with the screens that show them, never before. */
export const JOURNEY = parseJourney(journeyData);
