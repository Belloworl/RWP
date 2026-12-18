import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from '../src/lib/api';
import { NewOrder } from '../src/pages/NewOrder';
import { estimate, materials, model, order, pricing, stlFile } from './fixtures';

const plain = (text: string | null) => (text ?? '').replace(/\s/g, ' ');

const mocks = () => ({
  uploadModel: vi.spyOn(api, 'uploadModel').mockResolvedValue(model),
  estimate: vi.spyOn(api, 'estimate').mockResolvedValue(estimate),
  createOrder: vi.spyOn(api, 'createOrder').mockResolvedValue({ ...order, id: 1052 }),
});

const renderPage = async (url = '/new-order') => {
  const view = render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/new-order" element={<NewOrder />} />
        <Route path="/orders/:id" element={<p>страница заказа</p>} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByText('Новая заявка на печать');
  return view;
};

const upload = (container: HTMLElement, file = stlFile()) =>
  fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });

const total = () => plain(screen.getByRole('status', { name: '' }).textContent);
const submit = () => userEvent.click(screen.getByRole('button', { name: 'Отправить заявку' }));

beforeEach(() => {
  vi.spyOn(api, 'materials').mockResolvedValue(materials);
  vi.spyOn(api, 'pricing').mockResolvedValue(pricing);
});

describe('форма новой заявки', () => {
  it('заполняет списки из каталога сервера', async () => {
    await renderPage();
    expect(within(screen.getByLabelText('Материал')).getAllByRole('option').map((o) => o.textContent)).toEqual(['PLA', 'ABS']);
    expect(within(screen.getByLabelText('Цвет')).getAllByRole('option').map((o) => o.textContent)).toEqual(['Белый', 'Чёрный', 'Серый']);
    expect(within(screen.getByLabelText('Высота слоя')).getAllByRole('option').map((o) => o.textContent)).toEqual(['0,1 мм', '0,2 мм', '0,3 мм']);
    expect(screen.getByLabelText('Высота слоя')).toHaveValue('0.2');
  });

  it('выбирает материал из адреса', async () => {
    await renderPage('/new-order?material=ABS');
    expect(screen.getByLabelText('Материал')).toHaveValue('ABS');
    expect(screen.getByLabelText('Цвет')).toHaveValue('Серый');
  });

  it('при смене материала заменяет цвет, которого у него нет, и в заявке тоже', async () => {
    const { createOrder } = mocks();
    const { container } = await renderPage();
    expect(screen.getByLabelText('Цвет')).toHaveValue('Белый');

    await userEvent.selectOptions(screen.getByLabelText('Материал'), 'ABS');
    expect(screen.getByLabelText('Цвет')).toHaveValue('Серый');

    upload(container);
    await waitFor(() => expect(total()).toBe('840 ₽'));
    await submit();
    await screen.findByText('страница заказа');
    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({ material: 'ABS', color: 'Серый' }));
  });

  it('при смене материала сохраняет цвет, если он есть у нового', async () => {
    const { createOrder } = mocks();
    const { container } = await renderPage();
    await userEvent.selectOptions(screen.getByLabelText('Цвет'), 'Чёрный');
    await userEvent.selectOptions(screen.getByLabelText('Материал'), 'ABS');
    expect(screen.getByLabelText('Цвет')).toHaveValue('Чёрный');

    upload(container);
    await waitFor(() => expect(total()).toBe('840 ₽'));
    await submit();
    await screen.findByText('страница заказа');
    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({ material: 'ABS', color: 'Чёрный' }));
  });

  it('до загрузки модели стоимость не показывает и сервер не спрашивает', async () => {
    const { estimate: estimateCall } = mocks();
    await renderPage();
    expect(total()).toBe('—');
    expect(screen.getByText('Загрузите модель, чтобы увидеть стоимость и срок.')).toBeInTheDocument();
    expect(estimateCall).not.toHaveBeenCalled();
  });

  it('без файла заявку не отправляет', async () => {
    const { createOrder } = mocks();
    await renderPage();
    await submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Добавьте файл модели');
    expect(createOrder).not.toHaveBeenCalled();
  });

  it('после загрузки модели показывает расчёт сервера', async () => {
    const { uploadModel, estimate: estimateCall } = mocks();
    const { container } = await renderPage();
    const file = stlFile();

    upload(container, file);

    await waitFor(() => expect(total()).toBe('840 ₽'));
    expect(uploadModel).toHaveBeenCalledWith(file);
    expect(estimateCall).toHaveBeenLastCalledWith({ modelId: model.id, material: 'PLA', layer: 0.2, infill: 20, quantity: 1 });
    expect(screen.getByText('99 г')).toBeInTheDocument();
    expect(screen.getByText('6,5 ч')).toBeInTheDocument();
    expect(screen.getByText('17 ноября')).toBeInTheDocument();
    expect(screen.getByText(/Расход посчитан по объёму модели/)).toBeInTheDocument();
  });

  it('предупреждает, когда вес оценён по размеру файла', async () => {
    mocks().estimate.mockResolvedValue({ ...estimate, precise: false });
    const { container } = await renderPage();
    upload(container, stlFile('gear.3mf'));
    expect(await screen.findByText(/Расход оценён по размеру файла/)).toBeInTheDocument();
  });

  it('пересчитывает стоимость при изменении параметров', async () => {
    const { estimate: estimateCall } = mocks();
    const { container } = await renderPage();
    upload(container);
    await waitFor(() => expect(estimateCall).toHaveBeenCalledTimes(1));

    estimateCall.mockResolvedValue({ ...estimate, price: 2310 });
    await userEvent.selectOptions(screen.getByLabelText('Высота слоя'), '0.1');
    const quantity = screen.getByLabelText('Количество');
    await userEvent.clear(quantity);
    await userEvent.type(quantity, '3');

    await waitFor(() => expect(total()).toBe('2 310 ₽'));
    expect(estimateCall).toHaveBeenLastCalledWith({ modelId: model.id, material: 'PLA', layer: 0.1, infill: 20, quantity: 3 });
  });

  it('с недопустимым заполнением расчёт не запрашивает', async () => {
    const { estimate: estimateCall } = mocks();
    const { container } = await renderPage();
    upload(container);
    await waitFor(() => expect(total()).toBe('840 ₽'));
    estimateCall.mockClear();

    const infill = screen.getByLabelText('Заполнение, %');
    await userEvent.clear(infill);
    await userEvent.type(infill, '150');

    await waitFor(() => expect(total()).toBe('—'));
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(estimateCall).not.toHaveBeenCalled();
  });

  it('показывает ошибку сервера при загрузке файла', async () => {
    mocks().uploadModel.mockRejectedValue(new ApiError(413, 'Файл больше 100 МБ'));
    const { container } = await renderPage();
    upload(container);
    expect(await screen.findByRole('alert')).toHaveTextContent('Файл больше 100 МБ');
    expect(screen.getByText('Перетащите модель сюда')).toBeInTheDocument();
  });

  it('отправляет заявку с выбранными параметрами и открывает заказ', async () => {
    const { createOrder } = mocks();
    const { container } = await renderPage('/new-order?material=ABS');
    upload(container);
    await waitFor(() => expect(total()).toBe('840 ₽'));

    await userEvent.selectOptions(screen.getByLabelText('Цвет'), 'Чёрный');
    await userEvent.type(screen.getByLabelText('Комментарий'), '  без поддержек  ');
    await submit();

    expect(await screen.findByText('страница заказа')).toBeInTheDocument();
    expect(createOrder).toHaveBeenCalledWith({
      modelId: model.id,
      material: 'ABS',
      color: 'Чёрный',
      layer: 0.2,
      infill: 20,
      quantity: 1,
      comment: 'без поддержек',
    });
  });

  it('при ошибке отправки остаётся на форме и показывает причину', async () => {
    mocks().createOrder.mockRejectedValue(new ApiError(404, 'Модель не найдена, загрузите файл ещё раз'));
    const { container } = await renderPage();
    upload(container);
    await waitFor(() => expect(total()).toBe('840 ₽'));

    await submit();

    expect(await screen.findByRole('alert')).toHaveTextContent('Модель не найдена, загрузите файл ещё раз');
    expect(screen.getByRole('button', { name: 'Отправить заявку' })).toBeEnabled();
  });
});

describe('каталог недоступен', () => {
  it('показывает ошибку вместо формы', async () => {
    vi.spyOn(api, 'materials').mockRejectedValue(new ApiError(0, 'Нет связи с сервером'));
    render(
      <MemoryRouter>
        <NewOrder />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Нет связи с сервером');
    expect(screen.queryByText('Новая заявка на печать')).not.toBeInTheDocument();
  });
});
