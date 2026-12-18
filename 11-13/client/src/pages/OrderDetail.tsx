import { Link, useLocation, useParams } from 'react-router';
import { Card, Icon, Loading, Notice, PageTitle, StatusBadge, buttonClass } from '../components/ui';
import { api } from '../lib/api';
import { formatDate, formatDateTime, formatLayer, formatMaterial, formatMoney } from '../lib/format';
import { STATUS_LABEL } from '../lib/status';
import { useQuery } from '../lib/useQuery';

export function OrderDetail() {
  const { id } = useParams();
  const location = useLocation();
  const { data: order, error, loading } = useQuery(() => api.order(Number(id)), [id]);

  if (loading) return <Loading />;

  if (!order) {
    const missing = error?.status === 404 || error?.status === 400;
    return (
      <>
        <PageTitle>{missing ? 'Заказ не найден' : 'Не удалось открыть заказ'}</PageTitle>
        <p className="mt-4 text-[15px] text-gray-600">{missing ? `Заказа № ${id} нет в вашем списке.` : error?.message}</p>
        <Link to="/orders" className={buttonClass('primary', 'mt-6')}>
          К моим заказам
        </Link>
      </>
    );
  }

  const rows = [
    ['Модель', order.fileName],
    ['Материал', formatMaterial(order.material, order.color)],
    ['Высота слоя', formatLayer(order.layer)],
    ['Заполнение', `${order.infill} %`],
    ['Количество', String(order.quantity)],
    ['Стоимость', formatMoney(order.price)],
  ];
  const current = order.history.findLast((step) => step.at)?.status;

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <PageTitle>Заказ № {order.id}</PageTitle>
        <StatusBadge status={order.status} />
      </div>

      {(location.state as { created?: boolean } | null)?.created && (
        <div className="mt-6">
          <Notice>Заявка отправлена. Мы проверим модель и поставим её в очередь печати.</Notice>
        </div>
      )}

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <Card>
          <h2 className="text-xl font-medium">Параметры</h2>
          <dl className="mt-2.5 space-y-2.5 text-[15px]">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-gray-600">{label}</dt>
                <dd className="break-all text-right font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          {order.comment && (
            <p className="mt-4 border-t border-line pt-4 text-[15px]">
              <span className="text-gray-600">Комментарий: </span>
              {order.comment}
            </p>
          )}
        </Card>

        <Card>
          <h2 className="text-xl font-medium">История статусов</h2>
          <ol className="mt-3 space-y-3.5 text-[15px]">
            {order.history.map((step) => (
              <li key={step.status} className="flex items-center gap-2.5" aria-current={step.status === current ? 'step' : undefined}>
                {step.at ? (
                  <Icon name="circle" className="text-[20px] text-primary [font-variation-settings:'FILL'_1]" />
                ) : (
                  <Icon name="radio_button_unchecked" className="text-[20px] text-field" />
                )}
                <span className="flex flex-wrap gap-x-3">
                  <span className={step.at ? 'font-semibold' : 'text-gray-600'}>{STATUS_LABEL[step.status]}</span>
                  <span className="text-gray-500">
                    {step.at ? formatDateTime(step.at) : step.status === 'done' ? `ожидается ${formatDate(order.readyAt)}` : ''}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </>
  );
}
