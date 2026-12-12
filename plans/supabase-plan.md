# План подключения Supabase — «Петроградский знаток»

**Версия:** 2 · 12.12.2026
**Технологии:** React 19 + Vite 8 + Supabase Auth + Supabase Postgres

---

## 0. Как сейчас устроены вход и хранение

### Вход (Login → AuthContext)

1. `Login.jsx` — форма с email + пароль (регистрация с подтверждением пароля).
2. `AuthProvider` в `AuthContext.jsx` — `register()` пишет пользователя в `localStorage` → ключ `mock_users` (`{ users: [{ userId, email, password, createdAt }] }`), `login()` ищет по email, сравнивает `password` в plaintext, записывает сессию в `mock_current_user` (`{ userId }`).
3. `AppContent` в `App.jsx` — если `currentUser` из контекста не null → `<Quiz />`, иначе → `<Login />`.

### Хранение данных

| localStorage-ключ | Содержимое | Что сохраняет |
|---|---|---|
| `mock_users` | `{ users: [...] }` | База пользователей (email, plaintext-пароль) |
| `mock_current_user` | `{ userId }` | Текущая сессия |
| `mock_current_<userId>` | `{ index, answers, roundId, resultSaved }` | Прогресс незавершённого раунда (автосохранение) |
| `mock_history_<userId>` | `[ { roundId, score, total, errors, date } ]` | История завершённых раундов |

Прогресс и история **не уходят на сервер** — всё локально.

---

## 1. Какие данные нужны на сервере и права доступа

В базе — только история раундов. Улицы остаются в коде, прогресс незавершённого раунда остаётся в localStorage.

### Таблица `rounds`

| Столбец | Тип | Описание |
|---|---|---|
| `id` | `uuid` (PK, default gen_random_uuid()) | Уникальный идентификатор записи |
| `user_id` | `uuid` (FK → auth.users.id, NOT NULL) | Ссылка на аутентифицированного пользователя |
| `round_id` | `text` (NOT NULL) | Client-generated ID (из `generateRoundId()`) — для защиты от дубликатов |
| `score` | `int2` (NOT NULL) | Количество правильных ответов |
| `total` | `int2` (NOT NULL) | Общее число улиц в раунде |
| `errors` | `jsonb` (NOT NULL) | Массив ошибок: `[{ wrong, correct, isCorrect }]` |
| `level` | `text` | Уровень: `'easy'` или `'hard'`, null на начальном этапе |
| `created_at` | `timestamptz` (default now()) | Время завершения |

### Права чтения / записи

| Группа данных | Кто читает | Кто меняет | Где хранится |
|---|---|---|---|
| **История раундов (`rounds`)** | Владелец раунда (свой `user_id`) | Владелец раунда (INSERT) | Supabase (Postgres) |
| **Прогресс раунда** | Только браузер этого пользователя | Только браузер этого пользователя | localStorage |
| **Учётные записи (email/пароль)** | Supabase Auth | Supabase Auth | Supabase (auth.users) |
| **Данные улиц (`streets.js`)** | Любой посетитель (статика) | Никто (жёстко в коде) | Фронтенд-код |

> **Почему только INSERT?** Дубликат не проверять отдельным SELECT, а игнорировать ошибку уникальности. RLS-policy разрешат всем авторизованным пользователям только `INSERT` в `rounds`. Чтение истории с сервера — на будущее.

---

## 2. Схема входа

### Метод: Supabase Auth (Email + Password)

Статический сайт без бэкенда → используем **Supabase JS-клиент** из браузера напрямую.

```
Пользователь вводит email + пароль
         ↓
   Login.jsx вызывает authSupabase.login(email, password)
         ↓
   Supabase Auth (HTTPS) → проверяет credentials
         ↓
   Успех → возвращается session (access_token, refresh_token)
         ↓
   Quiz.jsx теперь пишет раунды через supabase.from('rounds').insert()
```

**anon key:** На статическом сайте используем `anon` ключ. RLS-политики гарантируют, что пользователь не выйдет за пределы своих данных.

---

## 3. Что нужно настроить в Supabase (шаги для пользователя)

### 3.1 Создание проекта

1. Зайти на [supabase.com](https://supabase.com) → **New Project**.
2. Выбрать регион: **Western Europe**.
3. Запомнить: **Project URL** и **anon/public key**.

### 3.2 Создание таблицы

В **SQL Editor** выполнить:

```sql
-- Таблица раундов
create table rounds (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  round_id text not null,
  score smallint not null,
  total smallint not null,
  errors jsonb not null,
  level text,
  created_at timestamptz default now()
);

-- Индекс для защиты от дубликатов round_id у пользователя
create unique index rounds_user_round_id_idx on rounds (user_id, round_id);

-- RLS
alter table rounds enable row level security;

-- Policy: INSERT для авторизованных
create policy "users_can_insert_own_round"
  on rounds for insert
  to authenticated
  with check (auth.uid() = user_id);

-- Policy: SELECT для владельца (для будущего отображения истории)
create policy "users_can_read_own_rounds"
  on rounds for select
  to authenticated
  using (auth.uid() = user_id);
```

### 3.3 Email configuration

В **Authentication → Providers → Email**:
- [x] Enabled
- [ ] Confirm email — **выключено**

### 3.4 Что вы получите

- `SUPABASE_URL` — Project URL (например, `https://xxxxx.supabase.co`).
- `SUPABASE_ANON_KEY` — key из **Settings → API → anon public**.

### 3.5 Тестовые аккаунты

Создаются в **Supabase Dashboard → Authentication → Users → Add user**. Не через SQL.

---

## 4. Что изменится в коде

### 4.1 Новые зависимости

- `@supabase/supabase-js`

### 4.2 Файлы, которые будут созданы

| Файл | Назначение |
|---|---|
| `.env.local` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |
| `.env.example` | Шаблон с названиями переменных |
| `src/lib/supabase.js` | Созданный Supabase client + проверка переменных |

### 4.3 Файлы, которые будут изменены

| Файл | Что меняется |
|---|---|
| `src/context/AuthContext.jsx` | Полностью переписан: login/register/logout через Supabase Auth, localStorage только для прогресса |

### 4.4 Файлы, которые НЕ будут изменены

| Файл | Почему |
|---|---|
| `src/components/Login.jsx` | Та же форма, те же поля, те же CSS, валидация на русском остаётся |
| `src/components/Results.jsx` | Тот же UI, тот же интерфейс props |
| `src/components/QuizMap.jsx` | Без изменений |
| `src/components/Quiz.jsx` | Без изменений на этом этапе |
| `src/data/streets.js` | Без изменений |
| `src/data/validateStreets.js` | `validateStreets(streets)` в `App.jsx` остаётся |
| `cleanupOldKeys()` | Остаётся в `AuthContext` — удаляет `mock_users` и `mock_current_user` из localStorage |
| Прогресс localStorage (`mock_current_<userId>`) | `currentKey`, `isValidData`, автосохранение — всё без изменений |

### 4.5 Детали переписанного AuthContext

**`currentUser` остаётся** `{ userId, email }` — не объект Supabase Auth.

**Используем:** `getSession()` при старте + `onAuthStateChange()` для подписки.

**Добавлено:** состояние загрузки для предотвращения мигания экрана входа при восстановлении сессии.

```jsx
// Login/register — вызываем Supabase Auth, ошибки переводим на русский
const login = async (rawEmail, rawPassword) => {
  setError(null);
  const email = normalizeEmail(rawEmail);

  // Валидация на русском остаётся в Login.jsx
  // Supabase errors переводим:
  // 'Invalid login credentials' → 'Неверный email или пароль'
  // 'User not found' → 'Пользователь не найден'
  // etc.

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: rawPassword,
  });

  if (error) {
    const msg = translateSupabaseError(error.message);
    setError(msg);
    return { success: false };
  }

  setCurrentUser({ userId: data.user.id, email: data.user.email });
  cleanupOldKeys();
  return { success: true };
};

const register = async (rawEmail, rawPassword) => {
  setError(null);
  const email = normalizeEmail(rawEmail);

  const { data, error } = await supabase.auth.signUp({
    email,
    password: rawPassword,
  });

  if (error) {
    const msg = translateSupabaseError(error.message);
    setError(msg);
    return { success: false };
  }

  // Без confirm email → сразу авторизация
  setCurrentUser({ userId: data.user.id, email: data.user.email });
  cleanupOldKeys();
  return { success: true };
};

const logout = async () => {
  await supabase.auth.signOut();
  cleanupOldKeys();
  setCurrentUser(null);
  setError(null);
};
```

**`isLoading`** — при монтировании вызываем `getSession()`, пока не вернулось — `isLoading = true`. Это предотвращает мигание экрана входа при восстановлении сессии.

---

## 5. Где в приложении читается и показывается история → переход на Supabase

### Сейчас

История читается из `localStorage.getItem(historyKey(userId))` внутри `Quiz.jsx` (useEffect сохранения) и **нигде не отображается** — в текущей версии нет экрана истории. Результаты видны только сразу после завершения раунда (компонент `Results.jsx`).

### Будущее (не на этом этапе)

**Фаза 2 (следующая):** Добавить экран `/history` (или модальный оверлей в `Results.jsx`), который:
1. Делает `supabase.from('rounds').select('*').eq('user_id', user.id).order('created_at', { ascending: false })`.
2. Показывает список прошедших раундов со счётом и датой.
3. localStorage `mock_history_<userId>` заменяется на серверные данные.

> На этом этапе **код для чтения истории с сервера не пишется** — только запись. Но таблица создаётся с RLS SELECT policy, чтобы фаза 2 заняла минимум времени.

---

## 6. Тесты: AuthContext и Results

### 6.1 AuthContext.test.jsx — перепись с моком Supabase

**Подход:** мокнем `@supabase/supabase-js` на уровне модуля.

```jsx
// src/__tests__/mocks/supabase.js
import { vi } from 'vitest';

const mockSignIn = vi.fn();
const mockSignUp = vi.fn();
const mockSignOut = vi.fn();

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      signInWithPassword: mockSignIn,
      signUp: mockSignUp,
      signOut: mockSignOut,
    },
    from: () => ({
      insert: vi.fn(),
      select: vi.fn(),
    }),
  }),
}));
```

**Пересмотренные тесты:**

| Старый тест | Что меняется |
|---|---|
| `login with wrong password` | mockSignIn возвращает `{ data: null, error: { message: 'Invalid login credentials' } }` |
| `login with nonexistent email` | mockSignIn возвращает `{ data: null, error: { message: ... } }` |
| `register with duplicate email` | mockSignUp возвращает ошибку дубликата |
| `register with short password` | mockSignUp возвращает ошибку валидации |
| ~~register creates user in mock_users~~ | **Удалить** — теперь пользователи в Supabase |
| ~~duplicate email in mock_users~~ | **Удалить** — проверит Supabase |

**Добавить новые тесты:**
- `login success → setCurrentUser called with { userId, email }`
- `register success → setCurrentUser called`
- `logout → calls signOut and cleanupOldKeys`
- `login network error → shows error message`

### 6.2 Results.test.jsx

**Без изменений.** `Results.jsx` не работает с данными — только props.

### 6.3 validateStreets.test.js

**Без изменений.**

---

## 7. GitHub Actions: переменные окружения и Settings репозитория

### 7.1 workflow (создаём .github/workflows/deploy.yml)

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 22

      - run: npm ci

      - name: Test
        run: npm test

      - name: Build
        env:
          VITE_SUPABASE_URL: ${{ vars.VITE_SUPABASE_URL }}
          VITE_SUPABASE_PUBLISHABLE_KEY: ${{ vars.VITE_SUPABASE_PUBLISHABLE_KEY }}
        run: npm run build

      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/deploy-pages@v4
```

### 7.2 Repository Variables (Settings → Actions)

| Name | Value |
|---|---|
| `VITE_SUPABASE_URL` | `https://xxxxx.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `eyJhbGc...` |

### 7.3 .github/pages-config (если нужен base path)

Если репозиторий именованный (не `<username>.github.io`), нужен `base` в `vite.config.js`:

```js
// vite.config.js — проверить/добавить
export default defineConfig({
  base: '/streets-quiz/',  // имя репозитория
  plugins: [react()],
});
```

---

## 8. Playwright smoke-тест с тестовым аккаунтом

### 8.1 Тестовый аккаунт

Создаётся в **Supabase Dashboard → Authentication → Users → Add user**.

### 8.2 Пример smoke-теста (future)

```typescript
// tests/smoke.spec.ts
import { test, expect } from '@playwright/test';

test('вход и прохождение раунда', async ({ page }) => {
  await page.goto(process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:5173/streets-quiz/');

  // Вход (не регистрация)
  await page.fill('input[type="email"]', process.env.TEST_EMAIL);
  await page.fill('input[type="password"]', process.env.TEST_PASSWORD);
  await page.click('button:has-text("Войти")');

  // Викторина
  await page.click('button:has-text("Начать")');
  await page.click('.quiz__option'); // любой ответ
  await page.click('button:has-text("Далее")');
  await expect(page.locator('.results__title')).toBeVisible();
});
```

### 8.3 Переменные для Playwright

```typescript
// playwright.config.ts
export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:5173/streets-quiz',
  },
});
```

---

## 9. Какие документы обновить

| Документ | Что обновить |
|---|---|
| **PRD.md** | Раздел 4.1: отметить "Реальная авторизация (Supabase)" как текущий этап. Раздел 6.2: добавить Supabase. Раздел 9: обновить статусы |
| **ARCHITECTURE.md** | Добавить раздел "Хранение на сервере": таблица `rounds`, RLS-политики. Обновить схему хранения. Обновить схему потока данных (добавить Supabase) |
| **README.md** | Добавить разделы "Supabase setup", ".env переменные", "Deployment" |
| **PLAN.md** | Добавить новую фазу "Подключение Supabase" с подзадачами |
| **AGENTS.md** | Обновить, если содержит инструкции для следующих сессий |

---

## 10. Порядок внедрения (шаги, каждый после разрешения)

### ✅ Шаг 1: `.env.local` + Supabase client (выполняется)
Создаю `.env.local`, `.env.example`, `src/lib/supabase.js`. Вы подставляете свои значения в `.env.local`.

### ✅ Шаг 2: Переписываю `AuthContext.jsx` (выполняется)
Login/register/logout через Supabase Auth. localStorage только для прогресса. `cleanupOldKeys` остаётся. `currentUser` = `{ userId, email }`. `getSession` + `onAuthStateChange`.

### ⏳ Шаг 3: Обновляю `Login.jsx` (минимально)
Убираю дублирующую валидацию email/пароля (Supabase вернёт ошибку), оставляю UI. Форма вызывает `auth.login` / `auth.register`. Ошибки Supabase переводятся на русский в AuthContext.

### ⏳ Шаг 4: Обновляю `Quiz.jsx` — сохранение истории
Заменяю `localStorage.setItem(historyKey(...))` на `supabase.from('rounds').insert()`.
- `total` = число вопросов раунда, не `streets.length`.
- `level` = `null`.
- При ошибке: показываем «Результат не сохранён» + кнопка «Повторить».
- Прогресс и `resultSaved` не очищаем до успеха.
- Дубля истории в localStorage нет (прогресс остаётся, можно повторить при следующей загрузке).
- Позже: добавить на экран результатов список последних раундов из Supabase.

### ⏳ Шаг 5: Обновляю тесты
- `AuthContext.test.jsx` — мок Supabase client.
- `Results.test.jsx` — без изменений.
- Создаю `src/__tests__/mocks/supabase.js`.

### ⏳ Шаг 6: GitHub Actions + .env
Создаю `.github/workflows/deploy.yml`, `.env.example`, обновляю `vite.config.js` (base path). Вы добавляете переменные в Repository Variables. В workflow: `npm test` + запуск на pull request.

### ⏳ Шаг 7: Playwright smoke-тест
Устанавливаю Playwright, создаю тест с тестовым аккаунтом (вход, не регистрация). Данные из переменных окружения.

### ⏳ Шаг 8: Обновление документов
PRD.md, ARCHITECTURE.md, README.md, PLAN.md.

---

## 11. Будущие поправки (запомнить)

- В `insert` для `rounds`: `total` равен числу вопросов раунда, а не `streets.length`.
- `level` пока `null`.
- При ошибке записи показываем «Результат не сохранён» и кнопку «Повторить».
- Прогресс и `resultSaved` не очищаем до успеха сервера.
- Дубля истории в localStorage нет (прогресс остаётся в localStorage, можно повторить при следующей загрузке).
- Позже: добавить на экран результатов список последних раундов из Supabase.
- В workflow: переменные из Repository Variables, добавить `npm test` и запуск на pull request.
- Smoke-тест: берёт адрес и данные тестового аккаунта из переменных, входит, а не регистрируется.

---

*Документ создан 12.12.2026. GigaCode / User.*
