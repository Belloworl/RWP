import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/lib/api';
import { useQuery } from '../src/lib/useQuery';

describe('useQuery', () => {
  it('сначала загрузка, затем данные', async () => {
    const { result } = renderHook(() => useQuery(() => Promise.resolve(['a', 'b'])));
    expect(result.current).toEqual({ data: null, error: null, loading: true });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current).toEqual({ data: ['a', 'b'], error: null, loading: false });
  });

  it('сохраняет ошибку API вместе с кодом', async () => {
    const { result } = renderHook(() => useQuery(() => Promise.reject(new ApiError(404, 'Заказ не найден'))));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toBeNull();
    expect(result.current.error).toMatchObject({ status: 404, message: 'Заказ не найден' });
  });

  it('неожиданную ошибку заменяет общим сообщением', async () => {
    const { result } = renderHook(() => useQuery(() => Promise.reject(new Error('boom'))));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toMatchObject({ status: 0, message: 'Не удалось загрузить данные' });
  });

  it('перезагружает данные при смене зависимостей', async () => {
    const load = vi.fn((id: number) => Promise.resolve(`заказ ${id}`));
    const { result, rerender } = renderHook(({ id }) => useQuery(() => load(id), [id]), { initialProps: { id: 1 } });
    await waitFor(() => expect(result.current.data).toBe('заказ 1'));

    rerender({ id: 2 });
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.data).toBe('заказ 2'));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('не подменяет свежие данные опоздавшим ответом', async () => {
    let resolveFirst!: (value: string) => void;
    const load = vi.fn((id: number) => (id === 1 ? new Promise<string>((resolve) => (resolveFirst = resolve)) : Promise.resolve('второй')));
    const { result, rerender } = renderHook(({ id }) => useQuery(() => load(id), [id]), { initialProps: { id: 1 } });

    rerender({ id: 2 });
    await waitFor(() => expect(result.current.data).toBe('второй'));
    resolveFirst('первый');
    await Promise.resolve();
    expect(result.current.data).toBe('второй');
  });
});
