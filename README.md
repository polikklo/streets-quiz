# Петроградский знаток

Веб-викторина: узнай улицы Петроградского района Санкт-Петербурга по карте.

Сайт: https://polikklo.github.io/streets-quiz/

## О проекте

Приложение показывает на карте оранжевую линию улицы — нужно выбрать её название из четырёх вариантов. Правильный ответ подсвечивается зелёным, неверный — красным.

Всего 20 улиц: 10 лёгких и 10 сложных (поле `level`: `'easy'` / `'hard'`). После входа и кнопки «Начать» игрок выбирает уровень («Лёгкий» или «Сложный») и проходит раунд из 10 вопросов выбранного уровня. Варианты ответа тоже берутся из улиц этого уровня. Результат раунда сохраняется в базе, «Начать заново» возвращает на выбор уровня.

## Технологический стек

| Технология | Назначение |
|------------|------------|
| React 19 + Vite 8 | Фронтенд и сборщик |
| Leaflet + react-leaflet | Интерактивная карта |
| OpenStreetMap | Тайлы карты и источник геометрии улиц |
| Supabase (Auth + Postgres) | Вход по email и паролю, история раундов |
| @mantine/core | CSS-переменные и reset-стили |
| Vitest, Playwright | Unit-тесты и smoke-тест |
| GitHub Actions + GitHub Pages | CI/CD и публикация |
| Google Fonts | Bricolage Grotesque, Nunito |

## Запуск локально

1. Установите зависимости:

```bash
npm install
```

2. Создайте файл `.env.local` в корне проекта по образцу `.env.example` и впишите свои значения:

```
VITE_SUPABASE_URL=...
VITE_SUPABASE_PUBLISHABLE_KEY=...
```

Без этих переменных приложение покажет сообщение об ошибке подключения к Supabase. Файл `.env.local` не попадает в Git, не публикуйте его.

3. Запустите dev-сервер:

```bash
npm run dev
```

Адрес появится в терминале. Обычно это `http://localhost:5173/streets-quiz/`. Если порт 5173 занят другим запущенным сервером, Vite выберет следующий свободный (5174, 5175 и т. д.), открывайте тот адрес, который он напечатал.

Примечание для Windows PowerShell: если команда `npm` не запускается из-за политики выполнения скриптов или Node.js не в PATH, используйте `npm.cmd` вместо `npm` (и `npx.cmd` вместо `npx`).

## Сборка

```bash
npm run build      # production-сборка в dist/
npm run preview    # предпросмотр сборки
```

## Данные улиц

- **Источник:** OpenStreetMap через Overpass Turbo (экспорт от 11.12.2026)
- **Конвертация:** `node scripts/convert_geojson_v2.mjs` считывает `scripts/export.geojson` и генерирует `src/data/streets.js`
- **Валидация:** модуль `src/data/validateStreets.js` проверяет уровень, уникальность имён и структуру координат
- Авторская оговорка: данные улиц © участники OpenStreetMap

## Авторизация и хранение данных

- Вход и регистрация по email и паролю через Supabase Auth. Пароли хранятся и проверяются на стороне Supabase.
- Подтверждение почты отключено: встроенная почта Supabase отправляет мало писем и не гарантирует доставку, а шаблон письма без собственной почты (SMTP) изменить нельзя. Для реального использования нужно настроить SMTP и включить подтверждение.
- История завершённых раундов хранится в таблице `rounds` в Supabase. Включена защита RLS: пользователь читает и добавляет только свои записи. Неавторизованный гость игру не видит.
- В репозитории и в сборке нет секретов: используются только адрес проекта и publishable-ключ, который рассчитан на публичное использование.
- В `localStorage` браузера хранится только прогресс незавершённого раунда (вопрос, ответы, выбранный уровень), чтобы игра продолжилась после обновления страницы. Запись удаляется при «Начать заново». Ключ называется `mock_current_<id пользователя>` (название осталось с первой версии, когда авторизация была заглушкой). Завершённые раунды в `localStorage` не хранятся.
- Не реализовано: восстановление пароля и экран истории раундов в самом приложении.

## Тесты

```bash
# Unit-тесты (Vitest)
npm test

# Запуск конкретного теста
npm test -- src/__tests__/validateStreets.test.js
```

**Инструменты:** Vitest + @testing-library/react + happy-dom. Всего 15 тестов.

| Файл | Что покрывает |
|------|---------------|
| `src/__tests__/validateStreets.test.js` | Реальные данные, дубликат имён, неверный level, [undefined/NaN] coords, координаты вне диапазона, дисбаланс уровней |
| `src/__tests__/AuthContext.test.jsx` | Вход и регистрация через Supabase (мок): неверный пароль, несуществующий email, дубликат email, успешный вход, успешная регистрация, выход |
| `src/__tests__/Results.test.jsx` | Счёт и процент, список ошибок, «Все правильно!» |

### Smoke-тест

`tests/smoke.pw.js` (Playwright) открывает сайт, входит тестовым аккаунтом, нажимает «Начать», выбирает уровень и проверяет, что показан вопрос и счётчик «N из M». Запуск против локального сервера (сначала `npm run dev` в другом окне):

```powershell
$env:SMOKE_BASE_URL = 'http://localhost:5173/streets-quiz/'
$env:SMOKE_TEST_EMAIL = '...'
$env:SMOKE_TEST_PASSWORD = '...'
npm run smoke
```

(Если у вас dev-сервер запущен на другом порту, подставьте свой адрес.) Название скрипта проверьте в `package.json`.

## CI/CD

Workflow `.github/workflows/deploy.yml` запускается при пуше в `main` и состоит из трёх задач:

1. **build** — `npm ci`, `npm test`, `npm run build`;
2. **deploy** — публикация на GitHub Pages;
3. **smoke** — Playwright-тест на опубликованном сайте.

Переменные `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` и секреты `SMOKE_TEST_EMAIL`, `SMOKE_TEST_PASSWORD` задаются в настройках репозитория.

## Структура проекта

```
streets-quiz/
├── .github/workflows/  # deploy.yml (CI/CD)
├── src/
│   ├── components/     # Login, Quiz, QuizMap, Results, SupabaseError
│   ├── context/        # AuthContext (вход через Supabase)
│   ├── data/           # streets.js, validateStreets.js
│   ├── lib/            # supabase.js, saveRound.js
│   └── __tests__/      # Vitest-тесты
├── tests/              # smoke.pw.js (Playwright)
├── scripts/            # convert_geojson_v2.mjs, export.geojson
├── .env.example
├── index.html
├── package.json
└── vite.config.js
```

## Права

- Тайлы карты: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
- Данные улиц: © участники OpenStreetMap (Overpass API)