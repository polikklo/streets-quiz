import React from 'react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      })),
    },
  },
}));

import { supabase } from '../lib/supabase';
import { AuthProvider, AuthContext } from '../context/AuthContext';

const { signInWithPassword, signUp, signOut, getSession } = supabase.auth;

function renderAuth() {
  return renderHook(() => React.useContext(AuthContext), {
    wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
  });
}

function flushEffects() {
  return act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  getSession.mockResolvedValue({ data: { session: null }, error: null });
});

describe('AuthContext — login/register (Supabase)', () => {
  it('login with wrong password returns error', async () => {
    signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: { message: 'Invalid login credentials' },
    });
    const { result } = renderAuth();
    await flushEffects();
    await act(async () => {
      await result.current.login('test@example.com', 'wrongpass');
    });
    expect(result.current.error).toBe('Неверный email или пароль');
    expect(result.current.currentUser).toBe(null);
  });

  it('login with nonexistent email returns error', async () => {
    signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: { message: 'Invalid login credentials' },
    });
    const { result } = renderAuth();
    await flushEffects();
    await act(async () => {
      await result.current.login('nobody@example.com', 'pass123');
    });
    expect(result.current.error).toBeTruthy();
    expect(result.current.currentUser).toBe(null);
  });

  it('register with duplicate email returns error', async () => {
    signUp.mockResolvedValue({
      data: { session: null },
      error: { message: 'User already registered' },
    });
    const { result } = renderAuth();
    await flushEffects();
    await act(async () => {
      await result.current.register('dup@example.com', 'pass123');
    });
    expect(result.current.error).toBeTruthy();
    expect(result.current.currentUser).toBe(null);
  });

  it('successful login updates currentUser', async () => {
    const mockUser = { id: 'u_test', email: 'test@example.com' };
    signInWithPassword.mockResolvedValue({
      data: { session: { user: mockUser }, user: mockUser },
      error: null,
    });
    const { result } = renderAuth();
    await flushEffects();
    await act(async () => {
      await result.current.login('test@example.com', 'pass123');
    });
    expect(result.current.currentUser).toEqual({
      userId: 'u_test',
      email: 'test@example.com',
    });
  });

  it('successful registration updates currentUser', async () => {
    const mockUser = { id: 'u_test', email: 'test@example.com' };
    signUp.mockResolvedValue({
      data: { session: { user: mockUser }, user: mockUser },
      error: null,
    });
    const { result } = renderAuth();
    await flushEffects();
    await act(async () => {
      await result.current.register('test@example.com', 'pass123');
    });
    expect(result.current.currentUser).toEqual({
      userId: 'u_test',
      email: 'test@example.com',
    });
  });

  it('logout clears currentUser', async () => {
    const mockUser = { id: 'u_test', email: 'test@example.com' };
    signInWithPassword.mockResolvedValue({
      data: { session: { user: mockUser }, user: mockUser },
      error: null,
    });
    signOut.mockResolvedValue({ error: null });
    const { result } = renderAuth();
    await flushEffects();
    await act(async () => {
      await result.current.login('test@example.com', 'pass123');
    });
    expect(result.current.currentUser).not.toBe(null);
    await act(async () => {
      await result.current.logout();
    });
    expect(result.current.currentUser).toBe(null);
  });
});