import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { AuthLayout, authLinkClass } from '../components/AuthLayout';
import { Button, Loading, Notice, TextField } from '../components/ui';
import { useStore } from '../lib/store';

const DEMO = { email: 'anna@example.com', password: 'printdesk-demo' };

export function Login() {
  const { user, restoring, login } = useStore();
  const location = useLocation();
  const state = location.state as { from?: string; passwordChanged?: boolean } | null;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (restoring) return <Loading />;
  if (user) return <Navigate to={state?.from ?? '/orders'} replace />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Вход в PrintDesk" subtitle="Заказывайте 3D-печать и следите за статусом">
      <form onSubmit={onSubmit} className="mt-4 space-y-5">
        {state?.passwordChanged && !error && <Notice>Пароль изменён. Войдите с новым паролем.</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
        <TextField
          label="Эл. почта"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextField
          label="Пароль"
          labelAside={
            <Link to="/forgot-password" className="text-sm font-medium text-primary hover:underline">
              Забыли пароль?
            </Link>
          }
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'Входим…' : 'Войти'}
        </Button>
      </form>

      <p className="mt-5">
        <Link to="/register" className={authLinkClass}>
          Нет аккаунта? Зарегистрироваться
        </Link>
      </p>
      <p className="mt-5 border-t border-line pt-4 text-[13px] text-gray-600">
        Демо-аккаунт:{' '}
        <button
          type="button"
          className="cursor-pointer font-semibold text-primary hover:underline"
          onClick={() => {
            setEmail(DEMO.email);
            setPassword(DEMO.password);
            setError(null);
          }}
        >
          {DEMO.email}
        </button>
        , пароль {DEMO.password}
      </p>
    </AuthLayout>
  );
}
