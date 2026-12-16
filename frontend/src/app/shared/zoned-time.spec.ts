import { AirportTimePipe } from './airport-time.pipe';
import {
  formatInZone,
  formatUtcOffset,
  fromLocalInput,
  isValidTimeZone,
  localDate,
  toLocalInput,
  utcOffsetMinutes,
} from './zoned-time';

const PARIS = 'Europe/Paris';
const NEW_YORK = 'America/New_York';

describe('zoned time', () => {
  describe('utcOffsetMinutes', () => {
    it('follows daylight saving time', () => {
      expect(utcOffsetMinutes('2026-12-20T07:00:00Z', PARIS)).toBe(60);
      expect(utcOffsetMinutes('2026-07-20T07:00:00Z', PARIS)).toBe(120);
      expect(utcOffsetMinutes('2026-12-20T07:00:00Z', NEW_YORK)).toBe(-300);
      expect(utcOffsetMinutes('2026-12-20T07:00:00Z', 'Asia/Kolkata')).toBe(330);
      expect(utcOffsetMinutes('2026-12-20T07:00:00Z', 'UTC')).toBe(0);
    });
  });

  describe('formatUtcOffset', () => {
    it('writes the offset in hours, with minutes when needed', () => {
      expect(formatUtcOffset(0)).toBe('UTC');
      expect(formatUtcOffset(60)).toBe('UTC+1');
      expect(formatUtcOffset(-300)).toBe('UTC-5');
      expect(formatUtcOffset(330)).toBe('UTC+5:30');
    });
  });

  describe('localDate', () => {
    it('gives the date at the local time of the timezone', () => {
      expect(localDate('2026-12-31T23:30:00Z', PARIS)).toBe('2027-01-01');
      expect(localDate('2026-12-31T23:30:00Z', NEW_YORK)).toBe('2026-12-31');
      expect(localDate('2026-12-31T23:30:00Z')).toBe('2026-12-31');
      expect(localDate('pas une date')).toBeNull();
    });
  });

  describe('toLocalInput', () => {
    it('gives the local time in the datetime-local format', () => {
      expect(toLocalInput('2026-12-20T07:00:00Z', PARIS)).toBe('2026-12-20T08:00');
      expect(toLocalInput('2026-12-20T03:00:00Z', NEW_YORK)).toBe('2026-12-19T22:00');
      expect(toLocalInput(null, PARIS)).toBe('');
    });
  });

  describe('fromLocalInput', () => {
    it('converts the local time of the airport to UTC', () => {
      expect(fromLocalInput('2026-12-20T08:00', PARIS)).toBe('2026-12-20T07:00:00.000Z');
      expect(fromLocalInput('2026-07-20T08:00', PARIS)).toBe('2026-07-20T06:00:00.000Z');
      expect(fromLocalInput('2026-12-19T22:00', NEW_YORK)).toBe('2026-12-20T03:00:00.000Z');
      expect(fromLocalInput('2026-12-20T08:00', 'Asia/Kolkata')).toBe('2026-12-20T02:30:00.000Z');
    });

    it('is the reverse of toLocalInput', () => {
      for (const instant of ['2026-03-29T00:59:00.000Z', '2026-03-29T01:00:00.000Z', '2026-10-25T02:00:00.000Z']) {
        expect(fromLocalInput(toLocalInput(instant, PARIS), PARIS)).toBe(instant);
      }
    });

    it('moves forward a time skipped by the switch to summer time', () => {
      // 29/03/2026 à Paris : on passe de 02:00 à 03:00 ; 02:30 n'existe pas et devient 03:30 (UTC+2).
      expect(fromLocalInput('2026-03-29T02:30', PARIS)).toBe('2026-03-29T01:30:00.000Z');
      expect(toLocalInput('2026-03-29T01:30:00.000Z', PARIS)).toBe('2026-03-29T03:30');
    });

    it('takes the first occurrence of a time repeated by the switch to winter time', () => {
      // 25/10/2026 à Paris : 02:30 existe en UTC+2 (00:30 UTC) puis en UTC+1 (01:30 UTC).
      expect(fromLocalInput('2026-10-25T02:30', PARIS)).toBe('2026-10-25T00:30:00.000Z');
    });

    it('refuses an incomplete or impossible input', () => {
      expect(fromLocalInput('', PARIS)).toBeNull();
      expect(fromLocalInput(null, PARIS)).toBeNull();
      expect(fromLocalInput('2026-12-20', PARIS)).toBeNull();
      expect(fromLocalInput('2026-02-31T08:00', PARIS)).toBeNull();
      expect(fromLocalInput('2026-12-20T25:00', PARIS)).toBeNull();
    });
  });

  describe('formatInZone', () => {
    const instant = '2026-12-20T07:00:00Z';

    it('formats in the timezone of the airport', () => {
      expect(formatInZone(instant, PARIS)).toBe('dim. 20 déc., 08:00');
      expect(formatInZone(instant, PARIS, 'datetime')).toBe('20/12/2026 08:00');
      expect(formatInZone(instant, PARIS, 'date')).toBe('20/12/2026');
      expect(formatInZone(instant, NEW_YORK, 'time')).toBe('02:00');
      expect(formatInZone(instant, NEW_YORK, 'offset')).toBe('UTC-5');
    });

    it('adds the UTC offset on demand', () => {
      expect(formatInZone(instant, PARIS, 'time', true)).toBe('08:00 (UTC+1)');
      expect(formatInZone(instant, NEW_YORK, 'datetime', true)).toBe('20/12/2026 02:00 (UTC-5)');
    });

    it('returns an empty text for a missing or invalid instant', () => {
      expect(formatInZone(null, PARIS)).toBe('');
      expect(formatInZone('pas une date', PARIS)).toBe('');
    });
  });

  it('recognizes IANA timezones', () => {
    expect(isValidTimeZone(PARIS)).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
  });

  describe('AirportTimePipe', () => {
    const pipe = new AirportTimePipe();

    it('formats in the airport timezone', () => {
      expect(pipe.transform('2026-12-20T07:00:00Z', PARIS)).toBe('dim. 20 déc., 08:00');
      expect(pipe.transform('2026-12-20T07:00:00Z', PARIS, 'time', true)).toBe('08:00 (UTC+1)');
    });

    it('falls back to UTC without timezone', () => {
      expect(pipe.transform('2026-12-20T07:00:00Z', null, 'time', true)).toBe('07:00 (UTC)');
    });
  });
});
