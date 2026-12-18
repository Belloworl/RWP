import { Link } from 'react-router';
import { Card, Loading, Notice, PageTitle, buttonClass } from '../components/ui';
import { api } from '../lib/api';
import { formatLayer, formatMoney, formatNumber } from '../lib/format';
import { useQuery } from '../lib/useQuery';

export function Materials() {
  const { data, error, loading } = useQuery(() => Promise.all([api.materials(), api.pricing()]));

  if (loading) return <Loading />;
  if (!data) return <Notice tone="error">{error?.message}</Notice>;
  const [materials, pricing] = data;

  return (
    <>
      <PageTitle>Материалы и цены</PageTitle>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {materials.map((material) => (
          <article key={material.id} className="flex flex-col rounded-xl bg-white p-6">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xl font-medium">{material.title}</h2>
              <p className="whitespace-nowrap text-[15px] font-semibold text-primary">{formatNumber(material.pricePerGram)} ₽/г</p>
            </div>
            <p className="mt-3 text-sm leading-5 text-gray-600">{material.description}</p>
            <dl className="mb-5 mt-4 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-gray-600">Цвета</dt>
                <dd className="text-right">{material.colors.join(', ').toLowerCase()}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-gray-600">Подходит для</dt>
                <dd className="text-right">{material.uses.join(', ').toLowerCase()}</dd>
              </div>
            </dl>
            <Link to={`/new-order?material=${material.id}`} className={buttonClass('outline', 'mt-auto self-start')}>
              Заказать из {material.title}
            </Link>
          </article>
        ))}
      </div>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-2">
        <Card>
          <h2 className="text-xl font-medium">Как считается стоимость</h2>
          <dl className="mt-2.5 space-y-2.5 text-[15px]">
            <div className="flex justify-between gap-4">
              <dt className="text-gray-600">Материал</dt>
              <dd className="font-semibold">вес × цена за грамм</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-gray-600">Работа принтера</dt>
              <dd className="font-semibold">{formatMoney(pricing.hourRate)} за час</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-gray-600">Подготовка модели</dt>
              <dd className="font-semibold">{formatMoney(pricing.setupFee)} за заказ</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm leading-5 text-gray-600">
            Сумма и срок считаются сразу после загрузки модели. Чем выше заполнение и больше копий, тем больше расход материала.
          </p>
        </Card>

        <Card>
          <h2 className="text-xl font-medium">Высота слоя</h2>
          <dl className="mt-2.5 space-y-2.5 text-[15px]">
            {pricing.layers.map((layer) => (
              <div key={layer.value} className="flex justify-between gap-4">
                <dt className="text-gray-600">{formatLayer(layer.value)}</dt>
                <dd className="text-right font-semibold">{layer.note}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm leading-5 text-gray-600">Тонкий слой даёт гладкую поверхность, но печатается дольше и стоит дороже.</p>
        </Card>
      </div>
    </>
  );
}
