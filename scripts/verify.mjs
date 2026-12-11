import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { validateStreets } from '../src/data/validateStreets.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Read and parse streets.js
const code = readFileSync(join(__dirname, '../src/data/streets.js'), 'utf-8');

// Check for undefined
if (code.includes('undefined')) {
  console.error('❌ В streets.js найдено слово "undefined"');
} else {
  console.log('✅ В streets.js нет слова "undefined"');
}

// Expected Way counts from GeoJSON (total per street)
const EXPECTED_WAYS = {
  'Каменноостровский проспект': 59,
  'Большой проспект П.С.': 42,
  'Малый проспект П.С.': 39,
  'Левашовский проспект': 34,
  'Кронверкский проспект': 17,
  'улица Мира': 12,
  'улица Ленина': 18,
  'Большая Пушкарская улица': 24,
  'Большая Монетная улица': 6,
  'Чкаловский проспект': 20,
  'Газовая улица': 8,
  'Петрозаводская улица': 3,
  'улица Академика Павлова': 7,
  'Ординарная улица': 9,
  'Крестьянский переулок': 1,
  'Конный переулок': 6,
  'Татарский переулок': 3,
  'Ижорская улица': 1,
  'Пеньковая улица': 4,
  'Малая Гребецкая улица': 2,
};

// Extract streets data via dynamic import
import('../src/data/streets.js').then(({ streets }) => {
  const result = validateStreets(streets);

  console.log(`\n✅ validateStreets: ${result.valid ? '0 ошибок' : result.errors.length + ' ошибок'}`);
  if (result.errors.length > 0) {
    for (const e of result.errors) console.error('  ❌ ' + e);
  }

  console.log(`   levelCounts: easy=${result.levelCounts.easy}, hard=${result.levelCounts.hard}`);

  // Fragment count per street
  let totalFragments = 0;
  console.log('\n📊 Сводка по улицам:');
  for (const street of streets) {
    const fragCount = street.coords.length;
    const ptCount = street.coords.reduce((s, c) => s + c.length, 0);
    totalFragments += fragCount;
    console.log(`  ${street.name}: фрагментов=${fragCount}, точек=${ptCount}`);
  }
  console.log(`\n📈 Всего фрагментов: ${totalFragments}`);
  console.log(`   Ожидалось: 315`);
  const totalOk = totalFragments === 315;
  console.log(`   ${totalOk ? '✅' : '❌'} ${totalOk ? 'Сходится' : 'НЕ сходится'}`);

  // Verify fragment count per street against expected Way counts
  let allMatch = true;
  for (const street of streets) {
    const expected = EXPECTED_WAYS[street.name];
    const actual = street.coords.length;
    if (expected !== undefined && actual !== expected) {
      console.log(`   ❌ ${street.name}: ожидалось ${expected} Way, получено ${actual} фрагментов`);
      allMatch = false;
    }
  }
  if (allMatch) {
    console.log(`   ✅ Число фрагментов совпадает с числом Way для всех 20 улиц`);
  }

  // File size
  console.log(`\n📦 Размер streets.js: ${(code.length / 1024).toFixed(1)} KB`);
}).catch(err => {
  console.error('❌ Ошибка импорта:', err.message);
});
