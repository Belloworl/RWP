import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { AuthLayout, authLinkClass } from '../components/AuthLayout';
import { Button, Notice, TextField } from '../components/ui';
import { api } from '../lib/api';

export function ResetPassword() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (password !== repeat) {
      setMismatch(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.resetPassword(token ?? '', password);
      navigate('/login', { replace: true, state: { passwordChanged: true } });
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Новый пароль" subtitle="Придумайте пароль, которым будете входить в PrintDesk">
      {token ? (
        <form onSubmit={onSubmit} className="mt-4 space-y-5">
          {error && <Notice tone="error">{error}</Notice>}
          <TextField
            label="Новый пароль"
            type="password"
            autoComplete="new-password"
            placeholder="Не менее 8 символов"
            minLength={8}
            required
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setMismatch(false);
            }}
          />
          <TextField
            label="Повторите пароль"
            type="password"
            autoComplete="new-password"
            required
            value={repeat}
            onChange={(event) => {
              setRepeat(event.target.value);
              setMismatch(false);
            }}
            error={mismatch ? 'Пароли не совпадают' : null}
          />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Сохраняем…' : 'Сохранить пароль'}
          </Button>
        </form>
      ) : (
        <div className="mt-4 space-y-5">
          <Notice tone="error">В ссылке нет кода для смены пароля. Запросите её заново.</Notice>
          <Link to="/forgot-password" className={authLinkClass}>
            Запросить ссылку
          </Link>
        </div>
      )}

      <p className="mt-5">
        <Link to="/login" className={authLinkClass}>
          Вернуться ко входу
        </Link>
      </p>
    </AuthLayout>
  );
}
