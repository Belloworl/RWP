const money = new Intl.NumberFormat('ru-RU');
const date = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
const dateTime = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const decimal = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

export const formatMoney = (value: number) => `${money.format(value)} ₽`;
export const formatDate = (iso: string) => date.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
export const formatNumber = (value: number) => decimal.format(value);
export const formatLayer = (value: number) => `${decimal.format(value)} мм`;
export const formatMaterial = (material: string, color: string) => `${material} ${color.toLowerCase()}`;
