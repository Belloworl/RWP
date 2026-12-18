// Общие схемы: попадают в Swagger как components.schemas
const status = { type: 'string', enum: ['new', 'queued', 'printing', 'done'] } as const;

export const sharedSchemas = [
  {
    $id: 'Error',
    type: 'object',
    properties: {
      statusCode: { type: 'integer', example: 400 },
      error: { type: 'string', example: 'Bad Request' },
      message: { type: 'string' },
    },
  },
  {
    $id: 'User',
    type: 'object',
    required: ['id', 'name', 'email', 'phone', 'role'],
    properties: {
      id: { type: 'integer' },
      name: { type: 'string', example: 'Анна К.' },
      email: { type: 'string', format: 'email' },
      phone: { type: 'string', example: '+7 900 123-45-67' },
      role: { type: 'string', enum: ['client', 'employee'] },
    },
  },
  {
    $id: 'AuthResult',
    type: 'object',
    required: ['token', 'user'],
    properties: {
      token: { type: 'string', description: 'JWT для заголовка Authorization: Bearer' },
      user: { $ref: 'User#' },
    },
  },
  {
    $id: 'Material',
    type: 'object',
    required: ['id', 'title', 'description', 'pricePerGram', 'density', 'colors', 'uses'],
    properties: {
      id: { type: 'string', example: 'PLA' },
      title: { type: 'string' },
      description: { type: 'string' },
      pricePerGram: { type: 'number', description: '₽ за грамм' },
      density: { type: 'number', description: 'г/см³' },
      colors: { type: 'array', items: { type: 'string' } },
      uses: { type: 'array', items: { type: 'string' } },
    },
  },
  {
    $id: 'Pricing',
    type: 'object',
    required: ['setupFee', 'hourRate', 'layers'],
    properties: {
      setupFee: { type: 'number', description: 'Подготовка модели, ₽ за заказ' },
      hourRate: { type: 'number', description: 'Работа принтера, ₽ за час' },
      layers: {
        type: 'array',
        items: {
          type: 'object',
          required: ['value', 'speedGramsPerHour', 'note'],
          properties: {
            value: { type: 'number', example: 0.2, description: 'Высота слоя, мм' },
            speedGramsPerHour: { type: 'number' },
            note: { type: 'string' },
          },
        },
      },
    },
  },
  {
    $id: 'Model',
    type: 'object',
    required: ['id', 'fileName', 'sizeBytes', 'volumeCm3'],
    properties: {
      id: { type: 'string', format: 'uuid' },
      fileName: { type: 'string', example: 'корпус.stl' },
      sizeBytes: { type: 'integer' },
      volumeCm3: { type: 'number', nullable: true, description: 'Объём модели; null, если по файлу его не посчитать' },
    },
  },
  {
    $id: 'PrintParams',
    type: 'object',
    required: ['modelId', 'material', 'layer', 'infill', 'quantity'],
    properties: {
      modelId: { type: 'string', format: 'uuid' },
      material: { type: 'string', example: 'PLA' },
      layer: { type: 'number', example: 0.2 },
      infill: { type: 'integer', minimum: 0, maximum: 100, example: 20 },
      quantity: { type: 'integer', minimum: 1, maximum: 500, example: 1 },
    },
  },
  {
    $id: 'Estimate',
    type: 'object',
    required: ['grams', 'hours', 'price', 'readyAt', 'precise'],
    properties: {
      grams: { type: 'integer', description: 'Расход материала, г' },
      hours: { type: 'number', description: 'Время печати, ч' },
      price: { type: 'integer', description: 'Стоимость, ₽' },
      readyAt: { type: 'string', format: 'date-time' },
      precise: { type: 'boolean', description: 'true — вес посчитан по объёму модели, false — оценён по размеру файла' },
    },
  },
  {
    $id: 'Order',
    type: 'object',
    required: ['id', 'fileName', 'material', 'color', 'layer', 'infill', 'quantity', 'comment', 'status', 'grams', 'hours', 'price', 'createdAt', 'readyAt', 'history'],
    properties: {
      id: { type: 'integer', example: 1042 },
      fileName: { type: 'string' },
      hasFile: { type: 'boolean', description: 'Можно ли скачать файл модели' },
      material: { type: 'string' },
      color: { type: 'string' },
      layer: { type: 'number' },
      infill: { type: 'integer' },
      quantity: { type: 'integer' },
      comment: { type: 'string' },
      status,
      grams: { type: 'integer' },
      hours: { type: 'number' },
      price: { type: 'integer' },
      createdAt: { type: 'string', format: 'date-time' },
      readyAt: { type: 'string', format: 'date-time' },
      history: {
        type: 'array',
        description: 'Все четыре шага; at = null, если статус ещё не наступил',
        items: {
          type: 'object',
          required: ['status', 'at'],
          properties: { status, at: { type: 'string', format: 'date-time', nullable: true } },
        },
      },
      client: {
        type: 'object',
        description: 'Только в ответах для сотрудников',
        properties: { id: { type: 'integer' }, name: { type: 'string' }, email: { type: 'string' } },
      },
    },
  },
] as const;

export const errorResponses = (...codes: number[]) =>
  Object.fromEntries(codes.map((code) => [code, { description: errorTitles[code] ?? 'Ошибка', $ref: 'Error#' }]));

const errorTitles: Record<number, string> = {
  400: 'Некорректный запрос',
  401: 'Нет или неверный токен',
  403: 'Недостаточно прав',
  404: 'Не найдено',
  409: 'Конфликт',
  413: 'Файл слишком большой',
  429: 'Слишком много запросов',
};

export const bearer = [{ bearerAuth: [] }];
