import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, api } from '../src/lib/api';
import { OrderDetail } from '../src/pages/OrderDetail';
import { order } from './fixtures';

const renderOrder = (id = '1042', state?: object) =>
  render(
    <MemoryRouter initialEntries={[{ pathname: `/orders/${id}`, state }]}>
      <Routes>
        <Route path="/orders/:id" element={<OrderDetail />} />
      </Routes>
    </MemoryRouter>,
  );

const plain = (text: string | null) => (text ?? '').replace(/\s/g, ' ');

describe('страница заказа', () => {
  it('запрашивает заказ по номеру из адреса и показывает параметры', async () => {
    const load = vi.spyOn(api, 'order').mockResolvedValue(order);
    renderOrder();

    expect(await screen.findByRole('heading', { name: 'Заказ № 1042' })).toBeInTheDocument();
    expect(load).toHaveBeenCalledWith(1042);

    const row = (label: string) => plain(screen.getByText(label).nextElementSibling!.textContent);
    expect(row('Модель')).toBe('корпус.stl');
    expect(row('Материал')).toBe('PLA белый');
    expect(row('Высота слоя')).toBe('0,2 мм');
    expect(row('Заполнение')).toBe('20 %');
    expect(row('Количество')).toBe('1');
    expect(row('Стоимость')).toBe('770 ₽');
    expect(screen.getByText('Поддержки убрать')).toBeInTheDocument();
  });

  it('в истории отмечает текущий шаг и срок для ненаступившего', async () => {
    vi.spyOn(api, 'order').mockResolvedValue(order);
    renderOrder();

    const steps = within(await screen.findByRole('list')).getAllByRole('listitem');
    expect(steps.map((step) => step.textContent)).toEqual([
      expect.stringContaining('Новая'),
      expect.stringContaining('В очереди'),
      expect.stringContaining('Печатается'),
      expect.stringContaining('Готово'),
    ]);
    expect(steps[2]).toHaveAttribute('aria-current', 'step');
    expect(steps[0]).not.toHaveAttribute('aria-current');
    expect(steps[0]).toHaveTextContent('10:12');
    expect(steps[3]).toHaveTextContent('ожидается 14 ноября');
  });

  it('у готового заказа текущий шаг — последний', async () => {
    const done = { ...order, status: 'done' as const, history: order.history.map((step) => ({ ...step, at: step.at ?? '2026-11-14T08:00:00.000Z' })) };
    vi.spyOn(api, 'order').mockResolvedValue(done);
    renderOrder();

    const steps = within(await screen.findByRole('list')).getAllByRole('listitem');
    expect(steps[3]).toHaveAttribute('aria-current', 'step');
    expect(steps[3]).not.toHaveTextContent('ожидается');
  });

  it('сразу после создания показывает подтверждение', async () => {
    vi.spyOn(api, 'order').mockResolvedValue(order);
    renderOrder('1042', { created: true });
    expect(await screen.findByText(/Заявка отправлена/)).toBeInTheDocument();
  });

  it('без признака создания подтверждение не показывает', async () => {
    vi.spyOn(api, 'order').mockResolvedValue(order);
    renderOrder();
    await screen.findByRole('heading', { name: 'Заказ № 1042' });
    expect(screen.queryByText(/Заявка отправлена/)).not.toBeInTheDocument();
  });

  it('чужой или несуществующий заказ — «не найден» со ссылкой на список', async () => {
    vi.spyOn(api, 'order').mockRejectedValue(new ApiError(404, 'Заказ не найден'));
    renderOrder('9999');
    expect(await screen.findByRole('heading', { name: 'Заказ не найден' })).toBeInTheDocument();
    expect(screen.getByText('Заказа № 9999 нет в вашем списке.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'К моим заказам' })).toHaveAttribute('href', '/orders');
  });

  it('сбой сервера не выдаёт за отсутствие заказа', async () => {
    vi.spyOn(api, 'order').mockRejectedValue(new ApiError(0, 'Нет связи с сервером'));
    renderOrder();
    expect(await screen.findByRole('heading', { name: 'Не удалось открыть заказ' })).toBeInTheDocument();
    expect(screen.getByText('Нет связи с сервером')).toBeInTheDocument();
  });
});
