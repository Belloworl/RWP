import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, handleSessionExpired, hasToken, setToken } from './api';
import type { User } from './types';

interface Auth {
  user: User | null;
  /** true, пока по сохранённому токену проверяется сессия */
  restoring: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { name: string; email: string; phone: string; password: string }) => Promise<void>;
  logout: () => void;
  setUser: (user: User) => void;
}

const AuthContext = createContext<Auth | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [restoring, setRestoring] = useState(hasToken);

  useEffect(() => {
    handleSessionExpired(() => setUser(null));
    if (hasToken()) {
      api
        .me()
        .then(setUser, () => undefined)
        .finally(() => setRestoring(false));
    }
    return () => handleSessionExpired(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.login(email, password);
    setToken(result.token);
    setUser(result.user);
  }, []);

  const register = useCallback(async (data: { name: string; email: string; phone: string; password: string }) => {
    const result = await api.register(data);
    setToken(result.token);
    setUser(result.user);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const auth = useMemo<Auth>(() => ({ user, restoring, login, register, logout, setUser }), [user, restoring, login, register, logout]);

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

export function useStore() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useStore: нет StoreProvider');
  return auth;
}
