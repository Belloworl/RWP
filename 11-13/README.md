# PrintDesk

Сервис 3D-печати на заказ: клиент загружает модель, сразу видит стоимость и срок, отправляет заявку и следит за статусом.

| Часть | Стек | Папка |
| --- | --- | --- |
| Клиент | React 19, React Router, Tailwind CSS 4, Vite, nginx | `client/` |
| Сервер | Node.js 24, Fastify 5, Swagger (OpenAPI 3) | `server/` |
| База | PostgreSQL 17 | том `db-data` |

## Запуск

```sh
docker compose up --build
```

- Приложение: http://localhost:8080
- Swagger UI: http://localhost:8080/docs (OpenAPI JSON — `/docs/json`)

При первом запуске сервер сам создаёт таблицы (`server/migrations/`) и наполняет пустую базу: материалы, тарифы, два аккаунта и три заказа.

| Аккаунт | Почта | Пароль |
| --- | --- | --- |
| Клиент | `anna@example.com` | `printdesk-demo` |
| Сотрудник | `operator@example.com` | `printdesk-admin` |

Сбросить базу к начальному состоянию: `docker compose down -v`.

## Настройки

Скопируйте `.env.example` в `.env`. Перед любым запуском не «для себя» обязательно задайте свои `JWT_SECRET` и `POSTGRES_PASSWORD`, отключите `SEED_DEMO_DATA` и `DEMO_RESET_TOKENS`.

| Переменная | По умолчанию | Что делает |
| --- | --- | --- |
| `PORT` | `8080` | Порт приложения на хосте |
| `POSTGRES_PASSWORD` | `printdesk` | Пароль базы |
| `JWT_SECRET` | тестовый | Секрет подписи токенов, от 16 символов |
| `SEED_DEMO_DATA` | `true` | Демо-аккаунты и заказы на пустой базе |
| `DEMO_RESET_TOKENS` | `true` | Токен сброса пароля возвращается в ответе API, потому что отправка писем не подключена |

## API

Все методы — под `/api`, защищённые принимают `Authorization: Bearer <token>`.

| Метод | Назначение |
| --- | --- |
| `POST /auth/register`, `/auth/login` | Регистрация и вход, возвращают JWT |
| `POST /auth/forgot-password`, `/auth/reset-password` | Восстановление пароля |
| `GET/PATCH /me`, `POST /me/password` | Профиль и смена пароля |
| `GET /materials`, `GET /pricing` | Материалы и тарифы |
| `POST /models` | Загрузка STL, OBJ или 3MF до 100 МБ |
| `POST /estimates` | Расчёт стоимости и срока |
| `GET/POST /orders`, `GET /orders/{id}`, `GET /orders/{id}/file` | Заказы клиента |
| `GET /admin/orders`, `PATCH /admin/orders/{id}/status` | Для сотрудников: все заказы и смена статуса |

Расчёт: для STL сервер считает объём модели и из него вес; для OBJ и 3MF вес оценивается по размеру файла. Стоимость = вес × цена за грамм + часы печати × тариф + подготовка.

Все данные, включая файлы моделей, хранятся в PostgreSQL.

## Тесты

Юнит-тесты написаны на Vitest: 69 на сервере (`server/test/`) и 85 на клиенте (`client/tests/`, jsdom + Testing Library). Базу и сеть они не используют.

В Docker, без установки Node.js:

```sh
docker compose run --rm --build server-test
docker compose run --rm --build client-test
```

Каждая команда сначала проверяет типы, затем запускает тесты и завершается с ненулевым кодом, если что-то упало. Тестовые сервисы вынесены в профиль `test` и вместе с приложением не поднимаются.

Локально: `npm test` в `server/` или `client/` (`npm run test:watch` — с перезапуском при изменениях).

| Где | Что проверяется |
| --- | --- |
| Сервер | объём модели по STL, расчёт веса, времени, цены и срока, хеши паролей и токены сброса, преобразование заказов из базы, HTTP-слой: проверка входных данных, доступ по токену и роли, вход и регистрация, описание Swagger |
| Клиент | запросы к API и обработка ошибок, истёкшая сессия, форматирование, загрузка данных, поле загрузки файла, вход, форма заявки с пересчётом стоимости, страница заказа, защита маршрутов |

## Разработка без Docker

```sh
docker compose up db -d                # только база; добавьте ports: ["5432:5432"] сервису db
cd server && npm install && DATABASE_URL=postgres://printdesk:printdesk@localhost:5432/printdesk JWT_SECRET=dev-only-secret-change-me npm run dev
cd client && npm install && npm run dev   # http://localhost:5173, /api проксируется на :3000
```
