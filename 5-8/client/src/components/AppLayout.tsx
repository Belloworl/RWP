import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router';
import { useStore } from '../lib/store';
import { Loading } from './ui';

const navLink = ({ isActive }: { isActive: boolean }) =>
  `whitespace-nowrap text-[15px] transition ${isActive ? 'font-medium text-ink' : 'text-gray-600 hover:text-ink'}`;

export function AppLayout() {
  const { user, restoring, logout } = useStore();
  const location = useLocation();

  if (restoring) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  const onProfile = location.pathname === '/profile';

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 sm:px-12 md:h-[60px] md:flex-nowrap md:py-0">
          <Link to="/orders" className="text-xl font-bold text-primary">
            PrintDesk
          </Link>
          <nav className="order-last flex w-full gap-6 overflow-x-auto md:order-none md:w-auto md:gap-8" aria-label="Основная навигация">
            <NavLink to="/new-order" className={navLink}>
              Новый заказ
            </NavLink>
            <NavLink to="/orders" className={navLink}>
              Мои заказы
            </NavLink>
            <NavLink to="/materials" className={navLink}>
              Материалы и цены
            </NavLink>
          </nav>
          <p className={`ml-auto whitespace-nowrap text-[15px] ${onProfile ? 'font-semibold text-ink' : 'text-gray-600'}`}>
            <Link to="/profile" aria-current={onProfile ? 'page' : undefined} className="transition hover:text-ink">
              {user.name}
            </Link>
            {' · '}
            <button type="button" onClick={logout} className="cursor-pointer transition hover:text-ink">
              Выйти
            </button>
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-12 sm:py-12">
        <Outlet />
      </main>
    </div>
  );
}
