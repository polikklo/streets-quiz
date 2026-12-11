import { useState, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import './Login.css';

export default function Login() {
  const { login, register, error: contextError } = useContext(AuthContext);

  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (isRegister) {
      if (!email) {
        setError('Введите email');
        return;
      }
      const emailRegex = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
      if (!emailRegex.test(email)) {
        setError('Введите корректный email');
        return;
      }
      if (!password) {
        setError('Введите пароль');
        return;
      }
      if (password.length < 6) {
        setError('Пароль должен быть не менее 6 символов');
        return;
      }
      if (password !== confirmPassword) {
        setError('Пароли не совпадают');
        return;
      }
      register(email, password);
    } else {
      if (!email) {
        setError('Введите email');
        return;
      }
      if (!password) {
        setError('Введите пароль');
        return;
      }
      login(email, password);
    }
  };

  const switchMode = () => {
    setIsRegister(!isRegister);
    setError('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="login">
      <div className="login__content">
        <h1 className="login__title">Петроградский знаток</h1>
        <p className="login__subtitle">
          {isRegister ? 'Регистрация для продолжения' : 'Войдите, чтобы продолжить'}
        </p>

        <form className="login__form" onSubmit={handleSubmit}>
          <label className="login__label" htmlFor="email">Email</label>
          <input
            id="email"
            className="login__input"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError('');
            }}
            placeholder="example@mail.ru"
            autoComplete="email"
          />

          <label className="login__label" htmlFor="password">Пароль</label>
          <input
            id="password"
            className="login__input"
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError('');
            }}
            placeholder="Введите пароль"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
          />

          {isRegister && (
            <>
              <label className="login__label" htmlFor="confirm">Подтвердите пароль</label>
              <input
                id="confirm"
                className="login__input"
                type="password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setError('');
                }}
                placeholder="Повторите пароль"
                autoComplete="new-password"
              />
            </>
          )}

          {(error || contextError) && (
            <p className="login__error">
              {error || contextError}
            </p>
          )}

          <button className="login__btn" type="submit">
            {isRegister ? 'Зарегистрироваться' : 'Войти'}
          </button>
        </form>

        <button
          className="login__switch"
          type="button"
          onClick={switchMode}
        >
          {isRegister ? '← На вход' : 'Регистрация'}
        </button>
      </div>
    </div>
  );
}
