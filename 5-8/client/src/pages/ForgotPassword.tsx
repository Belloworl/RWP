import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { AuthLayout, authLinkClass } from '../components/AuthLayout';
import { Button, Notice, TextField } from '../components/ui';
import { api } from '../lib/api';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ demoResetToken?: string } | null>(null);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setSent(await api.forgotPassword(email));
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Восстановление пароля" subtitle="Укажите почту, мы отправим ссылку для смены пароля">
      {sent ? (
        <div className="mt-4 space-y-5">
          <Notice>Если аккаунт {email} существует, ссылка для смены пароля создана.</Notice>
          {sent.demoResetToken && (
            <p className="text-[13px] text-gray-600">
              Отправка писем не подключена, поэтому ссылка показана здесь:{' '}
              <Link to={`/reset-password?token=${sent.demoResetToken}`} className="font-semibold text-primary hover:underline">
                сменить пароль
              </Link>
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-4 space-y-5">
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
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Отправляем…' : 'Отправить ссылку'}
          </Button>
        </form>
      )}

      <p className="mt-5">
        <Link to="/login" className={authLinkClass}>
          Вернуться ко входу
        </Link>
      </p>
    </AuthLayout>
  );
}
