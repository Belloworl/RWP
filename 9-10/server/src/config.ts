function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Не задана переменная окружения ${name}`);
  return value;
}

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 16) throw new Error('JWT_SECRET должен быть не короче 16 символов');

export const config = {
  port: Number(process.env.PORT ?? 3000),
  host: process.env.HOST ?? '0.0.0.0',
  databaseUrl: required('DATABASE_URL'),
  jwtSecret,
  // Демо-аккаунты и заказы при первом запуске на пустой базе
  seedDemoData: process.env.SEED_DEMO_DATA !== 'false',
  // Почта не подключена: в демо-режиме токен сброса пароля возвращается в ответе API
  demoResetTokens: process.env.DEMO_RESET_TOKENS === 'true',
  maxFileSize: 100 * 1024 * 1024,
};
