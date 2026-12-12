import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/**
 * Проверяет, что переменные окружения заданы.
 * Если нет — возвращает null и показывает предупреждение.
 */
function createSafeClient() {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    const msg =
      'Переменные окружения VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY не заданы.\n' +
      'Скопируйте .env.example в .env.local и подставьте значения из Supabase Dashboard.';
    console.error(msg);
    return null;
  }

  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
}

/**
 * Созданный клиент Supabase.
 * Если переменные не заданы — возвращает null.
 */
export const supabase = createSafeClient();
