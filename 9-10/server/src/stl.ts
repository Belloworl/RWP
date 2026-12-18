/**
 * Объём модели в см³ по STL-файлу (единицы файла — миллиметры).
 * Возвращает null, если формат не разобрать или сетка не даёт осмысленный объём.
 */
export function stlVolumeCm3(data: Buffer): number | null {
  const volume = isBinaryStl(data) ? binaryVolume(data) : asciiVolume(data);
  if (volume === null || !Number.isFinite(volume)) return null;
  const cm3 = Math.abs(volume) / 1000;
  return cm3 >= 0.01 ? cm3 : null;
}

function isBinaryStl(data: Buffer) {
  if (data.length < 84) return false;
  return data.length === 84 + data.readUInt32LE(80) * 50;
}

// Сумма ориентированных объёмов тетраэдров «начало координат — треугольник»
function signedVolume(v: number[]) {
  return (
    (v[0] * (v[4] * v[8] - v[5] * v[7]) - v[1] * (v[3] * v[8] - v[5] * v[6]) + v[2] * (v[3] * v[7] - v[4] * v[6])) / 6
  );
}

function binaryVolume(data: Buffer) {
  const count = data.readUInt32LE(80);
  if (count === 0) return null;
  let total = 0;
  const v = new Array<number>(9);
  for (let i = 0; i < count; i += 1) {
    const offset = 84 + i * 50 + 12;
    for (let k = 0; k < 9; k += 1) v[k] = data.readFloatLE(offset + k * 4);
    total += signedVolume(v);
  }
  return total;
}

function asciiVolume(data: Buffer) {
  // текстовые STL больше 64 МБ не разбираем, чтобы не держать гигантскую строку
  if (data.length > 64 * 1024 * 1024 || data.subarray(0, 5).toString('latin1').toLowerCase() !== 'solid') return null;
  const text = data.toString('latin1');
  const vertex = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g;
  let total = 0;
  let found = 0;
  const v: number[] = [];
  for (let match = vertex.exec(text); match; match = vertex.exec(text)) {
    v.push(Number(match[1]), Number(match[2]), Number(match[3]));
    if (v.length === 9) {
      total += signedVolume(v);
      found += 1;
      v.length = 0;
    }
  }
  return found > 0 ? total : null;
}
