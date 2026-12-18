/** Règles du profil, sans dépendance à Angular pour être testées facilement. */

/** Seuil d'alerte avant la fin de validité de la visite médicale. */
export const MEDICAL_WARNING_DAYS = 30;

export type MedicalStatus = 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';

/** Lit une date ISO « AAAA-MM-JJ » en date locale (sans décalage de fuseau horaire). */
export function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Âge en années révolues à la date `today`. */
export function ageFrom(birthDate: string, today: Date = new Date()): number {
  const birth = parseIsoDate(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const birthdayPassed =
    today.getMonth() > birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() >= birth.getDate());
  if (!birthdayPassed) {
    age--;
  }
  return age;
}

/** Nombre de jours restants avant la date de fin (négatif si dépassée). */
export function daysUntil(isoDate: string, today: Date = new Date()): number {
  const ms = parseIsoDate(isoDate).getTime() - startOfDay(today).getTime();
  return Math.round(ms / 86_400_000);
}

/**
 * Une visite médicale est expirée après sa date de fin,
 * et signalée si elle expire dans moins de 30 jours.
 */
export function medicalStatus(expiryDate: string, today: Date = new Date()): MedicalStatus {
  const days = daysUntil(expiryDate, today);
  if (days < 0) {
    return 'EXPIRED';
  }
  if (days < MEDICAL_WARNING_DAYS) {
    return 'EXPIRING_SOON';
  }
  return 'VALID';
}
