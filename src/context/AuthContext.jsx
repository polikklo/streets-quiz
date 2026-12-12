import { createContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

// Ключи localStorage для прогресса (не для авторизации!)
const PROGRESS_KEYS = {
  CURRENT: (userId) => `mock_current_${userId}`,
  HISTORY: (userId) => `mock_history_${userId}`,
  MIGRATED: 'mock_migrated',
};

// Старые ключи, которые нужно удалять при входе
const OLD_KEYS = ['mock_users', 'mock_current_user'];

export const AuthContext = createContext(null);

/** Переводит ошибки Supabase Auth на русский. */
export function translateSupabaseError(rawMessage) {
  if (!rawMessage) return 'Произошла неизвестная ошибка';

  const lower = rawMessage.toLowerCase();

  if (lower.includes('invalid login credentials') || lower.includes('invalid login')) {
    return 'Неверный email или пароль';
  }
  if (lower.includes('user not found') || lower.includes('email not registered')) {
    return 'Пользователь не найден';
  }
  if (lower.includes('email already registered') || lower.includes('user already exists')) {
    return 'Этот email уже используется';
  }
  if (lower.includes('password') && lower.includes('less than')) {
    return 'Пароль должен быть не менее 6 символов';
  }
  if (lower.includes('weak')) {
    return 'Пароль слишком слабый';
  }
  if (lower.includes('rate limit')) {
    return 'Слишком много попыток. Повторите через несколько минут';
  }
  if (lower.includes('validation failed')) {
    return 'Некорректный email';
  }

  return rawMessage;
}

/** Нормализует email: удаляет пробелы по краям, приводит к нижнему регистру. */
export function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Очистка старых ключей (однократно по флагу mock_migrated)
  const cleanupOldKeys = useCallback(() => {
    try {
      if (localStorage.getItem(PROGRESS_KEYS.MIGRATED)) return;

      OLD_KEYS.forEach((key) => localStorage.removeItem(key));
      localStorage.setItem(PROGRESS_KEYS.MIGRATED, 'true');
    } catch (e) {
      // Игнорируем ошибки localStorage
    }
  }, []);

  // Восстановление сессии при монтировании
  useEffect(() => {
    let unsubscribed = false;

    // Получаем текущую сессию
    const restoreSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();

        if (unsubscribed) return;

        if (error || !data.session) {
          setCurrentUser(null);
          setIsLoading(false);
          return;
        }

        const user = data.session.user;
        setCurrentUser({ userId: user.id, email: user.email });
        setIsLoading(false);
      } catch (e) {
        if (!unsubscribed) {
          setCurrentUser(null);
          setIsLoading(false);
        }
      }
    };

    restoreSession();

    // Подписка на изменения аутентификации
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (unsubscribed) return;

      if (event === 'SIGNED_OUT' || !session) {
        setCurrentUser(null);
        return;
      }

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        const user = session.user;
        setCurrentUser({ userId: user.id, email: user.email });
      }
    });

    return () => {
      unsubscribed = true;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const login = useCallback(async (rawEmail, rawPassword) => {
    setError(null);

    const email = normalizeEmail(rawEmail);

    if (!email) {
      setError('Введите email');
      return { success: false };
    }
    if (!rawPassword) {
      setError('Введите пароль');
      return { success: false };
    }
    if (rawPassword.length < 6) {
      setError('Пароль должен быть не менее 6 символов');
      return { success: false };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: rawPassword,
      });

      if (error) {
        const msg = translateSupabaseError(error.message);
        setError(msg);
        return { success: false };
      }

      if (!data?.session?.user) {
        setError('Не удалось войти');
        return { success: false };
      }

      setCurrentUser({ userId: data.session.user.id, email: data.session.user.email });
      cleanupOldKeys();
      return { success: true };
    } catch (e) {
      setError('Ошибка входа');
      return { success: false };
    }
  }, [cleanupOldKeys]);

  const register = useCallback(async (rawEmail, rawPassword) => {
    setError(null);

    const email = normalizeEmail(rawEmail);

    if (!email) {
      setError('Введите email');
      return { success: false };
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setError('Введите корректный email');
      return { success: false };
    }
    if (!rawPassword) {
      setError('Введите пароль');
      return { success: false };
    }
    if (rawPassword.length < 6) {
      setError('Пароль должен быть не менее 6 символов');
      return { success: false };
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: rawPassword,
      });

      if (error) {
        const msg = translateSupabaseError(error.message);
        setError(msg);
        return { success: false };
      }

      // Без confirm email → сессия возвращается сразу
      if (!data?.session?.user) {
        setError('Не удалось зарегистрироваться');
        return { success: false };
      }

      setCurrentUser({ userId: data.session.user.id, email: data.session.user.email });
      cleanupOldKeys();
      return { success: true };
    } catch (e) {
      setError('Ошибка регистрации');
      return { success: false };
    }
  }, [cleanupOldKeys]);

  const logout = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch (e) {
      // Игнорируем
    }
    cleanupOldKeys();
    setCurrentUser(null);
    setError(null);
  }, [cleanupOldKeys]);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        error,
        isLoading,
        login,
        register,
        logout,
        cleanupOldKeys,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
