import { supabase } from './supabase';

const UNIQUE_VIOLATION_CODE = '23505';

/**
 * Сохраняет завершённый раунд в таблицу rounds.
 *
 * @param {object} params
 * @param {string} params.userId    — user_id из currentUser.userId
 * @param {string} params.roundId   — уникальный ID раунда
 * @param {number} params.score     — количество правильных ответов
 * @param {number} params.total     — число вопросов в раунде
 * @param {Array}  params.errors    — массив ошибок [{ wrong, correct, isCorrect }]
 * @param {string|null} params.level — уровень: 'easy', 'hard' или null
 *
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export async function saveRound({ userId, roundId, score, total, errors, level }) {
  if (!supabase) {
    return { ok: false, error: 'Supabase не подключён' };
  }

  const { error } = await supabase.from('rounds').insert({
    user_id: userId,
    round_id: roundId,
    score,
    total,
    errors,
    level,
  });

  if (!error) {
    return { ok: true };
  }

  // Ошибка уникальности — раунд уже записан, считаем это успехом
  if (error.code === UNIQUE_VIOLATION_CODE) {
    return { ok: true };
  }

  console.error('Сохранение раунда:', error);
  return { ok: false, error: 'Не удалось сохранить результат' };
}
