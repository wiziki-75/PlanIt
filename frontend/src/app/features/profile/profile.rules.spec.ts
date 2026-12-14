import { ageFrom, daysUntil, medicalStatus } from './profile.rules';

const TODAY = new Date(2026, 11, 13); // 13 décembre 2026 (les mois commencent à 0)

describe('profile rules', () => {
  it('computes the age in full years', () => {
    expect(ageFrom('1986-04-17', TODAY)).toBe(40);
    expect(ageFrom('1986-12-13', TODAY)).toBe(40); // anniversaire aujourd'hui
    expect(ageFrom('1986-12-14', TODAY)).toBe(39); // anniversaire demain
  });

  it('counts the days left before a date', () => {
    expect(daysUntil('2026-12-13', TODAY)).toBe(0);
    expect(daysUntil('2027-01-12', TODAY)).toBe(30);
    expect(daysUntil('2026-12-10', TODAY)).toBe(-3);
  });

  it('flags a medical check that is expired or expires within 30 days', () => {
    expect(medicalStatus('2026-12-12', TODAY)).toBe('EXPIRED');
    expect(medicalStatus('2026-12-13', TODAY)).toBe('EXPIRING_SOON');
    expect(medicalStatus('2027-01-11', TODAY)).toBe('EXPIRING_SOON'); // dans 29 jours
    expect(medicalStatus('2027-01-12', TODAY)).toBe('VALID'); // dans 30 jours
  });
});
