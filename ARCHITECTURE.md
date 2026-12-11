# ARCHITECTURE.md — Петроградский знаток

**Создан:** 22.11.2026
**Обновлён:** 11.12.2026
**Версия кода:** React 19.3.1 + Vite 8.3.8
**Исходный код:** `src/`

---

## 1. Назначение приложения

### Что делает «Петроградский знаток»

Веб-приложение — викторина по улицам Петроградского района Санкт-Петербурга. На карте показывается оранжевая линия улицы, пользователь выбирает её название из четырёх вариантов. Приложение сохраняет прогресс между сессиями и историю завершённых раундов.

### Основной пользовательский сценарий

1. Пользователь открывает приложение.
2. Если не авторизован — вводит email и пароль (или регистрируется).
3. Нажимает «Начать» — появляется первый вопрос: на карте показывается улица, нужно выбрать название из 4 кнопок.
4. Выбирает ответ — правильный подсвечивается зелёным, выбранный неправильный — красным, остальные приглушаются.
5. Нажимает «Далее» — следующий вопрос.
6. После 5-го вопроса нажимает «Показать результат» — экран со счётом и списком ошибок.
7. Нажимает «Начать заново» — новый раунд.

### Технологический стек

| Компонент | Технология | Версия |
|-----------|-----------|--------|
| UI-фреймворк | React | 19.3.1 |
| Сборщик | Vite | 8.3.8 |
| Библиотека | `@vitejs/plugin-react` | 6.3.0 |
| Карта | Leaflet | 1.9.4 |
| React-обёртка для карты | react-leaflet | 5.0.0 |
| UI-компоненты | @mantine/core | 9.8.0 |
| Хуки | @mantine/hooks | 9.8.0 |
| Шрифты | Google Fonts (Bricolage Grotesque, Nunito) | — |

---

## 2. Общая архитектура

### Слое́вая структура

```
┌─────────────────────────────────────┐
│          index.html                 │  ← HTML, Google Fonts, #root
└─────────────────┬───────────────────┘
                  │
┌─────────────────▼───────────────────┐
│            main.jsx                 │  ← React.createRoot, импорт CSS
│  ┌───────────────────────────────┐  │
│  │ import '@mantine/core/styles' │  │  ← Reset + CSS-переменные Mantine
│  │ import 'leaflet/dist/leaflet' │  │  ← Стили Leaflet-карты
│  └───────────────────────────────┘  │
│             ↓                       │
│         <App />                     │
└─────────────────┬───────────────────┘
                  │
┌─────────────────▼───────────────────┐
│            App.jsx                  │  ← MantineProvider + AuthProvider
│  ┌───────────────────────────────┐  │
│  │ MantineProvider (theme)       │  │  ← Цвета, шрифты, скругления
│  │ AuthProvider                  │  │  ← Состояние авторизации
│  │   ↓                           │  │
│  │ AppContent                    │  │  ← Переключение экранов
│  │   ├── isLoading → splash      │  │
│  │   ├── currentUser → Quiz      │  │
│  │   └── null → Login            │  │
│  └───────────────────────────────┘  │
└─────────────────┬───────────────────┘
                  │
┌─────────────────▼───────────────────┐
│      src/components/                │  ← Компоненты приложения
│  ├── Login.jsx + Login.css          │
│  ├── Quiz.jsx + Quiz.css            │
│  ├── QuizMap.jsx + QuizMap.css      │
│  └── Results.jsx + Results.css      │
│                                     │
│  src/context/                        │
│  └── AuthContext.jsx                │
│                                     │
│  src/data/                           │
│  └── streets.js                     │
└─────────────────────────────────────┘
```

### Назначение ключевых файлов

| Файл | Назначение |
|------|-----------|
| `main.jsx` | Точка входа. Импорт глобальных CSS (Mantine, Leaflet). Рендер `<App />` |
| `App.jsx` | `MantineProvider` (кастомная тема), `AuthProvider`, логика переключения экранов. `<Quiz>` получает `userId` и `onLogout={logout}` |
| `AuthContext.jsx` | React Context для авторизации. Функции `loadUser`, `login`, `register`, `logout`. Работа с localStorage |
| `Login.jsx` | Экран входа/регистрации. Форма с email, паролем, подтверждением. Вызывает `login`/`register` из контекста |
| `Quiz.jsx` | Основной компонент. Генерация вопросов, обработка ответов, автосохранение, история. Состояния: splash, quiz, results |
| `QuizMap.jsx` | Leaflet-карта. Отображает полилинию улицы через `<Polyline>`. Обработка ошибки загрузки тайлов |
| `Results.jsx` | Экран результатов. Счёт, список ошибок, кнопка рестарта |
| `streets.js` | Экспортирует массив из 5 улиц с координатами |

### Переключение экранов

```
AppContent (из App.jsx):
  if (isLoading) → splash «Загрузка...»
  if (currentUser) → <Quiz key={currentUser.userId} userId={currentUser.userId} onLogout={logout} />
  else → <Login />
```

Ключ `key={currentUser.userId}` на `<Quiz>` заставляет React пересоздать компонент при смене пользователя — сбрасываются все локальные состояния викторины.

### Mantine в проекте

`@mantine/core` установлен (версия 9.8.0), `MantineProvider` с кастомной темой подключён. Однако Mantine-компоненты (`Button`, `Title`, `Text` и т.д.) **не используются**. Применяется только CSS, поставляемый Mantine (reset-стили и CSS-переменные). Все UI-компоненты реализованы через обычные `<div>`, `<button>`, `<h1>` и индивидуальные CSS-файлы.

---

## 3. Модель данных

### Сущность: User

Описывает зарегистрированного пользователя.

| Поле | Тип | Формирование | Проверка при чтении | В структуре |
|------|-----|-------------|---------------------|-------------|
| `userId` | `string` | `generateUserId()` | `session.userId` существует (AuthContext.jsx, строка 29) | Да |
| `email` | `string` | Ввод пользователя, `normalizeEmail()` | Поиск по `u.email === email` (строка 46) | Да |
| `password` | `string` | Ввод пользователя (plain text) | Проверка `user.password !== rawPassword` (строка 90) | Да |
| `createdAt` | `string` | `new Date().toISOString()` | Не проверяется | Да |

**Генерация `userId`** (AuthContext.jsx, строка 12–14):
```js
function generateUserId() {
  return 'u_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
```
Формат: `'u_'` + результат `Date.now().toString(36)` (длина зависит от значения timestamp) + первые 5 символов `Math.random().toString(36).slice(2, 7)`. Итоговая длина — динамическая.

### Сущность: Street

Улица Петроградского района с координатами. Хранится в коде, не загружается из localStorage.

| Поле | Тип | Формирование | В структуре |
|------|-----|-------------|-------------|
| `name` | `string` | Фиксированная строка в streets.js | Да |
| `level` | `'easy' \| 'hard'` | Уровень сложности, задан в скрипте конвертации | Да |
| `coords` | `Array<Array<[number, number]>>` | Массив фрагментов: каждый фрагмент — массив пар `[широта, долгота]` | Да |

20 улиц в файле `src/data/streets.js` (11.12.2026, Overpass Turbo):

**Easy (10):** Каменноостровский проспект, Большой проспект П.С., Малый проспект П.С., Левашовский проспект, Кронверкский проспект, улица Мира, улица Ленина, Большая Пушкарская улица, Большая Монетная улица, Чкаловский проспект.

**Hard (10):** Газовая улица, Петрозаводская улица, улица Академика Павлова, Ординарная улица, Крестьянский переулок, Конный переулок, Татарский переулок, Ижорская улица, Пеньковая улица, Малая Гребецкая улица.

Валидация: модуль `src/data/validateStreets.js` проверяет `level`, уникальность имён, структуру `coords`.

### Сущность: Answer

Запись о выборе пользователя на конкретном вопросе.

| Поле | Тип | Формирование | Проверка при чтении | Описание |
|------|-----|-------------|---------------------|----------|
| `wrong` | `string` | Значение `name`, переданное в `handleSelect(name)` (Quiz.jsx, строка 156) | `typeof answer.wrong === 'string'` (isValidData, строка 36) | **Выбранный пользователем вариант** (не обязательно неправильный — при правильном ответе `wrong` совпадает с `correct`) |
| `correct` | `string` | `currentStreet.name` (Quiz.jsx, строка 156) | `typeof answer.correct === 'string'` (isValidData, строка 36) | Правильное название улицы |
| `isCorrect` | `boolean` | `name === currentStreet.name` (Quiz.jsx, строка 155) | `typeof answer.isCorrect === 'boolean'` (isValidData, строка 37) | `true` если выбранный вариант совпал с правильным |

**Важно:** Answer не содержит идентификатора улицы. Связь со Street осуществляется только через строковые значения `wrong` и `correct`, которые должны совпадать со `Street.name`. Если `isCorrect === true`, то `wrong` и `correct` содержат одно и то же название.

### Сущность: Round

Текущий раунд викторины, состояние React в компоненте `Quiz`.

| Поле | Тип | Сохраняется в localStorage | Описание |
|------|-----|---------------------------|----------|
| `index` | `number` | **Да** | Индекс текущего вопроса (0–4) |
| `answers` | `Answer[]` | **Да** | Массив всех выбранных ответов |
| `roundId` | `string` | **Да** | Уникальный ID раунда |
| `resultSaved` | `boolean` | **Да** | Поле объекта текущего раунда в localStorage; не является React state. Читается из сохранённых данных при проверке повторной записи результата. |
| `started` | `boolean` | **Нет** | Раунд начат |
| `selected` | `string \| null` | **Нет** | Выбранный вариант (сбрасывается при смене вопроса) |
| `showResults` | `boolean` | **Нет** | Показан экран результатов |
| `isRestored` | `boolean` | **Нет** | Данные восстановлены из localStorage |

**Генерация `roundId`** (Quiz.jsx, строка 19):
```js
function generateRoundId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
```
Формат: результат `Date.now().toString(36)` (длина зависит от timestamp) + первые 6 символов `Math.random().toString(36).slice(2, 8)`. Итоговая длина — динамическая.

### Сущность: HistoryEntry

Запись о завершённом раунде в истории пользователя.

| Поле | Тип | Формирование | В структуре |
|------|-----|-------------|-------------|
| `roundId` | `string` | Копия из `roundId` раунда | Да |
| `score` | `number` | `answers.filter(a => a.isCorrect).length` | Да |
| `total` | `number` | `levelStreets.length` (число улиц в раунде, 10) | Да |
| `errors` | `Answer[]` | `answers.filter(a => !a.isCorrect)` | Да |
| `date` | `string` | `new Date().toISOString()` | Да |
| `level` | `'easy' \| 'hard' \| null` | Уровень раунда, `null` для старых записей | Да |

**Валидация HistoryEntry:** не существует функции валидации для записей истории.

### Связи между сущностями

```
User (1) ──── (N) HistoryEntry
User (1) ──── (0..1) Round
Round (1) ──── (N) Answer
Answer ──(строковые названия)──> Street
```

- Один пользователь может иметь множество записей в истории.
- У пользователя в данный момент времени не более одного текущего раунда.
- Один раунд содержит от 0 до 5 ответов.
- Связь `Answer` со `Street` — через строковое равенство `wrong === Street.name` или `correct === Street.name`, без отдельного идентификатора.

---

## 4. Хранение данных

### Все ключи localStorage

| Ключ | Формат хранения | Тип | Назначение |
|------|----------------|-----|-----------|
| `mock_users` | JSON-объект | JSON | База зарегистрированных пользователей |
| `mock_current_user` | JSON-объект | JSON | Текущая сессия (ID пользователя) |
| `mock_migrated` | Plain string | Строка | Флаг однократной миграции (`'true'`) |
| `mock_current_<userId>` | JSON-объект | JSON | Прогресс текущего раунда |
| `mock_history_<userId>` | JSON-массив | JSON | История завершённых игр |

**Важно:** только `mock_migrated` хранится как plain string. Все остальные значения сериализуются через `JSON.stringify` и читаются через `JSON.parse`.

### Структура каждого ключа

#### `mock_users`

```json
{
  "users": [
    {
      "userId": "u_...",
      "email": "ivan@mail.ru",
      "password": "example_password",
      "createdAt": "2026-11-22T19:43:17.123Z"
    }
  ]
}
```

- Массив `users` содержит объекты User.
- Каждый объект User содержит `userId`, `email`, `password`, `createdAt`.

#### `mock_current_user`

```json
{
  "userId": "u_..."
}
```

- Содержит только ID пользователя для восстановления сессии.

#### `mock_migrated`

```
true
```

- Plain string `'true'`, не JSON.

#### `mock_current_<userId>`

```json
{
  "index": 2,
  "answers": [
    { "wrong": "Кронверкский проспект", "correct": "Кронверкский проспект", "isCorrect": true },
    { "wrong": "улица Мира", "correct": "Петрозаводская улица", "isCorrect": false }
  ],
  "roundId": "...",
  "resultSaved": false
}
```

- `index`: текущий индекс вопроса (0–4).
- `answers`: массив Answer за текущий раунд.
- `roundId`: ID текущего раунда.
- `resultSaved`: `false` во время игры, `true` после записи в историю.

#### `mock_history_<userId>`

```json
[
  {
    "roundId": "...",
    "score": 7,
    "total": 10,
    "errors": [
      { "wrong": "Газовая улица", "correct": "Кронверкский проспект", "isCorrect": false },
      { "wrong": "улица Мира", "correct": "Петрозаводская улица", "isCorrect": false }
    ],
    "date": "2026-11-22T19:43:17.123Z",
    "level": "easy"
  }
]
```

- Массив записей HistoryEntry.
- `score`: количество правильных ответов.
- `errors.length = total - score`.
- `errors`: массив только тех Answer, где `isCorrect === false`.
- `level`: уровень раунда (`'easy'` или `'hard'`), `null` для старых записей.

### Разделение по userId

Каждый пользователь имеет уникальные ключи для прогресса и истории:
- `mock_current_u_...` — прогресс конкретного пользователя.
- `mock_history_u_...` — история конкретного пользователя.

Разделение предотвращает пересечение данных между пользователями.

### Восстановление данных после перезагрузки

**Восстановление сессии** (AuthContext.jsx, useEffect, строка 56):
1. Читается `mock_current_user`.
2. Извлекается `userId`.
3. Проверяется существование пользователя в `mock_users`.
4. Если пользователь найден — `setCurrentUser(user)`, иначе `null`.

**Восстановление прогресса раунда** (Quiz.jsx, useEffect, строка 100):
1. Читается `mock_current_<userId>`.
2. Проверяется `isValidData()` — валидируются `index` и `answers` (каждый ответ: `wrong`, `correct`, `isCorrect`).
3. При повреждённых данных — ключ удаляется.
4. Поля восстанавливаются отдельно:
   - `index` → `setIndex(data.index)` — из localStorage
   - `answers` → `setAnswers(data.answers)` — из localStorage
   - `roundId` → `setRoundId(data.roundId || null)` — из localStorage
   - `resultSaved` не восстанавливается в state
5. `started` устанавливается в `true` принудительно.
6. `showResults` определяется по количеству ответов: `setShowResults(true)`, если `answers.length >= streets.length`.

---

## 5. Схема связей данных

```mermaid
erDiagram
    USER ||--o{ HISTORY_ENTRY : имеет
    USER ||--o| ROUND : содержит
    ROUND ||--o{ ANSWER : состоит_из
    USER {
        string userId PK
        string email
        string password
        string createdAt
    }
    STREET {
        string name
        Array<Coords> coords
    }
    ANSWER {
        string wrong "выбранный вариант"
        string correct "правильный вариант"
        boolean isCorrect
    }
    ROUND {
        number index
        Answer[] answers
        string roundId
        boolean resultSaved
    }
    HISTORY_ENTRY {
        string roundId
        number score
        number total
        Answer[] errors
        string date
    }

    note for ANSWER "связь со Street через строковое равенство: wrong === Street.name || correct === Street.name"
```

**Примечание:** Answer не содержит идентификатора улицы. Связь со Street осуществляется через строковое равенство `wrong === Street.name` или `correct === Street.name`. Отдельного поля-ссылки на Street в Answer нет.

---

## 6. Схема потока данных

```mermaid
sequenceDiagram
    participant U as Пользователь
    participant L as Login.jsx
    participant A as AuthContext.jsx
    participant Q as Quiz.jsx
    participant LS as localStorage

    U->>L: Вводит email, пароль
    L->>A: login(email, password)
    A->>LS: Проверка mock_users
    LS-->>A: Пользователь найден
    A->>LS: Запись mock_current_user
    A-->>L: Успех
    L-->>Q: Рендер <Quiz userId onLogout>

    U->>Q: Нажимает «Начать»
    Q->>Q: setStarted(true), setRoundId(generateRoundId())

    U->>Q: Выбирает ответ «Кронверкский проспект»
    Q->>Q: setSelected(name), setAnswers([...])
    Q->>LS: Автосохранение (useEffect)

    U->>Q: Нажимает «Далее» × 4
    Q->>Q: setIndex(i+1)

    U->>Q: Нажимает «Показать результат»
    Q->>Q: setShowResults(true)
    Q->>LS: Проверка resultSaved (1-я защита)
    alt resultSaved === false
        Q->>LS: Проверка roundId в истории (2-я защита)
        alt roundId не в истории
            Q->>Q: Вычисление score, errors
            Q->>LS: Запись в mock_history_<userId>
            Q->>LS: Обновление mock_current: resultSaved = true
        else roundId уже в истории
            Q->>Q: Пропуск записи
        end
    else resultSaved === true
        Q->>Q: Пропуск записи
    end

    Note over LS: Пользователь перезагружает страницу
    Q->>LS: Чтение mock_current_<userId>
    LS-->>Q: Данные прогресса
    Q->>Q: Восстановление index, answers, roundId
    Q->>Q: showResults по answers.length >= streets.length
```

---

## 7. Авторизация и ограничения

### Mock-авторизация

Авторизация реализуется через `AuthContext.jsx` и localStorage. Данные пользователей хранятся в ключе `mock_users` в виде массива объектов User. Пароли хранятся в открытом виде (`password: rawPassword`), механизм не предназначен для реальной защиты учётных записей.

**Регистрация** (AuthContext.jsx, register, строка 100):
1. Нормализация email (trim, lowercase).
2. Валидация email (regex), пароля (мин. 6 символов).
3. Проверка дубликата email в `mock_users`.
4. Генерация `userId`, создание объекта User с `createdAt`.
5. Запись в `mock_users`, установка сессии.

**Вход** (AuthContext.jsx, login, строка 81):
1. Нормализация email.
2. Проверка наличия пользователя в `mock_users`.
3. Проверка пароля (`user.password !== rawPassword`).
4. При успехе — запись сессии в `mock_current_user`.

**Выход** (AuthContext.jsx, logout, строка 169):
1. Удаление `mock_current_user` из localStorage.
2. `setCurrentUser(null)` — вызывает ререндер `AppContent`, показ Login.

### Ограничения авторизации

- Нет серверной авторизации, токенов, шифрования.
- Пароли хранятся в открытом виде.
- Сессия зависит от localStorage (удаление данных браузера сбрасывает авторизацию).
- При смене браузера или устройства сессия не переносится.
- Данные пользователя видны любому, кто имеет доступ к localStorage браузера.

---

## 8. Ограничения текущей реализации

### resultSaved и защита от повторной записи

`resultSaved` — это поле в localStorage (ключ `mock_current_<userId>`), а не поле React state. Оно устанавливается в `false` при автосохранении во время игры и переключается в `true` после записи результата в историю.

Защита от повторной записи работает на двух уровнях:
1. **Проверка `resultSaved` из localStorage** (Quiz.jsx, строка 138): если `current.resultSaved` — пропуск.
2. **Проверка `roundId` в истории** (Quiz.jsx, строки 126–128): если `roundId` уже есть в `mock_history_<userId>`, запись пропускается.

Если `resultSaved` отсутствует в localStorage (например, из-за повреждения данных), защита по `roundId` всё ещё предотвращает дублирование.

### Что НЕ сохраняется в localStorage

| Состояние | Компонент | Причина |
|-----------|----------|---------|
| `currentUser`, `error` | AuthContext | Восстанавливается из localStorage при монтировании |
| `isLoading` | AuthContext | Вычисляется при монтировании |
| `started` | Quiz | Принудительно `true` при восстановлении |
| `selected` | Quiz | Сбрасывается при `index` (useEffect) |
| `showResults` | Quiz | Вычисляется по `answers.length >= streets.length` |
| `isRestored` | Quiz | Флаг для контроля порядка useEffect |
| `currentUser` (состояние) | — | Не хранится, только ID в сессии |

### Другие ограничения

- `isValidData()` валидирует только структуру `mock_current_<userId>`. Записи истории не валидируются.
- `isValidData()` не проверяет `resultSaved` и `roundId` — они могут отсутствовать в восстановленных данных.
- Answer хранит названия улиц как строки, без отдельного ID. Связь со Street — только через строковое равенство.
- Данные улиц загружаются статически из `streets.js`, не могут быть изменены пользователем или через API.
- Mantine-компоненты не используются — подключены только CSS и MantineProvider.
- `streets.js` содержит 20 улиц (10 easy, 10 hard). В раунде используется `levelStreets = streets.filter(s => s.level === level)` — 10 улиц.

---

## 9. Скрипты конвертации

### `scripts/convert_geojson_v2.mjs`

Конвертирует `scripts/export.geojson` (Overpass Turbo GeoJSON) в `src/data/streets.js`.

**Процесс:**
1. Считывает GeoJSON, группирует Ways по `name`.
2. Конвертирует `[lon, lat] → [lat, lon]`.
3. Удаляет дубликаты геометрий.
4. Связывает connected Ways в непрерывные линии (chaining).
5. Округляет координаты до 5 знаков.
6. Генерирует `src/data/streets.js` с комментариями Way ID.

**Запуск:** `node scripts/convert_geojson_v2.mjs` (из корня проекта).

**Результат:** 20 улиц, 1753 точки, ~44 КБ.

### `scripts/export.geojson`

Исходная выгрузка из Overpass Turbo (11.12.2026). 315 Feature, 20 уникальных street names.

### Другие конвертеры

Старые скрипты (`convert_geojson.cjs`, `convert_geojson.mjs`, `convert_geojson.js`, `convert.ps1`) сохранены для обратной совместимости.

---

## 10. Карта исходного кода

### Ключевые файлы и функции

| Файл | Функция / Фрагмент | Назначение | Строки |
|------|-------------------|------------|--------|
| `src/main.jsx` | Точка входа | Импорт CSS, рендер `<App />` | 1–10 |
| `src/App.jsx` | `App()` | MantineProvider + AuthProvider | 42–48 |
| `src/App.jsx` | `AppContent()` | Переключение экранов, `onLogout={logout}` | 54–76 |
| `src/context/AuthContext.jsx` | `loadUser()` | Восстановление сессии из localStorage | 24–55 |
| `src/context/AuthContext.jsx` | `generateUserId()` | Генерация ID пользователя | 12–14 |
| `src/context/AuthContext.jsx` | `normalizeEmail()` | Нормализация email | 18–20 |
| `src/context/AuthContext.jsx` | `login()` | Вход, валидация, запись сессии | 81–107 |
| `src/context/AuthContext.jsx` | `register()` | Регистрация, валидация, запись в mock_users | 109–167 |
| `src/context/AuthContext.jsx` | `logout()` | Удаление сессии | 169–175 |
| `src/context/AuthContext.jsx` | `AuthProvider` | Контекст, cleanupOldKeys | 57–216 |
| `src/components/Login.jsx` | `Login()` | Форма входа/регистрации | 6–140 |
| `src/components/Quiz.jsx` | `generateRoundId()` | Генерация ID раунда | 19–21 |
| `src/components/Quiz.jsx` | `isValidData()` | Валидация восстановленных данных | 31–40 |
| `src/components/Quiz.jsx` | `handleStart()` | Старт раунда | 151–154 |
| `src/components/Quiz.jsx` | `handleSelect()` | Выбор ответа, создание Answer | 156–160 |
| `src/components/Quiz.jsx` | `handleNext()` | Переход к следующему вопросу | 162–165 |
| `src/components/Quiz.jsx` | `handleRestart()` | Полный сброс, удаление прогресса | 167–179 |
| `src/components/Quiz.jsx` | useEffect 1 | Сброс `selected` при `index` | 81–83 |
| `src/components/Quiz.jsx` | useEffect 2 | Восстановление прогресса | 86–108 |
| `src/components/Quiz.jsx` | useEffect 3 | Автосохранение прогресса | 110–123 |
| `src/components/Quiz.jsx` | useEffect 4 | Сохранение в историю | 125–150 |
| `src/components/QuizMap.jsx` | `QuizMap()` | Leaflet-карта с полилинией | 9–25 |
| `src/components/QuizMap.jsx` | `getCenter()` | Вычисление центра карты | 30–38 |
| `src/components/Results.jsx` | `Results()` | Экран результатов | 3–40 |
| `src/data/streets.js` | `streets` | Массив из 5 улиц | Весь файл |
