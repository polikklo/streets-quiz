import { describe, it, expect, beforeEach } from 'vitest';
import { validateStreets } from '../data/validateStreets';
import { streets } from '../data/streets';

beforeEach(() => {
  localStorage.clear();
});

describe('validateStreets — real data', () => {
  it('returns valid=true for real streets data', () => {
    const result = validateStreets(streets);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.levelCounts).toEqual({ easy: 10, hard: 10 });
  });

  it('detects duplicate street names', () => {
    const withDups = [
      ...streets,
      { ...streets[0], level: 'hard', coords: [[[60.0, 30.3]]] },
    ];
    const result = validateStreets(withDups);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('дубликат названия'))).toBe(true);
  });

  it('rejects invalid level', () => {
    const badLevel = streets.map((s) =>
      s.name === streets[0].name
        ? { ...s, level: 'medium' }
        : s
    );
    const result = validateStreets(badLevel);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) =>
      e.includes('должен был') && e.includes('medium')
    )).toBe(true);
  });

  it('rejects coords with [undefined, undefined] or NaN', () => {
    const badCoords = streets.map((s) =>
      s.name === streets[0].name
        ? { ...s, coords: [[[undefined, undefined], [60.0, 30.3]]] }
        : s
    );
    const result = validateStreets(badCoords);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) =>
      e.includes('оба элемента должны быть конечными числами')
    )).toBe(true);

    // Also test NaN
    const badCoordsNaN = streets.map((s) =>
      s.name === streets[0].name
        ? { ...s, coords: [[[NaN, NaN], [60.0, 30.3]]] }
        : s
    );
    const resultNaN = validateStreets(badCoordsNaN);
    expect(resultNaN.valid).toBe(false);
  });

  it('rejects coords out of range (lat/lon)', () => {
    // lat out of range (lon within range)
    const latOutOfRange = streets.map((s) =>
      s.name === streets[0].name
        ? {
            ...s,
            coords: [[[50.0, 30.3], [50.1, 30.4]]],
          }
        : s
    );
    const resultLat = validateStreets(latOutOfRange);
    expect(resultLat.valid).toBe(false);
    expect(resultLat.errors.some((e) => e.includes('широта вне диапазона'))).toBe(true);

    // lon out of range (lat within range)
    const lonOutOfRange = streets.map((s) =>
      s.name === streets[0].name
        ? {
            ...s,
            coords: [[[60.0, 40.0], [60.1, 40.1]]],
          }
        : s
    );
    const resultLon = validateStreets(lonOutOfRange);
    expect(resultLon.valid).toBe(false);
    expect(resultLon.errors.some((e) => e.includes('долгота вне диапазона'))).toBe(true);
  });

  it('rejects unbalanced level counts', () => {
    const allEasy = streets.map((s) => ({ ...s, level: 'easy' }));
    const result = validateStreets(allEasy);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('ожидается 10 hard'))).toBe(true);
    expect(result.errors.some((e) => e.includes('получено 20'))).toBe(true);
  });
});
