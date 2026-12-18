import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { ApiError, api, setToken } from '../src/lib/api';
import { order, user } from './fixtures';

const open = (path: string) => {
  window.location.hash = `#${path}`;
  return render(<App />);
};

const signedIn = () => {
  setToken('jwt-token');
  vi.spyOn(api, 'me').mockResolvedValue(user);
  return vi.spyOn(api, 'orders').mockResolvedValue([order]);
};

describe('маршруты приложения', () => {
  it('гостя с защищённой страницы отправляет на вход', async () => {
    const me = vi.spyOn(api, 'me');
    const orders = vi.spyOn(api, 'orders');
    open('/orders');

    expect(await screen.findByRole('heading', { name: 'Вход в PrintDesk' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/login');
    expect(me).not.toHaveBeenCalled();
    expect(orders).not.toHaveBeenCalled();
  });

  it('по сохранённому токену восстанавливает сессию и показывает заказы', async () => {
    signedIn();
    open('/orders');

    expect(await screen.findByRole('heading', { name: 'Мои заказы' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: '№ 1042' })).toHaveAttribute('href', '#/orders/1042');
    expect(screen.getByText('корпус.stl')).toBeInTheDocument();
    expect(screen.getByText('Печатается')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Анна К.' })).toHaveAttribute('href', '#/profile');
  });

  it('с корня ведёт в список заказов', async () => {
    signedIn();
    open('/');
    expect(await screen.findByRole('heading', { name: 'Мои заказы' })).toBeInTheDocument();
  });

  it('пустой список заказов объясняет, что делать', async () => {
    signedIn().mockResolvedValue([]);
    open('/orders');
    expect(await screen.findByText('Заказов пока нет')).toBeInTheDocument();
  });

  it('если сервер отверг токен, возвращает на вход и забывает токен', async () => {
    setToken('expired');
    vi.spyOn(api, 'me').mockRejectedValue(new ApiError(401, 'Требуется вход'));
    open('/orders');

    expect(await screen.findByRole('heading', { name: 'Вход в PrintDesk' })).toBeInTheDocument();
  });

  it('«Выйти» завершает сессию', async () => {
    signedIn();
    open('/orders');
    await userEvent.click(await screen.findByRole('button', { name: 'Выйти' }));

    expect(await screen.findByRole('heading', { name: 'Вход в PrintDesk' })).toBeInTheDocument();
    expect(localStorage.getItem('printdesk:token')).toBeNull();
  });

  it('вошедшего пользователя со страницы входа отправляет к заказам', async () => {
    signedIn();
    open('/login');
    await waitFor(() => expect(window.location.hash).toBe('#/orders'));
  });

  it('неизвестный адрес показывает страницу «не найдена»', async () => {
    open('/nope');
    expect(await screen.findByRole('heading', { name: 'Страница не найдена' })).toBeInTheDocument();
  });
});
