import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, api } from '../src/lib/api';
import { StoreProvider } from '../src/lib/store';
import { Login } from '../src/pages/Login';
import { user } from './fixtures';

const renderLogin = (state?: object) =>
  render(
    <StoreProvider>
      <MemoryRouter initialEntries={[{ pathname: '/login', state }]}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/orders" element={<p>список заказов</p>} />
          <Route path="/profile" element={<p>профиль</p>} />
        </Routes>
      </MemoryRouter>
    </StoreProvider>,
  );

const fill = async (email: string, password: string) => {
  await userEvent.type(screen.getByLabelText('Эл. почта'), email);
  await userEvent.type(screen.getByLabelText('Пароль'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Войти' }));
};

describe('страница входа', () => {
  it('после успешного входа сохраняет токен и открывает заказы', async () => {
    const login = vi.spyOn(api, 'login').mockResolvedValue({ token: 'jwt-token', user });
    renderLogin();

    await fill('anna@example.com', 'printdesk-demo');

    expect(await screen.findByText('список заказов')).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith('anna@example.com', 'printdesk-demo');
    expect(localStorage.getItem('printdesk:token')).toBe('jwt-token');
  });

  it('возвращает на страницу, с которой пользователя отправили на вход', async () => {
    vi.spyOn(api, 'login').mockResolvedValue({ token: 'jwt-token', user });
    renderLogin({ from: '/profile' });

    await fill('anna@example.com', 'printdesk-demo');

    expect(await screen.findByText('профиль')).toBeInTheDocument();
  });

  it('показывает ошибку сервера и оставляет форму доступной', async () => {
    vi.spyOn(api, 'login').mockRejectedValue(new ApiError(401, 'Неверная почта или пароль'));
    renderLogin();

    await fill('anna@example.com', 'wrong');

    expect(await screen.findByRole('alert')).toHaveTextContent('Неверная почта или пароль');
    expect(screen.getByRole('button', { name: 'Войти' })).toBeEnabled();
    expect(localStorage.getItem('printdesk:token')).toBeNull();
  });

  it('пустую форму не отправляет', async () => {
    const login = vi.spyOn(api, 'login');
    renderLogin();
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }));
    expect(login).not.toHaveBeenCalled();
  });

  it('кнопка демо-аккаунта подставляет почту и пароль', async () => {
    renderLogin();
    await userEvent.click(screen.getByRole('button', { name: 'anna@example.com' }));
    expect(screen.getByLabelText('Эл. почта')).toHaveValue('anna@example.com');
    expect(screen.getByLabelText('Пароль')).toHaveValue('printdesk-demo');
  });

  it('после смены пароля сообщает об этом', () => {
    renderLogin({ passwordChanged: true });
    expect(screen.getByRole('status')).toHaveTextContent('Пароль изменён');
  });

  it('ведёт на регистрацию и восстановление пароля', () => {
    renderLogin();
    expect(screen.getByRole('link', { name: 'Нет аккаунта? Зарегистрироваться' })).toHaveAttribute('href', '/register');
    expect(screen.getByRole('link', { name: 'Забыли пароль?' })).toHaveAttribute('href', '/forgot-password');
  });
});
