import { describe, expect, it } from 'vitest';
import { createLongDate } from './long-date';

const UTC = { timeZone: 'UTC' };

describe('createLongDate', () => {
	it('writes the first day of a month the French way, and that day only', () => {
		const write = createLongDate('fr', UTC);
		expect(write(new Date('2027-01-01T12:00:00Z'))).toBe('1er janvier 2027');
		expect(write(new Date('2027-01-11T12:00:00Z'))).toBe('11 janvier 2027');
		expect(write(new Date('2027-01-21T12:00:00Z'))).toBe('21 janvier 2027');
	});

	it('keeps the time after the day', () => {
		const write = createLongDate('fr', { ...UTC, timeStyle: 'short' });
		expect(write(new Date('2027-01-01T12:30:00Z'))).toMatch(/^1er janvier 2027 .*12:30$/u);
	});

	it('leaves the other languages as they are', () => {
		expect(createLongDate('es', UTC)(new Date('2027-01-01T12:00:00Z'))).toBe('1 de enero de 2027');
	});
});
