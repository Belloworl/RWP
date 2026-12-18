import { withTransaction } from './db.js';
import { hashPassword } from './passwords.js';

export const DEMO_CLIENT = { email: 'anna@example.com', password: 'printdesk-demo' };
export const DEMO_EMPLOYEE = { email: 'operator@example.com', password: 'printdesk-admin' };

type Status = 'new' | 'queued' | 'printing' | 'done';

// [статус, сколько часов назад он наступил]
const ORDERS: { id: number; file: string; material: string; color: string; layer: number; infill: number; quantity: number; comment: string; grams: number; hours: number; price: number; readyInHours: number; steps: [Status, number][] }[] = [
  {
    id: 1038, file: 'крепёж.stl', material: 'ABS', color: 'Серый', layer: 0.3, infill: 60, quantity: 10, comment: '',
    grams: 140, hours: 6.5, price: 1170, readyInHours: -190,
    steps: [['new', 262], ['queued', 261.5], ['printing', 220], ['done', 213]],
  },
  {
    id: 1042, file: 'корпус.stl', material: 'PLA', color: 'Белый', layer: 0.2, infill: 20, quantity: 1, comment: 'Поддержки убрать, поверхность не шлифовать',
    grams: 86, hours: 6, price: 770, readyInHours: 20,
    steps: [['new', 76], ['queued', 74.5], ['printing', 3]],
  },
  {
    id: 1051, file: 'шестерня.3mf', material: 'PETG', color: 'Чёрный', layer: 0.2, infill: 40, quantity: 4, comment: '',
    grams: 52, hours: 3.5, price: 570, readyInHours: 68,
    steps: [['new', 22], ['queued', 21]],
  },
];

/** Демо-аккаунты и заказы — только если пользователей ещё нет */
export async function seedDemoData() {
  return withTransaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(7426002)');
    if (Number((await client.query('SELECT count(*) FROM users')).rows[0].count) > 0) return false;

    const insertUser = async (name: string, email: string, phone: string, password: string, role: string) =>
      (
        await client.query<{ id: number }>('INSERT INTO users (name, email, phone, password_hash, role) VALUES ($1, $2, $3, $4, $5) RETURNING id', [
          name, email, phone, await hashPassword(password), role,
        ])
      ).rows[0].id;

    const anna = await insertUser('Анна К.', DEMO_CLIENT.email, '+7 900 123-45-67', DEMO_CLIENT.password, 'client');
    await insertUser('Оператор', DEMO_EMPLOYEE.email, '', DEMO_EMPLOYEE.password, 'employee');

    const ago = (hours: number) => new Date(Date.now() - hours * 3600_000);
    for (const order of ORDERS) {
      await client.query(
        `INSERT INTO orders (id, user_id, file_name, material_id, color, layer, infill, quantity, comment, status, grams, hours, price, created_at, ready_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
        [order.id, anna, order.file, order.material, order.color, order.layer, order.infill, order.quantity, order.comment, order.steps.at(-1)![0], order.grams, order.hours, order.price, ago(order.steps[0][1]), ago(-order.readyInHours)],
      );
      for (const [status, hours] of order.steps) {
        await client.query('INSERT INTO order_status_history (order_id, status, at) VALUES ($1, $2, $3)', [order.id, status, ago(hours)]);
      }
    }
    // следующие заказы продолжают нумерацию
    await client.query("SELECT setval(pg_get_serial_sequence('orders', 'id'), (SELECT max(id) FROM orders))");
    return true;
  });
}
