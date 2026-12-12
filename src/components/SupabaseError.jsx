import './SupabaseError.css';

export default function SupabaseError() {
  return (
    <div className="supabase-error">
      <div className="supabase-error__content">
        <h2 className="supabase-error__title">Supabase не подключён</h2>
        <p className="supabase-error__text">
          Не найдены переменные окружения <code>VITE_SUPABASE_URL</code> и{' '}
          <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>.
        </p>
        <p className="supabase-error__text">
          Скопируйте <code>.env.example</code> в <code>.env.local</code> и подставьте значения из{' '}
          <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">
            Supabase Dashboard
          </a>
          .
        </p>
      </div>
    </div>
  );
}
