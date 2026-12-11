import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { AuthProvider, AuthContext } from '../context/AuthContext';

function renderAuth() {
  return renderHook(() => React.useContext(AuthContext), {
    wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
  });
}

beforeEach(() => {
  localStorage.clear();
});

describe('AuthContext — login/register', () => {
  it('login with wrong password returns error', async () => {
    // First register a user
    const { result } = renderAuth();
    await act(async () => {
      result.current.register('test@example.com', 'pass123');
    });

    // Then try wrong password
    await act(async () => {
      result.current.login('test@example.com', 'wrongpass');
    });

    expect(result.current.error).toBe('Неверный пароль');
  });

  it('login with nonexistent email returns error', async () => {
    const { result } = renderAuth();

    await act(async () => {
      result.current.login('nobody@example.com', 'pass123');
    });

    expect(result.current.error).toBe('Пользователь не найден');
  });

  it('register with duplicate email does not create user', async () => {
    const { result } = renderAuth();

    // Register first user
    await act(async () => {
      result.current.register('dup@example.com', 'pass123');
    });

    // Try register same email again
    await act(async () => {
      result.current.register('dup@example.com', 'otherpass');
    });

    expect(result.current.error).toBe('Этот email уже используется');

    // Verify only one user exists
    const usersRaw = localStorage.getItem('mock_users');
    const usersData = JSON.parse(usersRaw);
    expect(usersData.users).toHaveLength(1);
  });

  it('register with short password returns error', async () => {
    const { result } = renderAuth();

    await act(async () => {
      result.current.register('short@example.com', 'abc');
    });

    expect(result.current.error).toBe('Пароль должен быть не менее 6 символов');
  });
});
