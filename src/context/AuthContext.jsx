import { createContext, useState, useEffect, useCallback } from 'react';

// Ключи localStorage
const KEYS = {
  USERS: 'mock_users',
  SESSION: 'mock_current_user',
  MIGRATED: 'mock_migrated',
};

export const AuthContext = createContext(null);

/** Генерирует уникальный ID пользователя. */
export function generateUserId() {
  return 'u_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** Нормализует email: удаляет пробелы по краям, приводит к нижнему регистру. */
export function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

/** Восстанавливает сессию из localStorage и проверяет актуальность данных. */
function loadUser() {
  try {
    const sessionRaw = localStorage.getItem(KEYS.SESSION);
    if (!sessionRaw) return null;

    const session = JSON.parse(sessionRaw);
    if (!session || !session.userId) return null;

    const usersRaw = localStorage.getItem(KEYS.USERS);
    if (!usersRaw) return null;

    const usersData = JSON.parse(usersRaw);
    if (!usersData || !Array.isArray(usersData.users)) return null;

    const realUser = usersData.users.find((u) => u.userId === session.userId);
    if (!realUser) return null;

    return { userId: realUser.userId, email: realUser.email };
  } catch (e) {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Восстановление сессии при монтировании
  useEffect(() => {
    const user = loadUser();
    setCurrentUser(user);
    setIsLoading(false);
  }, []);

  // Очистка старых ключей (однократно по флагу mock_migrated)
  const cleanupOldKeys = useCallback(() => {
    try {
      // Если флаг уже установлен — миграция завершена
      if (localStorage.getItem(KEYS.MIGRATED)) return;

      localStorage.removeItem('quiz_history');
      localStorage.removeItem('quiz_current');
      localStorage.setItem(KEYS.MIGRATED, 'true');
    } catch (e) {
      // Игнорируем ошибки localStorage
    }
  }, []);

  const login = useCallback((rawEmail, rawPassword) => {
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
      const usersRaw = localStorage.getItem(KEYS.USERS);
      const usersData = JSON.parse(usersRaw || '{"users":[]}');

      // Проверка структуры mock_users
      if (!usersData || typeof usersData !== 'object') {
        setError('Повреждены данные пользователей');
        return { success: false };
      }
      if (!Array.isArray(usersData.users)) {
        setError('Повреждены данные пользователей');
        return { success: false };
      }

      const user = usersData.users.find((u) => u.email === email);

      if (!user) {
        setError('Пользователь не найден');
        return { success: false };
      }

      if (user.password !== rawPassword) {
        setError('Неверный пароль');
        return { success: false };
      }

      // Успешный вход
      localStorage.setItem(KEYS.SESSION, JSON.stringify({ userId: user.userId }));
      setCurrentUser({ userId: user.userId, email: user.email });
      cleanupOldKeys();
      return { success: true };
    } catch (e) {
      setError('Ошибка входа');
      return { success: false };
    }
  }, [cleanupOldKeys]);

  const register = useCallback((rawEmail, rawPassword) => {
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
      const usersRaw = localStorage.getItem(KEYS.USERS);
      const usersData = JSON.parse(usersRaw || '{"users":[]}');

      // Проверка структуры mock_users
      if (!usersData || typeof usersData !== 'object') {
        setError('Повреждены данные пользователей');
        return { success: false };
      }
      if (!Array.isArray(usersData.users)) {
        setError('Повреждены данные пользователей');
        return { success: false };
      }

      const exists = usersData.users.some((u) => u.email === email);
      if (exists) {
        setError('Этот email уже используется');
        return { success: false };
      }

      const userId = generateUserId();
      const newUser = {
        userId,
        email,
        password: rawPassword,
        createdAt: new Date().toISOString(),
      };

      usersData.users.push(newUser);
      localStorage.setItem(KEYS.USERS, JSON.stringify(usersData));

      localStorage.setItem(KEYS.SESSION, JSON.stringify({ userId }));
      setCurrentUser({ userId, email });
      cleanupOldKeys();
      return { success: true };
    } catch (e) {
      setError('Ошибка регистрации');
      return { success: false };
    }
  }, [cleanupOldKeys]);

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(KEYS.SESSION);
    } catch (e) {
      // Игнорируем
    }
    setCurrentUser(null);
    setError(null);
  }, []);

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
