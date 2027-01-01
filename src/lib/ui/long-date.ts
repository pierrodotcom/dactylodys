const FRENCH = 'fr';
/** The first of a month, at the head of a date written in full; the 10 to the 19 are left alone. */
const FIRST_DAY = /^1(?=\s)/u;
const FRENCH_FIRST_DAY = '1er';

/** Writes dates in full. `Intl` says « 1 janvier » in French, where the first day is « 1er janvier ». */
export function createLongDate(
	locale: string,
	options: Pick<Intl.DateTimeFormatOptions, 'timeStyle' | 'timeZone'> = {}
): (date: Date) => string {
	const format = new Intl.DateTimeFormat(locale, { dateStyle: 'long', ...options });
	const french = new Intl.Locale(locale).language === FRENCH;
	return (date) => {
		const written = format.format(date);
		return french ? written.replace(FIRST_DAY, FRENCH_FIRST_DAY) : written;
	};
}
