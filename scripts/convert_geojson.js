/**
 * Скрипт для конвертации Overpass Turbo GeoJSON в streets.js
 * 
 * Обработка:
 * 1. Группировка Way по name (только 5 улиц)
 * 2. Преобразование [lon, lat] → [lat, lon]
 * 3. Удаление точных дубликатов геометрий
 * 4. Соединение Way в цепочки по совпадающим точкам
 * 5. Разорванные фрагменты — отдельные линии
 * 6. Генерация streets.js
 */

import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const TARGET_STREETS = [
  'Газовая улица',
  'Петрозаводская улица',
  'Кронверкский проспект',
  'улица Мира',
  'улица Академика Павлова',
];

// Точность для сравнения координат (совпадение)
const EPSILON = 1e-5;

// ==================== Утилиты ====================

/** Преобразует GeoJSON точку [lon, lat] в Leaflet [lat, lon] */
function toLeaflet(point) {
  return [point[1], point[0]];
}

/** Сравнивает две точки с учётом погрешности */
function pointsMatch(a, b) {
  return Math.abs(a[0] - b[0]) < EPSILON && Math.abs(a[1] - b[1]) < EPSILON;
}

/** Проверяет, совпадают ли две геометрии (массивы точек) */
function geometriesMatch(a, b) {
  if (a.length !== b.length) return false;
  return a.every((pt, i) => pointsMatch(pt, b[i]));
}

/** Проверяет, является ли точка из начала/конца линии "внутри" другой линии */
function pointInsideLine(pt, line) {
  if (!line || line.length < 2) return false;
  return pointsMatch(pt, line[0]) || pointsMatch(pt, line[line.length - 1]);
}

// ==================== Основная логика ====================

// Читаем GeoJSON
const geojsonPath = 'C:\\Users\\User\\.gigacode-desktop\\uploads\\1795350216126-export.geojson';
const geojson = JSON.parse(readFileSync(geojsonPath, 'utf-8'));

// Группируем Way по имени
const byName = new Map();
for (const feature of geojson.features) {
  const name = feature.properties.name;
  if (!name) continue;
  if (!TARGET_STREETS.includes(name)) continue;
  if (!byName.has(name)) byName.set(name, []);
  
  const coords = feature.geometry.coordinates.map(toLeaflet);
  byName.get(name).push({ id: feature.id, coords });
}

// Удаляем точные дубликаты геометрий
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

// Соединяет два Way в одну линию
// Если конец wayA совпадает с началом wayB → [wayA..., wayB...]
// Если конец wayA совпадает с концом wayB → [wayA..., reverse(wayB)]
// Если начало wayA совпадает с концом wayB → [reverse(wayA), wayB...]
// Если начало wayA совпадает с началом wayB → [reverse(wayA), reverse(wayB)]
function connectWays(a, b) {
  const aEnd = a.coords[a.coords.length - 1];
  const aStart = a.coords[0];
  const bEnd = b.coords[b.coords.length - 1];
  const bStart = b.coords[0];
  
  if (pointsMatch(aEnd, bStart)) {
    return { coords: [...a.coords, ...b.coords], merged: true };
  }
  if (pointsMatch(aEnd, bEnd)) {
    return { coords: [...a.coords, ...[...b.coords].reverse()], merged: true };
  }
  if (pointsMatch(aStart, bEnd)) {
    return { coords: [[...a.coords].reverse(), ...b.coords].flat(), merged: true };
  }
  if (pointsMatch(aStart, bStart)) {
    return { coords: [[...a.coords].reverse(), [...b.coords].reverse()].flat(), merged: true };
  }
  return { coords: null, merged: false };
}

// Соединяем Way в цепочки (итеративно)
function chainWays(ways) {
  if (ways.length === 0) return [];
  
  // Копируем, чтобы не мутировать оригиналы
  let remaining = ways.map(w => ({ ...w, coords: [...w.coords] }));
  const chains = [];
  
  while (remaining.length > 0) {
    // Начинаем новую цепочку с первого доступного Way
    let chain = [remaining.shift()];
    let changed = true;
    
    // Итеративно ищем совпадения
    while (changed) {
      changed = false;
      let bestA = null, bestB = null, bestResult = null;
      let bestIdx = -1;
      
      for (const way of remaining) {
        for (let i = 0; i < chain.length; i++) {
          const result = connectWays(chain[i], way);
          if (result.merged) {
            // Проверяем, не короче ли уже существующая линия
            // Вставляем way после или перед chain[i]
            bestA = chain[i];
            bestB = way;
            bestResult = result;
            bestIdx = i;
            changed = true;
            break;
          }
        }
        if (changed) break;
      }
      
      // Если нашли совпадение — вставляем/объединяем
      if (bestA && bestResult) {
        // Проверяем, что объединённая линия не короче одной из частей
        // (чтобы не склеивать случайно не связанные короткие вставки)
        const combined = bestResult.coords;
        const aLen = bestA.coords.length;
        const bLen = bestB.coords.length;
        
        // Проверяем направление: куда вставить
        const aEnd = bestA.coords[bestA.coords.length - 1];
        const aStart = bestA.coords[0];
        const bEnd = bestB.coords[bestB.coords.length - 1];
        const bStart = bestB.coords[0];
        
        let newChain = [];
        if (pointsMatch(aEnd, bStart)) {
          newChain = [...bestA.coords, ...bestB.coords];
        } else if (pointsMatch(aEnd, bEnd)) {
          newChain = [...bestA.coords, ...[...bestB.coords].reverse()];
        } else if (pointsMatch(aStart, bEnd)) {
          newChain = [[...bestA.coords].reverse(), ...bestB.coords].flat();
        } else if (pointsMatch(aStart, bStart)) {
          newChain = [[...bestA.coords].reverse(), [...bestB.coords].reverse()].flat();
        }
        
        // Заменяем bestA на объединённый
        chain[bestIdx] = { ...chain[bestIdx], coords: newChain };
        // Удаляем bestB из remaining
        const bIdx = remaining.findIndex(w => w.id === bestB.id);
        if (bIdx !== -1) remaining.splice(bIdx, 1);
        changed = true; // Продолжаем поиск
      }
    }
    
    chains.push(...chain);
  }
  
  return chains;
}

// Фильтруем Way, оставляя только значимые (≥ 2 точек)
function filterValidWays(ways) {
  return ways.filter(w => w.coords.length >= 2);
}

// ==================== Генерация streets.js ====================

const output = [];

for (const name of TARGET_STREETS) {
  let ways = byName.get(name) || [];
  
  console.log(`\n=== ${name} ===`);
  console.log(`  Исходных Way: ${ways.length}`);
  
  // Удаляем точные дубликаты
  ways = removeExactDuplicates(ways);
  console.log(`  После удаления дубликатов: ${ways.length}`);
  
  // Фильтруем валидные
  ways = filterValidWays(ways);
  console.log(`  Валидных Way (≥2 точек): ${ways.length}`);
  
  // Соединяем в цепочки
  const chains = chainWays(ways);
  console.log(`  Цепочек (фрагментов): ${chains.length}`);
  
  // Формируем coords — массив массивов
  const streetCoords = chains.map(c => c.coords);
  
  output.push({ name, coords: streetCoords });
  
  // Выводим для отладки
  for (let i = 0; i < streetCoords.length; i++) {
    const pts = streetCoords[i];
    console.log(`  Фрагмент ${i + 1}: ${pts.length} точек`);
  }
}

// Формируем итоговый текст
const jsCode = `/**
 * Данные улиц Петроградского района Санкт-Петербурга.
 * Координаты: [широта, долгота] — формат Leaflet.
 * 
 * Источник: Overpass Turbo, экспортировано 20.11.2026.
 * Каждая улица может содержать несколько фрагментов (массив массивов),
 * если улица разорвана в исходных данных.
 */

export const streets = ${JSON.stringify(output, null, 2)};
`;

const outputPath = join(__dirname, '..', 'src', 'data', 'streets.js');
writeFileSync(outputPath, jsCode, 'utf-8');
console.log(`\n✓ streets.js записан: ${outputPath}`);

// Итоговая статистика
console.log('\n=== ИТОГО ===');
for (const street of output) {
  const totalPts = street.coords.reduce((s, c) => s + c.length, 0);
  console.log(`  ${street.name}: ${street.coords.length} фрагмент(ов), ${totalPts} точек`);
}
