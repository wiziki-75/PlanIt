import { Pilot } from '../../core/api/api.models';
import { DEFAULT_PILOT_FILTERS, filterPilots, pilotMedicalStatus } from './pilot.rules';

function pilot(overrides: Partial<Pilot>): Pilot {
  return {
    id: 1,
    userId: 1,
    licenseNumber: 'FR-ATPL-0001',
    firstName: 'Claire',
    lastName: 'Martin',
    rank: 'CAPTAIN',
    email: 'claire.martin@planit.demo',
    birthDate: '1978-03-14',
    medicalExpiryDate: '2030-01-01',
    medicalValid: true,
    flightHours: 100,
    active: true,
    qualifications: [{ id: 1, name: 'A320neo', manufacturer: 'Airbus', seatCount: 186 }],
    ...overrides,
  };
}

const CLAIRE = pilot({});
const KARIM = pilot({ id: 2, firstName: 'Karim', lastName: 'Benali', licenseNumber: 'FR-CPL-0004', rank: 'FIRST_OFFICER',
  email: 'karim@planit.demo', qualifications: [{ id: 2, name: '737-800', manufacturer: 'Boeing', seatCount: 189 }] });
const OLD = pilot({ id: 3, firstName: 'Paul', lastName: 'Ancien', licenseNumber: 'FR-ATPL-0009', active: false });

describe('filterPilots', () => {
  const all = [CLAIRE, KARIM, OLD];

  it('hides deactivated pilots by default', () => {
    expect(filterPilots(all, DEFAULT_PILOT_FILTERS)).toEqual([CLAIRE, KARIM]);
  });

  it('shows deactivated pilots only, or everyone', () => {
    expect(filterPilots(all, { ...DEFAULT_PILOT_FILTERS, status: 'inactive' })).toEqual([OLD]);
    expect(filterPilots(all, { ...DEFAULT_PILOT_FILTERS, status: 'all' })).toHaveLength(3);
  });

  it('searches the name, the licence and the e-mail', () => {
    const search = (text: string) => filterPilots(all, { ...DEFAULT_PILOT_FILTERS, search: text });
    expect(search('benali')).toEqual([KARIM]);
    expect(search('Karim Benali')).toEqual([KARIM]);
    expect(search('atpl-0001')).toEqual([CLAIRE]);
    expect(search('claire.martin@')).toEqual([CLAIRE]);
    expect(search('zzz')).toEqual([]);
  });

  it('filters by rank and by qualification', () => {
    expect(filterPilots(all, { ...DEFAULT_PILOT_FILTERS, rank: 'FIRST_OFFICER' })).toEqual([KARIM]);
    expect(filterPilots(all, { ...DEFAULT_PILOT_FILTERS, qualificationId: 2 })).toEqual([KARIM]);
  });
});

describe('pilotMedicalStatus', () => {
  const today = new Date(2026, 11, 15);

  it('flags an expired, an expiring and a valid medical certificate', () => {
    expect(pilotMedicalStatus(pilot({ medicalExpiryDate: '2026-12-14' }), today)).toBe('EXPIRED');
    expect(pilotMedicalStatus(pilot({ medicalExpiryDate: '2027-01-05' }), today)).toBe('EXPIRING_SOON');
    expect(pilotMedicalStatus(pilot({ medicalExpiryDate: '2027-06-01' }), today)).toBe('VALID');
  });

  it('treats a missing date as expired', () => {
    expect(pilotMedicalStatus(pilot({ medicalExpiryDate: null }), today)).toBe('EXPIRED');
  });
});
