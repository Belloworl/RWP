import { Link, useNavigate } from 'react-router';
import { Card, Loading, Notice, PageTitle, StatusBadge, buttonClass } from '../components/ui';
import { api } from '../lib/api';
import { formatDate, formatMaterial, formatMoney } from '../lib/format';
import { useQuery } from '../lib/useQuery';

const cell = 'px-4 py-3.5';
const head = 'px-4 py-3.5 font-medium';

export function Orders() {
  const { data: orders, error, loading } = useQuery(api.orders);
  const navigate = useNavigate();

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>Мои заказы</PageTitle>
        <Link to="/new-order" className={buttonClass()}>
          Новая заявка
        </Link>
      </div>

      {loading ? (
        <Loading />
      ) : !orders ? (
        <div className="mt-6">
          <Notice tone="error">{error?.message}</Notice>
        </div>
      ) : orders.length === 0 ? (
        <Card className="mt-6 text-center">
          <p className="text-[15px] font-semibold">Заказов пока нет</p>
          <p className="mt-1 text-sm text-gray-600">Загрузите модель — стоимость и срок посчитаем сразу</p>
        </Card>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-xl bg-white">
          <table className="w-full min-w-[880px] table-fixed text-left text-[15px]">
            <thead className="text-[13px] text-gray-600">
              <tr className="border-b border-line">
                <th scope="col" className={`w-[100px] ${head}`}>№</th>
                <th scope="col" className={`w-[260px] ${head}`}>Модель</th>
                <th scope="col" className={`w-[200px] ${head}`}>Материал</th>
                <th scope="col" className={`w-[180px] ${head}`}>Статус</th>
                <th scope="col" className={`w-[160px] ${head}`}>Сумма</th>
                <th scope="col" className={head}>Дата</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.map((order) => (
                <tr key={order.id} onClick={() => navigate(`/orders/${order.id}`)} className="cursor-pointer transition hover:bg-canvas/60">
                  <td className={cell}>
                    <Link to={`/orders/${order.id}`} onClick={(event) => event.stopPropagation()} className="hover:text-primary hover:underline">
                      № {order.id}
                    </Link>
                  </td>
                  <td className={`truncate ${cell}`}>{order.fileName}</td>
                  <td className={cell}>{formatMaterial(order.material, order.color)}</td>
                  <td className={cell}>
                    <StatusBadge status={order.status} />
                  </td>
                  <td className={cell}>{formatMoney(order.price)}</td>
                  <td className={cell}>{formatDate(order.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
