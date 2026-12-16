import {
  defaultFlightFilters,
  FlightListFilters,
  isDefaultFlightFilters,
  isoDay,
  isPeriodInverted,
  toApiFilters,
} from './flight-filters';

const TODAY = new Date(2026, 11, 15, 14, 30);

function filters(overrides: Partial<FlightListFilters> = {}): FlightListFilters {
  return { ...defaultFlightFilters(TODAY), ...overrides };
}

describe('flight filters', () => {
  it('shows the upcoming flights by default', () => {
    expect(defaultFlightFilters(TODAY)).toEqual({
      from: '2026-12-15',
      to: '',
      status: null,
      aircraftId: null,
      airportId: null,
    });
  });

  it('knows whether the filters were changed', () => {
    expect(isDefaultFlightFilters(filters(), TODAY)).toBe(true);
    expect(isDefaultFlightFilters(filters({ status: 'CANCELLED' }), TODAY)).toBe(false);
    expect(isDefaultFlightFilters(filters({ from: '' }), TODAY)).toBe(false);
  });

  it('sends the period as instants, from the start of the first day to the end of the last day', () => {
    const result = toApiFilters(filters({ from: '2026-12-20', to: '2026-12-21' }));
    expect(result).toEqual({
      from: new Date(2026, 11, 20).toISOString(),
      to: new Date(2026, 11, 22).toISOString(),
    });
  });

  it('sends only the filters that are set', () => {
    expect(toApiFilters(filters({ from: '' }))).toEqual({});
    expect(toApiFilters(filters({ from: '', status: 'DELAYED', aircraftId: 3, airportId: 1 }))).toEqual({
      status: 'DELAYED',
      aircraftId: 3,
      airportId: 1,
    });
  });

  it('ignores an invalid date', () => {
    expect(toApiFilters(filters({ from: 'pas une date', to: '2026-13' }))).toEqual({});
  });

  it('crosses months and years', () => {
    expect(toApiFilters(filters({ from: '', to: '2026-12-31' })).to).toBe(new Date(2027, 0, 1).toISOString());
  });

  it('detects an inverted period', () => {
    expect(isPeriodInverted(filters({ from: '2026-12-20', to: '2026-12-19' }))).toBe(true);
    expect(isPeriodInverted(filters({ from: '2026-12-20', to: '2026-12-20' }))).toBe(false);
    expect(isPeriodInverted(filters({ to: '' }))).toBe(false);
  });

  it('writes the day in the browser timezone', () => {
    expect(isoDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
