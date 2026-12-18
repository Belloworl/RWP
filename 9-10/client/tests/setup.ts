import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { setToken } from '../src/lib/api';

afterEach(() => {
  cleanup();
  // токен живёт и в памяти модуля, не только в localStorage
  setToken(null);
  localStorage.clear();
  window.location.hash = '';
});
