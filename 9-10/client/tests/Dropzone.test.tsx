import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Dropzone } from '../src/components/Dropzone';
import { stlFile } from './fixtures';

const setup = (props: Partial<Parameters<typeof Dropzone>[0]> = {}) => {
  const onFile = vi.fn();
  const view = render(<Dropzone file={null} error={null} onFile={onFile} {...props} />);
  const input = view.container.querySelector('input[type=file]') as HTMLInputElement;
  const choose = (file: File) => fireEvent.change(input, { target: { files: [file] } });
  return { onFile, input, choose, ...view };
};

describe('Dropzone', () => {
  it('без файла приглашает загрузить модель', () => {
    const { input } = setup();
    expect(screen.getByText('Перетащите модель сюда')).toBeInTheDocument();
    expect(screen.getByText('Выбрать файл')).toBeInTheDocument();
    expect(input.accept).toBe('.stl,.obj,.3mf');
  });

  it.each(['куб.stl', 'МОДЕЛЬ.STL', 'part.obj', 'gear.3mf'])('принимает %s', (name) => {
    const { onFile, choose } = setup();
    const file = stlFile(name);
    choose(file);
    expect(onFile).toHaveBeenCalledWith(file, null);
  });

  it.each(['чертёж.pdf', 'model.stl.exe', 'stl'])('отклоняет %s', (name) => {
    const { onFile, choose } = setup();
    choose(stlFile(name));
    expect(onFile).toHaveBeenCalledWith(null, 'Подходят только файлы STL, OBJ и 3MF');
  });

  it('отклоняет файл больше 100 МБ и принимает ровно 100 МБ', () => {
    const { onFile, choose } = setup();
    choose(stlFile('big.stl', 100 * 1024 * 1024 + 1));
    expect(onFile).toHaveBeenLastCalledWith(null, 'Файл больше 100 МБ');

    const limit = stlFile('limit.stl', 100 * 1024 * 1024);
    choose(limit);
    expect(onFile).toHaveBeenLastCalledWith(limit, null);
  });

  it('принимает перетащенный файл', () => {
    const { onFile, container } = setup();
    const file = stlFile();
    fireEvent.drop(container.firstElementChild!.firstElementChild!, { dataTransfer: { files: [file] } });
    expect(onFile).toHaveBeenCalledWith(file, null);
  });

  it('показывает имя и размер выбранного файла', () => {
    setup({ file: stlFile('корпус.stl', 3 * 1024 * 1024) });
    expect(screen.getByText('корпус.stl')).toBeInTheDocument();
    expect(screen.getByText('3 МБ')).toBeInTheDocument();
    expect(screen.getByText('Заменить файл')).toBeInTheDocument();
  });

  it('пока файл отправляется, показывает это вместо размера', () => {
    setup({ file: stlFile('корпус.stl', 3 * 1024 * 1024), busy: true });
    expect(screen.getByText('Загружаем на сервер…')).toBeInTheDocument();
    expect(screen.queryByText('3 МБ')).not.toBeInTheDocument();
  });

  it('показывает ошибку как alert', () => {
    setup({ error: 'Добавьте файл модели' });
    expect(screen.getByRole('alert')).toHaveTextContent('Добавьте файл модели');
  });
});
