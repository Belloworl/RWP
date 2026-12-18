import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Dropzone } from '../components/Dropzone';
import { Button, Card, Loading, Notice, PageTitle, SelectField, TextField } from '../components/ui';
import { api } from '../lib/api';
import { formatDate, formatLayer, formatMoney, formatNumber } from '../lib/format';
import type { Estimate, Material, Model, Pricing } from '../lib/types';
import { useQuery } from '../lib/useQuery';

export function NewOrder() {
  const catalog = useQuery(() => Promise.all([api.materials(), api.pricing()]));

  if (catalog.loading) return <Loading />;
  if (!catalog.data) return <Notice tone="error">{catalog.error?.message}</Notice>;
  return <OrderForm materials={catalog.data[0]} pricing={catalog.data[1]} />;
}

function OrderForm({ materials, pricing }: { materials: Material[]; pricing: Pricing }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const preset = materials.find((item) => item.id === params.get('material')) ?? materials[0];

  const [file, setFile] = useState<File | null>(null);
  const [model, setModel] = useState<Model | null>(null);
  const [uploading, setUploading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [materialId, setMaterialId] = useState(preset.id);
  const [color, setColor] = useState(preset.colors[0]);
  const [layer, setLayer] = useState(pricing.layers.find((item) => item.value === 0.2)?.value ?? pricing.layers[0].value);
  const [infill, setInfill] = useState('20');
  const [quantity, setQuantity] = useState('1');
  const [comment, setComment] = useState('');

  const [result, setResult] = useState<Estimate | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const material = materials.find((item) => item.id === materialId) ?? materials[0];
  const infillNumber = Number(infill);
  const quantityNumber = Number(quantity);
  const paramsValid =
    infill !== '' && Number.isInteger(infillNumber) && infillNumber >= 0 && infillNumber <= 100 &&
    quantity !== '' && Number.isInteger(quantityNumber) && quantityNumber >= 1 && quantityNumber <= 500;

  const onFile = async (next: File | null, error: string | null) => {
    setFile(next);
    setModel(null);
    setResult(null);
    setFileError(error);
    if (!next) return;
    setUploading(true);
    try {
      setModel(await api.uploadModel(next));
    } catch (problem) {
      setFile(null);
      setFileError((problem as Error).message);
    } finally {
      setUploading(false);
    }
  };

  // Пересчёт на сервере при каждом изменении параметров, с небольшой паузой на ввод
  useEffect(() => {
    if (!model || !paramsValid) {
      setResult(null);
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      api.estimate({ modelId: model.id, material: materialId, layer, infill: infillNumber, quantity: quantityNumber }).then(
        (next) => active && setResult(next),
        () => active && setResult(null),
      );
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [model, paramsValid, materialId, layer, infillNumber, quantityNumber]);

  const onMaterial = (id: string) => {
    const next = materials.find((item) => item.id === id) ?? materials[0];
    setMaterialId(next.id);
    if (!next.colors.includes(color)) setColor(next.colors[0]);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (uploading) return;
    if (!model) {
      setFileError('Добавьте файл модели');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const order = await api.createOrder({
        modelId: model.id,
        material: materialId,
        color,
        layer,
        infill: infillNumber,
        quantity: quantityNumber,
        comment: comment.trim(),
      });
      navigate(`/orders/${order.id}`, { state: { created: true } });
    } catch (problem) {
      setSubmitError((problem as Error).message);
      setSubmitting(false);
    }
  };

  const hint = !file
    ? 'Загрузите модель, чтобы увидеть стоимость и срок.'
    : uploading
      ? 'Загружаем модель…'
      : !result
        ? 'Считаем стоимость…'
        : result.precise
          ? 'Расход посчитан по объёму модели. Точную сумму подтвердим после проверки.'
          : 'Расход оценён по размеру файла. Точную сумму подтвердим после проверки модели.';

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <form id="new-order" onSubmit={onSubmit} className="rounded-xl bg-white p-6 sm:p-8">
        <PageTitle>Новая заявка на печать</PageTitle>

        <div className="mt-6">
          <Dropzone file={file} busy={uploading} error={fileError} onFile={onFile} />
        </div>

        <div className="mt-6 grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <SelectField
            label="Материал"
            value={materialId}
            onChange={(event) => onMaterial(event.target.value)}
            options={materials.map((item) => ({ value: item.id, label: item.title }))}
          />
          <SelectField
            label="Цвет"
            value={color}
            onChange={(event) => setColor(event.target.value)}
            options={material.colors.map((item) => ({ value: item, label: item }))}
          />
        </div>

        <div className="mt-5 grid gap-x-4 gap-y-5 sm:grid-cols-3">
          <SelectField
            label="Высота слоя"
            value={String(layer)}
            onChange={(event) => setLayer(Number(event.target.value))}
            options={pricing.layers.map((item) => ({ value: String(item.value), label: formatLayer(item.value) }))}
          />
          <TextField
            label="Заполнение, %"
            type="number"
            inputMode="numeric"
            min={0}
            max={100}
            step={1}
            required
            value={infill}
            onChange={(event) => setInfill(event.target.value)}
          />
          <TextField
            label="Количество"
            type="number"
            inputMode="numeric"
            min={1}
            max={500}
            step={1}
            required
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </div>

        <TextField
          className="mt-5"
          label="Комментарий"
          placeholder="Особые пожелания к печати"
          maxLength={1000}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
      </form>

      <Card as="aside" className="lg:sticky lg:top-8">
        <h2 className="text-xl font-medium">Расчёт стоимости</h2>
        <dl className="mt-2.5 space-y-2.5 text-[15px]" aria-live="polite">
          <div className="flex justify-between gap-4">
            <dt className="text-gray-600">Расход материала</dt>
            <dd>{result ? `${formatNumber(result.grams)} г` : '—'}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-600">Время печати</dt>
            <dd>{result ? `${formatNumber(result.hours)} ч` : '—'}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-600">Срок готовности</dt>
            <dd>{result ? formatDate(result.readyAt) : '—'}</dd>
          </div>
        </dl>
        <div className="mt-3 flex items-baseline justify-between gap-4 text-xl font-bold">
          <span>Итого</span>
          <output form="new-order" className="text-primary">
            {result ? formatMoney(result.price) : '—'}
          </output>
        </div>
        {submitError && (
          <div className="mt-3">
            <Notice tone="error">{submitError}</Notice>
          </div>
        )}
        <Button type="submit" form="new-order" className="mt-3 w-full" disabled={submitting || uploading}>
          {submitting ? 'Отправляем…' : 'Отправить заявку'}
        </Button>
        <p className="mt-3 text-[13px] text-gray-600">{hint}</p>
      </Card>
    </div>
  );
}
