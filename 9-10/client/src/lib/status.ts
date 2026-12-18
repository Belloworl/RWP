import type { Status } from './types';

export const STATUS_LABEL: Record<Status, string> = {
  new: 'Новая',
  queued: 'В очереди',
  printing: 'Печатается',
  done: 'Готово',
};
