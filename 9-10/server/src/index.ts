import { buildApp } from './app.js';
import { config } from './config.js';
import { migrate, pool, waitForDatabase } from './db.js';
import { seedDemoData } from './seed.js';

await waitForDatabase();
await migrate();

const app = await buildApp();
if (config.seedDemoData && (await seedDemoData())) app.log.info('База пустая: добавлены демо-аккаунты и заказы');

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await pool.end();
    process.exit(0);
  });
}

await app.listen({ port: config.port, host: config.host });
