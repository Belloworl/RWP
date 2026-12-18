import { Link } from 'react-router';
import { AuthLayout } from '../components/AuthLayout';
import { buttonClass } from '../components/ui';

export function NotFound() {
  return (
    <AuthLayout title="Страница не найдена" subtitle="Возможно, ссылка устарела или в адресе опечатка">
      <Link to="/orders" className={buttonClass('primary', 'mt-5 w-full')}>
        К моим заказам
      </Link>
    </AuthLayout>
  );
}
