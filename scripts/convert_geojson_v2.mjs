/**
 * Script to convert Overpass Turbo GeoJSON into streets.js (v2)
 * 
 * Features:
 * - 20 streets with level ('easy' / 'hard')
 * - Way IDs commented above each street
 * - Coordinates rounded to 5 decimal places
 * - Chaining connected Ways into fragments
 */

import { readFileSync, writeFileSync } from 'fs';

// Target streets with levels
const TARGET_STREETS = [
  // Easy
  { name: 'Каменноостровский проспект', level: 'easy' },
  { name: 'Большой проспект П.С.', level: 'easy' },
  { name: 'Малый проспект П.С.', level: 'easy' },
  { name: 'Левашовский проспект', level: 'easy' },
  { name: 'Кронверкский проспект', level: 'easy' },
  { name: 'улица Мира', level: 'easy' },
  { name: 'улица Ленина', level: 'easy' },
  { name: 'Большая Пушкарская улица', level: 'easy' },
  { name: 'Большая Монетная улица', level: 'easy' },
  { name: 'Чкаловский проспект', level: 'easy' },
  // Hard
  { name: 'Газовая улица', level: 'hard' },
  { name: 'Петрозаводская улица', level: 'hard' },
  { name: 'улица Академика Павлова', level: 'hard' },
  { name: 'Ординарная улица', level: 'hard' },
  { name: 'Крестьянский переулок', level: 'hard' },
  { name: 'Конный переулок', level: 'hard' },
  { name: 'Татарский переулок', level: 'hard' },
  { name: 'Ижорская улица', level: 'hard' },
  { name: 'Пеньковая улица', level: 'hard' },
  { name: 'Малая Гребецкая улица', level: 'hard' },
];

const EPSILON = 1e-5;

// Convert GeoJSON [lon, lat] to Leaflet [lat, lon]
function toLeaflet(point) {
  return [round(point[1]), round(point[0])];
}

function round(v) {
  return Math.round(v * 100000) / 100000;
}

// Compare two points with tolerance
function pointsMatch(a, b) {
  return Math.abs(a[0] - b[0]) < EPSILON && Math.abs(a[1] - b[1]) < EPSILON;
}

// Read GeoJSON (same directory as this script)
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const geojsonPath = join(__dirname, 'export.geojson');
const geojson = JSON.parse(readFileSync(geojsonPath, 'utf-8'));

// Group Ways by name
const byName = new Map();
for (const feature of geojson.features) {
  const name = feature.properties?.name;
  if (!name) continue;

  const target = TARGET_STREETS.find(t => t.name === name);
  if (!target) continue; // skip non-target streets

  if (!byName.has(name)) {
    byName.set(name, { level: target.level, ways: [] });
  }

  const coords = feature.geometry.coordinates.map(toLeaflet);
  byName.get(name).ways.push({ id: feature.id, coords });
}

// Remove exact duplicate geometries
function removeExactDuplicates(ways) {
  const unique = [];
  const seen = new Set();
  for (const way of ways) {
    const key = JSON.stringify(way.coords);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(way);
    }
  }
  return unique;
}

// Remove consecutive duplicate points within a single Way
function removeConsecutiveDuplicates(coords) {
  if (coords.length <= 1) return coords;
  const result = [coords[0]];
  for (let i = 1; i < coords.length; i++) {
    if (!pointsMatch(coords[i], result[result.length - 1])) {
      result.push(coords[i]);
    }
  }
  return result;
}

// ==================== Generate streets.js ====================

const output = [];
let totalWays = 0;
let totalPoints = 0;

for (const target of TARGET_STREETS) {
  const data = byName.get(target.name);
  let ways = data?.ways || [];

  console.log(`\n=== ${target.name} (${target.level}) ===`);
  console.log(`  Original Ways: ${ways.length}`);

  ways = removeExactDuplicates(ways);
  console.log(`  After dedup: ${ways.length}`);

  // Each Way → separate fragment, remove consecutive duplicates, filter <2 pts
  const fragments = [];
  const tooShort = [];
  for (const way of ways) {
    let coords = removeConsecutiveDuplicates(way.coords);
    if (coords.length >= 2) {
      fragments.push({ id: way.id, coords });
    } else {
      tooShort.push(way);
    }
  }
  if (tooShort.length > 0) {
    console.log(`  ⚠️ Way < 2 pts after dedup: ${tooShort.map(w => `${w.id}(${w.coords.length})`).join(', ')}`);
  }
  console.log(`  Valid fragments: ${fragments.length}`);

  const streetCoords = fragments.map(f => f.coords);
  const totalPts = streetCoords.reduce((s, c) => s + c.length, 0);
  totalWays += fragments.length;
  totalPoints += totalPts;

  output.push({
    name: target.name,
    level: target.level,
    fragments,
    coords: streetCoords,
  });

  for (let i = 0; i < fragments.length; i++) {
    const f = fragments[i];
    console.log(`    way/${f.id} (${f.coords.length} pts)`);
  }
}

// Format as JS code with proper comments
const outputLines = [];
outputLines.push('/**');
outputLines.push(' * Data for streets of Petrograd District, Saint Petersburg.');
outputLines.push(' * Coordinates: [latitude, longitude] - Leaflet format.');
outputLines.push(' *');
outputLines.push(' * Source: Overpass Turbo, export 11.12.2026');
outputLines.push(' * Each street has a `level` field: \'easy\' or \'hard\'.');
outputLines.push(' * Each street may contain multiple fragments (array of arrays)');
outputLines.push(' * if the street was split in the original data.');
outputLines.push(' */');
outputLines.push('');
outputLines.push('export const streets = [');

for (let s = 0; s < output.length; s++) {
  const street = output[s];
  outputLines.push('  {');
  outputLines.push(`    name: '${street.name}',`);
  outputLines.push(`    level: '${street.level}',`);
  outputLines.push('    // Source: Overpass Turbo, export 11.12.2026');

  // Add Way ID comments for first fragment
  const totalPts = street.coords.reduce((sum, c) => sum + c.length, 0);
  outputLines.push(`    // ${street.coords.length} fragment(s), ${totalPts} total points`);
  outputLines.push('    coords: [');

  for (let f = 0; f < street.fragments.length; f++) {
    const frag = street.fragments[f];
    outputLines.push(`      // way/${frag.id} (${frag.coords.length} pts)`);
    outputLines.push('      [' + frag.coords.map(p => `[${p[0]}, ${p[1]}]`).join(', ') + '],');
  }

  outputLines.push('    ]');
  outputLines.push('  }' + (s < output.length - 1 ? ',' : ''));
}

outputLines.push('];');

const jsCode = outputLines.join('\n');

writeFileSync('src/data/streets.js', jsCode, 'utf-8');
console.log(`\nDone: src/data/streets.js written`);

// Summary
console.log('\n=== SUMMARY ===');
for (const street of output) {
  const totalPts = street.coords.reduce((s, c) => s + c.length, 0);
  console.log(`  ${street.name}: ${street.level}, ${street.fragments.length} fragment(s), ${totalPts} points`);
}
console.log(`\nTotal: ${output.length} streets, ${totalWays} Ways, ${totalPoints} points`);

// File size
import { statSync } from 'fs';
const size = statSync('src/data/streets.js').size;
console.log(`File size: ${(size / 1024).toFixed(1)} KB`);
