import { useEffect, useState } from 'react';
import { ApiError } from './api';

interface QueryState<T> {
  data: T | null;
  error: ApiError | null;
  loading: boolean;
}

/** Загружает данные при монтировании и при смене deps */
export function useQuery<T>(load: () => Promise<T>, deps: unknown[] = []): QueryState<T> {
  const [state, setState] = useState<QueryState<T>>({ data: null, error: null, loading: true });

  useEffect(() => {
    let active = true;
    setState((prev) => ({ ...prev, loading: true, error: null }));
    load().then(
      (data) => active && setState({ data, error: null, loading: false }),
      (error: unknown) =>
        active && setState({ data: null, error: error instanceof ApiError ? error : new ApiError(0, 'Не удалось загрузить данные'), loading: false }),
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}
