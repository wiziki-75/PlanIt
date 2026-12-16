import { CabinClass, Fare } from '../../core/api/api.models';
import { CABIN_CLASS } from '../../shared/labels';

/**
 * Tarifs d'un vol : un tarif par classe, et des places vendues (toutes classes confondues)
 * qui ne dépassent pas le nombre de sièges de l'avion affecté. Mêmes règles que FareService côté API.
 */

/** Ordre d'affichage des classes (celui de la cabine). */
export const CABIN_CLASSES = Object.keys(CABIN_CLASS) as CabinClass[];

/** Tarif en cours de saisie. `id` est présent pour une modification. */
export interface FareDraft {
  id?: number | null;
  cabinClass: CabinClass | null;
  price: number | null;
  seatsSold: number | null;
}

export type FareConflictCode = 'DUPLICATE_CLASS' | 'OVER_CAPACITY';

export interface FareConflict {
  code: FareConflictCode;
  message: string;
}

/** Tarifs triés dans l'ordre de la cabine. */
export function sortFares(fares: Fare[]): Fare[] {
  return [...fares].sort((a, b) => CABIN_CLASSES.indexOf(a.cabinClass) - CABIN_CLASSES.indexOf(b.cabinClass));
}

/** Classes encore libres pour un nouveau tarif (ou pour le tarif modifié, qui garde la sienne). */
export function availableClasses(fares: Fare[], editingId?: number | null): CabinClass[] {
  const used = new Set(fares.filter((f) => f.id !== editingId).map((f) => f.cabinClass));
  return CABIN_CLASSES.filter((c) => !used.has(c));
}

/** Places vendues, toutes classes confondues, sans compter le tarif exclu (celui qu'on modifie). */
export function seatsSold(fares: Fare[], excludedId?: number | null): number {
  return fares.filter((f) => f.id !== excludedId).reduce((total, f) => total + f.seatsSold, 0);
}

/** Places encore à vendre ; null si aucun avion n'est affecté (pas de limite connue). */
export function remainingSeats(capacity: number | null, fares: Fare[], excludedId?: number | null): number | null {
  return capacity === null ? null : Math.max(capacity - seatsSold(fares, excludedId), 0);
}

/** Recette : prix × places vendues, sur tous les tarifs. */
export function revenue(fares: Fare[]): number {
  return fares.reduce((total, f) => total + Number(f.price) * f.seatsSold, 0);
}

/** Taux de remplissage en % (arrondi) ; null sans avion. */
export function loadFactor(capacity: number | null, fares: Fare[]): number | null {
  if (!capacity) return null;
  return Math.round((seatsSold(fares) / capacity) * 100);
}

/** Conflits du tarif saisi : classe déjà tarifée, ou plus de places vendues que de sièges. */
export function fareConflicts(draft: FareDraft, fares: Fare[], capacity: number | null): FareConflict[] {
  const conflicts: FareConflict[] = [];
  if (draft.cabinClass && fares.some((f) => f.id !== draft.id && f.cabinClass === draft.cabinClass)) {
    conflicts.push({
      code: 'DUPLICATE_CLASS',
      message: `La classe ${CABIN_CLASS[draft.cabinClass]} a déjà un tarif sur ce vol.`,
    });
  }
  if (capacity !== null && draft.seatsSold !== null) {
    const total = seatsSold(fares, draft.id) + draft.seatsSold;
    if (total > capacity) {
      const left = remainingSeats(capacity, fares, draft.id);
      conflicts.push({
        code: 'OVER_CAPACITY',
        message: `${total} places vendues pour ${capacity} sièges dans l'avion : il en reste ${left} à vendre.`,
      });
    }
  }
  return conflicts;
}
