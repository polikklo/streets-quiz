/**
 * Script to convert Overpass Turbo GeoJSON into streets.js
 * 
 * Processing:
 * 1. Group Ways by name (only 5 target streets)
 * 2. Convert [lon, lat] -> [lat, lon]
 * 3. Remove exact duplicate geometries
 * 4. Chain connected Ways into continuous lines
 * 5. Gapped fragments remain as separate lines
 * 6. Generate streets.js
 */

import { readFileSync, writeFileSync } from 'fs';

const TARGET_STREETS = [
  'Газовая улица',
  'Петрозаводская улица',
  'Кронверкский проспект',
  'улица Мира',
  'улица Академика Павлова',
];

const EPSILON = 1e-5;

// Convert GeoJSON [lon, lat] to Leaflet [lat, lon]
function toLeaflet(point) {
  return [point[1], point[0]];
}

// Compare two points with tolerance
function pointsMatch(a, b) {
  return Math.abs(a[0] - b[0]) < EPSILON && Math.abs(a[1] - b[1]) < EPSILON;
}

// Read GeoJSON
const geojsonPath = 'C:\\Users\\User\\.gigacode-desktop\\uploads\\1795350216126-export.geojson';
const geojson = JSON.parse(readFileSync(geojsonPath, 'utf-8'));

// Group Ways by name
const byName = new Map();
for (const feature of geojson.features) {
  const name = feature.properties.name;
  if (!name) continue;
  if (!TARGET_STREETS.includes(name)) continue;
  if (!byName.has(name)) byName.set(name, []);
  
  const coords = feature.geometry.coordinates.map(toLeaflet);
  byName.get(name).push({ id: feature.id, coords });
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

// Connect two Ways into one continuous line
// If end of wayA matches start of wayB -> [wayA..., wayB...]
// If end of wayA matches end of wayB -> [wayA..., reverse(wayB)]
// If start of wayA matches end of wayB -> [reverse(wayA), wayB...]
// If start of wayA matches start of wayB -> [reverse(wayA), reverse(wayB)]
function connectWays(a, b) {
  const aEnd = a.coords[a.coords.length - 1];
  const aStart = a.coords[0];
  const bEnd = b.coords[b.coords.length - 1];
  const bStart = b.coords[0];
  
  if (pointsMatch(aEnd, bStart)) {
    return { coords: [...a.coords, ...b.coords], dir: 'a-b' };
  }
  if (pointsMatch(aEnd, bEnd)) {
    return { coords: [...a.coords, ...[...b.coords].reverse()], dir: 'a-brev' };
  }
  if (pointsMatch(aStart, bEnd)) {
    return { coords: [[...a.coords].reverse(), ...b.coords].flat(), dir: 'arev-b' };
  }
  if (pointsMatch(aStart, bStart)) {
    return { coords: [[...a.coords].reverse(), [...b.coords].reverse()].flat(), dir: 'arev-brev' };
  }
  return { coords: null, dir: null };
}

// Chain Ways into continuous lines (iterative greedy approach)
function chainWays(ways) {
  if (ways.length === 0) return [];
  
  let remaining = ways.map(w => ({ ...w, coords: [...w.coords] }));
  const chains = [];
  
  while (remaining.length > 0) {
    let chain = [remaining.shift()];
    
    // Iteratively find connections
    let progress = true;
    while (progress) {
      progress = false;
      
      for (let i = 0; i < chain.length && !progress; i++) {
        for (let j = 0; j < remaining.length && !progress; j++) {
          const result = connectWays(chain[i], remaining[j]);
          if (result.dir) {
            // Found a connection - replace chain[i] with merged line
            chain[i] = { ...chain[i], coords: result.coords };
            remaining.splice(j, 1);
            progress = true;
          }
        }
      }
    }
    
    chains.push(...chain);
  }
  
  return chains;
}

// ==================== Generate streets.js ====================

const output = [];

for (const name of TARGET_STREETS) {
  let ways = byName.get(name) || [];
  
  console.log(`\n=== ${name} ===`);
  console.log(`  Original Ways: ${ways.length}`);
  
  // Remove exact duplicates
  ways = removeExactDuplicates(ways);
  console.log(`  After dedup: ${ways.length}`);
  
  // Filter valid (at least 2 points)
  ways = ways.filter(w => w.coords.length >= 2);
  console.log(`  Valid (>=2 pts): ${ways.length}`);
  
  // Chain connected ways
  const chains = chainWays(ways);
  console.log(`  Chains (fragments): ${chains.length}`);
  
  // Format coords as array of arrays
  const streetCoords = chains.map(c => c.coords);
  
  output.push({ name, coords: streetCoords });
  
  for (let i = 0; i < streetCoords.length; i++) {
    console.log(`    Fragment ${i + 1}: ${streetCoords[i].length} points`);
  }
}

// Format as JS code
const jsCode = `/**
 * Data for streets of Petrograd District, Saint Petersburg.
 * Coordinates: [latitude, longitude] - Leaflet format.
 * 
 * Source: Overpass Turbo, exported 20.11.2026.
 * Each street may contain multiple fragments (array of arrays)
 * if the street was split in the original data.
 */

export const streets = ${JSON.stringify(output, null, 2)};
`;

writeFileSync('src/data/streets.js', jsCode, 'utf-8');
console.log('\nDone: src/data/streets.js written');

// Summary
console.log('\n=== SUMMARY ===');
for (const street of output) {
  const totalPts = street.coords.reduce((s, c) => s + c.length, 0);
  console.log(`  ${street.name}: ${street.coords.length} fragment(s), ${totalPts} total points`);
}
