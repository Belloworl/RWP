import { useState, type FormEvent } from 'react';
import { Button, Card, Notice, PageTitle, TextField } from '../components/ui';
import { api } from '../lib/api';
import { useStore } from '../lib/store';
import type { User } from '../lib/types';

type Result = { tone: 'success' | 'error'; text: string } | null;

function PersonalForm({ user }: { user: User }) {
  const { setUser } = useStore();
  const [form, setForm] = useState({ name: user.name, email: user.email, phone: user.phone });
  const [result, setResult] = useState<Result>(null);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
    setResult(null);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      setUser(await api.updateProfile({ name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() }));
      setResult({ tone: 'success', text: 'Данные сохранены' });
    } catch (problem) {
      setResult({ tone: 'error', text: (problem as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="rounded-xl bg-white p-6 sm:p-8">
      <h2 className="text-xl font-medium">Личные данные</h2>
      <div className="mt-5 space-y-5">
        <TextField label="Имя" autoComplete="name" required maxLength={100} value={form.name} onChange={set('name')} />
        <TextField label="Эл. почта" type="email" autoComplete="email" required value={form.email} onChange={set('email')} />
        <TextField label="Телефон" type="tel" autoComplete="tel" placeholder="+7" maxLength={30} value={form.phone} onChange={set('phone')} />
        {result && <Notice tone={result.tone}>{result.text}</Notice>}
        <Button type="submit" disabled={busy}>
          {busy ? 'Сохраняем…' : 'Сохранить'}
        </Button>
      </div>
    </form>
  );
}

function PasswordForm() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [result, setResult] = useState<Result>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.changePassword(current, next);
      setCurrent('');
      setNext('');
      setResult({ tone: 'success', text: 'Пароль изменён' });
    } catch (problem) {
      setResult({ tone: 'error', text: (problem as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="mt-5 space-y-5">
      <TextField
        label="Текущий пароль"
        type="password"
        autoComplete="current-password"
        placeholder="••••••••"
        required
        value={current}
        onChange={(event) => {
          setCurrent(event.target.value);
          setResult(null);
        }}
      />
      <TextField
        label="Новый пароль"
        type="password"
        autoComplete="new-password"
        placeholder="Не менее 8 символов"
        minLength={8}
        required
        value={next}
        onChange={(event) => {
          setNext(event.target.value);
          setResult(null);
        }}
      />
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
      <Button type="submit" variant="outline" disabled={busy}>
        {busy ? 'Меняем…' : 'Сменить пароль'}
      </Button>
    </form>
  );
}

export function Profile() {
  const { user, logout } = useStore();
  if (!user) return null;

  return (
    <>
      <PageTitle>Профиль</PageTitle>
      <div className="mt-6 grid items-start gap-8 md:grid-cols-2">
        <PersonalForm user={user} />
        <Card>
          <h2 className="text-xl font-medium">Смена пароля</h2>
          <PasswordForm />
          <hr className="my-5 border-line" />
          <Button variant="outline" onClick={logout}>
            Выйти из аккаунта
          </Button>
        </Card>
      </div>
    </>
  );
}
