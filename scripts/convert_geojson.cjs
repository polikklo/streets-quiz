/**
 * Script to convert Overpass Turbo GeoJSON into streets.js
 * CommonJS version for Windows compatibility.
 */

const fs = require('fs');

const TARGET_STREETS = [
  'Газовая улица',
  'Петрозаводская улица',
  'Кронверкский проспект',
  'улица Мира',
  'улица Академика Павлова',
];

const EPSILON = 1e-5;

function toLeaflet(point) {
  return [point[1], point[0]];
}

function pointsMatch(a, b) {
  return Math.abs(a[0] - b[0]) < EPSILON && Math.abs(a[1] - b[1]) < EPSILON;
}

const geojsonPath = 'C:\\Users\\User\\.gigacode-desktop\\uploads\\1795350216126-export.geojson';
const geojson = JSON.parse(fs.readFileSync(geojsonPath, 'utf-8'));

const byName = new Map();
for (const feature of geojson.features) {
  const name = feature.properties.name;
  if (!name) continue;
  if (!TARGET_STREETS.includes(name)) continue;
  if (!byName.has(name)) byName.set(name, []);
  
  const coords = feature.geometry.coordinates.map(toLeaflet);
  byName.get(name).push({ id: feature.id, coords });
}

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

function connectWays(a, b) {
  const aEnd = a.coords[a.coords.length - 1];
  const aStart = a.coords[0];
  const bEnd = b.coords[b.coords.length - 1];
  const bStart = b.coords[0];
  
  if (pointsMatch(aEnd, bStart)) {
    return [...a.coords, ...b.coords];
  }
  if (pointsMatch(aEnd, bEnd)) {
    return [...a.coords, ...[...b.coords].reverse()];
  }
  if (pointsMatch(aStart, bEnd)) {
    return [[...a.coords].reverse(), ...b.coords].flat();
  }
  if (pointsMatch(aStart, bStart)) {
    return [[...a.coords].reverse(), [...b.coords].reverse()].flat();
  }
  return null;
}

function chainWays(ways) {
  if (ways.length === 0) return [];
  
  let remaining = ways.map(w => ({ ...w, coords: [...w.coords] }));
  const chains = [];
  
  while (remaining.length > 0) {
    let chain = [remaining.shift()];
    
    let progress = true;
    while (progress) {
      progress = false;
      for (let i = 0; i < chain.length && !progress; i++) {
        for (let j = 0; j < remaining.length && !progress; j++) {
          const result = connectWays(chain[i], remaining[j]);
          if (result) {
            chain[i] = { ...chain[i], coords: result };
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
  
  console.log('\n=== ' + name + ' ===');
  console.log('  Original Ways: ' + ways.length);
  
  ways = removeExactDuplicates(ways);
  console.log('  After dedup: ' + ways.length);
  
  ways = ways.filter(w => w.coords.length >= 2);
  console.log('  Valid (>=2 pts): ' + ways.length);
  
  const chains = chainWays(ways);
  console.log('  Chains (fragments): ' + chains.length);
  
  const streetCoords = chains.map(c => c.coords);
  output.push({ name, coords: streetCoords });
  
  for (let i = 0; i < streetCoords.length; i++) {
    console.log('    Fragment ' + (i + 1) + ': ' + streetCoords[i].length + ' points');
  }
}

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

fs.writeFileSync('src/data/streets.js', jsCode, 'utf-8');
console.log('\nDone: src/data/streets.js written');

console.log('\n=== SUMMARY ===');
for (const street of output) {
  const totalPts = street.coords.reduce((s, c) => s + c.length, 0);
  console.log('  ' + street.name + ': ' + street.coords.length + ' fragment(s), ' + totalPts + ' total points');
}
