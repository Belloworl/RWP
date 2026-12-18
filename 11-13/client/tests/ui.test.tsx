import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button, Notice, SelectField, StatusBadge, TextField, buttonClass } from '../src/components/ui';

describe('StatusBadge', () => {
  it.each([
    ['new', 'Новая'],
    ['queued', 'В очереди'],
    ['printing', 'Печатается'],
    ['done', 'Готово'],
  ] as const)('%s → «%s»', (status, label) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});

describe('TextField', () => {
  it('связывает подпись с полем', () => {
    render(<TextField label="Эл. почта" type="email" defaultValue="anna@example.com" />);
    expect(screen.getByLabelText('Эл. почта')).toHaveValue('anna@example.com');
  });

  it('без ошибки поле не помечено как неверное', () => {
    render(<TextField label="Пароль" />);
    expect(screen.getByLabelText('Пароль')).not.toHaveAttribute('aria-invalid');
  });

  it('показывает ошибку и связывает её с полем для скринридера', () => {
    render(<TextField label="Повторите пароль" error="Пароли не совпадают" />);
    const input = screen.getByLabelText('Повторите пароль');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Пароли не совпадают');
  });
});

describe('SelectField', () => {
  it('показывает варианты и сообщает о выборе', async () => {
    const onChange = vi.fn();
    render(
      <SelectField
        label="Материал"
        defaultValue="PLA"
        onChange={(event) => onChange(event.target.value)}
        options={[{ value: 'PLA', label: 'PLA' }, { value: 'ABS', label: 'ABS' }]}
      />,
    );
    const select = screen.getByLabelText('Материал');
    expect(select).toHaveValue('PLA');
    await userEvent.selectOptions(select, 'ABS');
    expect(onChange).toHaveBeenCalledWith('ABS');
  });
});

describe('Button', () => {
  it('по умолчанию не отправляет форму', () => {
    render(<Button>Выйти</Button>);
    expect(screen.getByRole('button', { name: 'Выйти' })).toHaveAttribute('type', 'button');
  });

  it('заблокированная кнопка не реагирует на нажатие', async () => {
    const onClick = vi.fn();
    render(<Button disabled onClick={onClick}>Отправить</Button>);
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('buttonClass различает основной и контурный вид', () => {
    expect(buttonClass('primary')).toContain('bg-primary');
    expect(buttonClass('outline')).toContain('border-primary');
    expect(buttonClass('outline', 'w-full')).toContain('w-full');
  });
});

describe('Notice', () => {
  it('ошибка объявляется как alert, успех — как status', () => {
    render(<><Notice tone="error">Не вышло</Notice><Notice>Сохранено</Notice></>);
    expect(screen.getByRole('alert')).toHaveTextContent('Не вышло');
    expect(screen.getByRole('status')).toHaveTextContent('Сохранено');
  });
});
