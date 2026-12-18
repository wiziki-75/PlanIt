/**
 * Heures dans le fuseau d'un aéroport.
 *
 * L'API stocke les horaires en UTC (instants ISO) ; un vol s'affiche et se saisit à l'heure locale de
 * ses aéroports (fuseaux IANA, ex. « Europe/Paris »). Le DatePipe d'Angular ne connaît que des décalages
 * fixes (« +0100 ») : ces fonctions passent par Intl, qui applique les changements d'heure.
 */

/** Champs d'une heure locale. */
interface LocalFields {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: string;
  monthName: string;
}

export type ZonedFormat = 'short' | 'datetime' | 'date' | 'time' | 'offset';

const MINUTE = 60_000;

/** Formateurs Intl : coûteux à créer, gardés par fuseau. */
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let result = formatters.get(timeZone);
  if (!result) {
    result = new Intl.DateTimeFormat('fr-FR', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, result);
  }
  return result;
}

const names = new Map<string, Intl.DateTimeFormat>();

function namesFormatter(timeZone: string): Intl.DateTimeFormat {
  let result = names.get(timeZone);
  if (!result) {
    result = new Intl.DateTimeFormat('fr-FR', { timeZone, weekday: 'short', month: 'short' });
    names.set(timeZone, result);
  }
  return result;
}

function parse(instant: string | Date | null | undefined): number | null {
  if (instant === null || instant === undefined || instant === '') return null;
  const time = instant instanceof Date ? instant.getTime() : Date.parse(instant);
  return Number.isNaN(time) ? null : time;
}

function fieldsAt(time: number, timeZone: string): LocalFields {
  const parts = formatter(timeZone).formatToParts(time);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)!.value);
  const nameParts = namesFormatter(timeZone).formatToParts(time);
  const name = (type: Intl.DateTimeFormatPartTypes) => nameParts.find((p) => p.type === type)!.value;
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
    weekday: name('weekday'),
    monthName: name('month'),
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Décalage du fuseau par rapport à UTC à cet instant, en minutes (ex. 60 pour Paris en hiver). */
export function utcOffsetMinutes(instant: string | Date, timeZone: string): number {
  const time = parse(instant);
  if (time === null) return 0;
  const f = fieldsAt(time, timeZone);
  const asUtc = Date.UTC(f.year, f.month - 1, f.day, f.hour, f.minute);
  return Math.round((asUtc - Math.floor(time / MINUTE) * MINUTE) / MINUTE);
}

/** Décalage lisible : « UTC », « UTC+1 », « UTC-5 », « UTC+5:30 ». */
export function formatUtcOffset(minutes: number): string {
  if (minutes === 0) return 'UTC';
  const sign = minutes > 0 ? '+' : '-';
  const abs = Math.abs(minutes);
  const rest = abs % 60;
  return `UTC${sign}${Math.floor(abs / 60)}${rest ? `:${pad(rest)}` : ''}`;
}

/** Date locale AAAA-MM-JJ d'un instant dans un fuseau (UTC par défaut). Null si l'instant est invalide. */
export function localDate(instant: string | Date, timeZone = 'UTC'): string | null {
  const time = parse(instant);
  if (time === null) return null;
  const f = fieldsAt(time, timeZone);
  return `${f.year}-${pad(f.month)}-${pad(f.day)}`;
}

/**
 * Instant UTC → heure locale « AAAA-MM-JJTHH:mm », le format d'un champ datetime-local.
 * Sert à pré-remplir le formulaire d'un vol existant.
 */
export function toLocalInput(instant: string | Date | null | undefined, timeZone: string): string {
  const time = parse(instant);
  if (time === null) return '';
  const f = fieldsAt(time, timeZone);
  return `${f.year}-${pad(f.month)}-${pad(f.day)}T${pad(f.hour)}:${pad(f.minute)}`;
}

/**
 * Heure locale « AAAA-MM-JJTHH:mm » saisie pour un aéroport → instant ISO UTC envoyé à l'API.
 *
 * Changements d'heure, comme java.time côté API :
 * - heure qui n'existe pas (passage à l'heure d'été, ex. 02:30 à Paris) : décalée vers l'avant (03:30) ;
 * - heure qui existe deux fois (retour à l'heure d'hiver, ex. 02:30) : la première occurrence.
 * Renvoie null si la saisie est incomplète ou invalide.
 */
export function fromLocalInput(local: string | null | undefined, timeZone: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local ?? '');
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const wallClock = Date.UTC(year, month - 1, day, hour, minute);
  if (Number.isNaN(wallClock) || new Date(wallClock).getUTCDate() !== day || hour > 23 || minute > 59) return null;

  // Décalages possibles autour de cette heure : celui d'avant et celui d'après un éventuel changement.
  const before = utcOffsetMinutes(new Date(wallClock - 12 * 60 * MINUTE), timeZone);
  const after = utcOffsetMinutes(new Date(wallClock + 12 * 60 * MINUTE), timeZone);
  const candidates = [before, after]
    .map((offset) => wallClock - offset * MINUTE)
    .filter((time) => toLocalInput(new Date(time), timeZone) === toLocalInput(new Date(wallClock), 'UTC'));

  // Heure qui n'existe pas : on garde le décalage d'avant le changement, ce qui avance l'heure.
  const time = candidates.length ? Math.min(...candidates) : wallClock - before * MINUTE;
  return new Date(time).toISOString();
}

/**
 * Instant affiché à l'heure locale d'un fuseau.
 * - short : « dim. 20 déc., 08:00 » (listes) ;
 * - datetime : « 20/12/2026 08:00 » ;
 * - date : « 20/12/2026 » ;
 * - time : « 08:00 » ;
 * - offset : décalage seul, « UTC+1 ».
 * Avec `withOffset`, ajoute le décalage : « 20/12/2026 08:00 (UTC+1) ». Chaîne vide si l'instant est invalide.
 */
export function formatInZone(
  instant: string | Date | null | undefined,
  timeZone: string,
  format: ZonedFormat = 'short',
  withOffset = false,
): string {
  const time = parse(instant);
  if (time === null) return '';
  if (format === 'offset') return formatUtcOffset(utcOffsetMinutes(new Date(time), timeZone));
  const f = fieldsAt(time, timeZone);
  const clock = `${pad(f.hour)}:${pad(f.minute)}`;
  const date = `${pad(f.day)}/${pad(f.month)}/${f.year}`;
  const text: string = {
    short: `${f.weekday} ${f.day} ${f.monthName}, ${clock}`,
    datetime: `${date} ${clock}`,
    date,
    time: clock,
  }[format];
  return withOffset ? `${text} (${formatUtcOffset(utcOffsetMinutes(new Date(time), timeZone))})` : text;
}

/** Vrai si le fuseau IANA est reconnu par le navigateur. */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('fr-FR', { timeZone });
    return true;
  } catch {
    return false;
  }
}
