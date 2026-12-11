/**
 * Validation for src/data/streets.js
 *
 * Checks:
 * - streets is an array
 * - each street has level 'easy' or 'hard'
 * - exactly 10 streets per level
 * - all names are unique
 * - coords is a non-empty array of arrays (each fragment >= 2 points)
 * - each point is an array of two finite numbers
 * - latitude 59.8–60.1, longitude 30.0–30.6
 * - at most one error per fragment
 *
 * Does NOT block the app — only console.error on violation.
 */

const LAT_MIN = 59.8;
const LAT_MAX = 60.1;
const LON_MIN = 30.0;
const LON_MAX = 30.6;

export function validateStreets(streets) {
  const errors = [];

  if (!Array.isArray(streets)) {
    errors.push('streets — не массив');
    return { valid: false, errors, levelCounts: { easy: 0, hard: 0 } };
  }

  const seenNames = new Set();
  const levelCounts = { easy: 0, hard: 0 };

  for (let i = 0; i < streets.length; i++) {
    const street = streets[i];
    const prefix = typeof street.name === 'string' ? `"${street.name}"` : `элемент[${i}]`;

    // level
    if (!street.level || !['easy', 'hard'].includes(street.level)) {
      errors.push(`${prefix}: level должен был 'easy' или 'hard' (получено: ${JSON.stringify(street.level)})`);
    } else {
      levelCounts[street.level]++;
    }

    // name
    if (typeof street.name !== 'string' || street.name.trim() === '') {
      errors.push(`${prefix}: name должен быть непустой строкой`);
    } else if (seenNames.has(street.name)) {
      errors.push(`дубликат названия: "${street.name}"`);
    } else {
      seenNames.add(street.name);
    }

    // coords
    if (!street.coords || !Array.isArray(street.coords) || street.coords.length === 0) {
      errors.push(`${prefix}: coords должен быть непустым массивом фрагментов`);
      continue;
    }

    for (let f = 0; f < street.coords.length; f++) {
      const frag = street.coords[f];
      const fragLabel = `${prefix}: фрагмент[${f}]`;

      // Check fragment is an array with at least 2 points
      if (!Array.isArray(frag) || frag.length < 2) {
        errors.push(`${fragLabel} должен содержать минимум 2 точки`);
        continue; // one error per fragment
      }

      // Validate each point — at most one error per fragment
      let hasPointError = false;
      for (let p = 0; p < frag.length; p++) {
        const pt = frag[p];

        if (hasPointError) break; // one error per fragment

        if (!Array.isArray(pt) || pt.length !== 2) {
          errors.push(`${fragLabel}.точка[${p}] — массив из 2 чисел (получено: ${JSON.stringify(pt)})`);
          hasPointError = true;
          continue;
        }

        if (typeof pt[0] !== 'number' || typeof pt[1] !== 'number' || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) {
          errors.push(`${fragLabel}.точка[${p}] — оба элемента должны быть конечными числами (получено: ${JSON.stringify(pt)})`);
          hasPointError = true;
          continue;
        }

        const lat = pt[0];
        const lon = pt[1];

        if (lat < LAT_MIN || lat > LAT_MAX) {
          errors.push(`${fragLabel}.точка[${p}] — широта вне диапазона ${LAT_MIN}–${LAT_MAX}: ${lat}`);
          hasPointError = true;
          continue;
        }

        if (lon < LON_MIN || lon > LON_MAX) {
          errors.push(`${fragLabel}.точка[${p}] — долгота вне диапазона ${LON_MIN}–${LON_MAX}: ${lon}`);
          hasPointError = true;
        }
      }
    }
  }

  if (levelCounts.easy !== 10) {
    errors.push(`ожидается 10 easy, получено ${levelCounts.easy}`);
  }
  if (levelCounts.hard !== 10) {
    errors.push(`ожидается 10 hard, получено ${levelCounts.hard}`);
  }

  return { valid: errors.length === 0, errors, levelCounts };
}
