import { MantineProvider } from '@mantine/core';
import { useContext } from 'react';
import { AuthProvider, AuthContext } from './context/AuthContext';
import Quiz from './components/Quiz';
import Login from './components/Login';
import SupabaseError from './components/SupabaseError';
import { streets } from './data/streets';
import { validateStreets } from './data/validateStreets';
import { supabase } from './lib/supabase';

// Валидация данных при старте (не блокирует приложение)
const validation = validateStreets(streets);
if (!validation.valid) {
  console.error('Валидация улиц провалилась:', validation.errors);
}

// Дизайн-токены из DESIGN.md
const theme = {
  colors: {
    primary: ['#F0EEF7', '#E6E3F1', '#DCD9EB', '#D2CFE5', '#C8C5DF', '#BEBBD9', '#B4B1D3', '#A9A7CD', '#9F9DC7', '#9593C1'],
    secondary: ['#F0F4EC', '#E3EBDD', '#D5E1CE', '#C8D8BF', '#BBCFB0', '#AEC6A1', '#A1BC92', '#95B383', '#88AA74', '#7BA165'],
    tertiary: ['#FBF3EE', '#F5E6DD', '#EDD7CB', '#E5C8B9', '#DDB9A7', '#D5AA95', '#CD9B83', '#C58C71', '#BD7D5F', '#B56E4D'],
    neutral: ['#F7F5F2', '#F2EFE9', '#ECE9DF', '#E7E2D5', '#E1DBCB', '#DBD4C1', '#D5CDB7', '#CFC6AD', '#C9BFA3', '#C3B899'],
    surface: ['#FBF3E4', '#F9EFD9', '#F7EBCE', '#F5E7C3', '#F3E3B8', '#F1DFAD', '#EFE0A3', '#EDE099', '#EBE08F', '#E9E085'],
    error: ['#FBF3F0', '#F7E8E2', '#F3DDD4', '#F0D2C6', '#ECD7B8', '#E8CCAA', '#E5C19C', '#E1B68E', '#DEAB80', '#DAA072'],
    muted: ['#F6F2ED', '#EDE7DE', '#E4DBCF', '#DBD0C0', '#D2C4B2', '#C9B9A3', '#C0ADA5', '#B7A196', '#AEA688', '#A59A79'],
  },
  fontFamily: '"Bricolage Grotesque", "Arial Black", sans-serif',
  fontFamilyMonospace: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
  headingFontFamily: '"Bricolage Grotesque", "Arial Black", sans-serif',
  fontWeight: { xs: 400, sm: 600, md: 700, lg: 800 },
  headings: {
    fontFamily: '"Bricolage Grotesque", "Arial Black", sans-serif',
    fontWeight: '800',
  },
  fontSizes: { xs: 12, sm: 14, md: 16, lg: 18, xl: 28, '2xl': 40 },
  radius: { xs: '8px', sm: '8px', md: '16px', lg: '24px', xl: '9999px', default: '24px' },
  shadows: {
    xs: 'none',
    sm: 'none',
    md: 'none',
    lg: 'none',
    xl: 'none',
  },
  components: {
    Button: {
      defaultProps: {
        radius: 'full',
        variant: 'filled',
      },
    },
  },
};

export default function App() {
  return (
    <MantineProvider theme={theme}>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </MantineProvider>
  );
}

function AppContent() {
  const { currentUser, isLoading, logout } = useContext(AuthContext);

  // Supabase не подключён — показываем понятное сообщение
  if (!supabase) {
    return <SupabaseError />;
  }

  // Экран загрузки: ждём проверку сессии
  if (isLoading) {
    return (
      <div className="splash">
        <p className="splash__subtitle">Загрузка...</p>
      </div>
    );
  }

  // Авторизован — викторина, ключ сбрасывает состояние при смене пользователя
  if (currentUser) {
    return (
      <Quiz key={currentUser.userId} userId={currentUser.userId} onLogout={logout} />
    );
  }

  // Не авторизован — экран входа
  return <Login />;
}
