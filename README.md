# Петроградский знаток

Веб-викторина: узнай улицы Петроградского района Санкт-Петербурга по карте.

## О проекте

Приложение показывает на карте оранжевую линию улицы — нужно выбрать её название из четырёх вариантов. Правильный ответ подсвечивается зелёным, неверный — красным. Всего 20 улиц: 10 лёгких и 10 сложных. У каждой улицы в данных есть поле `level` (`'easy'` / `'hard'`). В текущей версии квиз проходит по всем 20 улицам подряд. Экран выбора уровня запланирован как следующее улучшение.

## Технологический стек

| Технология | Назначение |
|------------|------------|
| React 19 + Vite 8 | Фронтенд и сборщик |
| Leaflet + react-leaflet | Интерактивная карта |
| OpenStreetMap | Тайлы карты и источник геометрии улиц |
| @mantine/core | CSS-переменные и reset-стили |
| Google Fonts | Bricolage Grotesque, Nunito |

## Запуск локально

```bash
npm install
npm run dev
```

Приложение откроется на `http://localhost:5173/streets-quiz/`.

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

## Авторизация

> ⚠️ **Это mock-авторизация без серверной части.** Данные пользователей хранятся **только в localStorage вашего браузера** и не отправляются ни на какой сервер.

- Регистрация по email + пароль (мин. 6 символов), вход по email + пароль
- Пароли хранятся в **открытом виде** (plain text) — это учебный проект, не предназначен для реальных учётных данных
- При смене браузера или очистке данных браузера авторизация и история сбрасываются

## Тесты

```bash
# Запуск всех тестов
npm test

# Запуск конкретного теста
npm test -- src/__tests__/validateStreets.test.js
```

**Инструменты:** Vitest + @testing-library/react + happy-dom.

### Текущий набор тестов (13)

| Файл | Кол-во | Что покрывает |
|------|--------|---------------|
| `src/__tests__/validateStreets.test.js` | 6 | Реальные данные, дубликат имён, неверный level, [undefined/NaN] coords, координаты вне диапазона, дисбаланс уровней |
| `src/__tests__/AuthContext.test.jsx` | 4 | Неверный пароль, несуществующий email, дубликат email, короткий пароль |
| `src/__tests__/Results.test.jsx` | 3 | Счёт + процент, список ошибок, «Все правильно!» |

## Структура проекта

```
streets-quiz/
├── src/
│   ├── components/     # Login, Quiz, QuizMap, Results
│   ├── context/        # AuthContext (авторизация + localStorage)
│   └── data/           # streets.js (геометрия улиц)
├── scripts/            # convert_geojson_v2.mjs, export.geojson
├── index.html
├── package.json
└── vite.config.js
```

## Права

- Тайлы карты: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
- Данные улиц: © участники OpenStreetMap (Overpass API)
