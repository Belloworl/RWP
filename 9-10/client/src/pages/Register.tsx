import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router';
import { AuthLayout, authLinkClass } from '../components/AuthLayout';
import { Button, Icon, Loading, Notice, TextField } from '../components/ui';
import { useStore } from '../lib/store';

export function Register() {
  const { user, restoring, register } = useStore();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', repeat: '' });
  const [mismatch, setMismatch] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (restoring) return <Loading />;
  if (user) return <Navigate to="/new-order" replace />;

  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
    setMismatch(false);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (form.password !== form.repeat) {
      setMismatch(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await register({ name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), password: form.password });
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Регистрация" subtitle="Создайте аккаунт, чтобы отправлять заявки на печать">
      <form onSubmit={onSubmit} className="mt-4 space-y-5">
        {error && <Notice tone="error">{error}</Notice>}
        <TextField label="Имя" autoComplete="name" placeholder="Имя и фамилия" required value={form.name} onChange={set('name')} />
        <TextField label="Эл. почта" type="email" autoComplete="email" placeholder="name@example.com" required value={form.email} onChange={set('email')} />
        <TextField label="Телефон" type="tel" autoComplete="tel" placeholder="+7" value={form.phone} onChange={set('phone')} />
        <TextField
          label="Пароль"
          type="password"
          autoComplete="new-password"
          placeholder="Не менее 8 символов"
          minLength={8}
          required
          value={form.password}
          onChange={set('password')}
        />
        <TextField
          label="Повторите пароль"
          type="password"
          autoComplete="new-password"
          required
          value={form.repeat}
          onChange={set('repeat')}
          error={mismatch ? 'Пароли не совпадают' : null}
        />

        <label className="flex cursor-pointer items-center gap-3 text-sm text-gray-600">
          <span className="relative grid size-5 shrink-0 place-items-center">
            <input
              type="checkbox"
              required
              className="peer size-5 cursor-pointer appearance-none rounded border-2 border-field transition checked:border-primary checked:bg-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30"
            />
            <Icon name="check" className="pointer-events-none absolute hidden text-[16px] text-white peer-checked:block" />
          </span>
          Согласен на обработку персональных данных
        </label>

        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'Создаём…' : 'Создать аккаунт'}
        </Button>
      </form>

      <p className="mt-5">
        <Link to="/login" className={authLinkClass}>
          Уже есть аккаунт? Войти
        </Link>
      </p>
    </AuthLayout>
  );
}
