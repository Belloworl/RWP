import { describe, expect, it } from 'vitest';
import { stlVolumeCm3 } from '../src/stl.js';
import { asciiStl, binaryStl, cubeTriangles } from './fixtures.js';

describe('stlVolumeCm3', () => {
  it('считает объём куба 20 мм в бинарном STL как 8 см³', () => {
    expect(stlVolumeCm3(binaryStl(cubeTriangles(20)))).toBeCloseTo(8, 6);
  });

  it('даёт тот же объём для текстового STL', () => {
    expect(stlVolumeCm3(asciiStl(cubeTriangles(20)))).toBeCloseTo(8, 6);
  });

  it('не зависит от направления обхода треугольников', () => {
    const inverted = cubeTriangles(10).map(([a, b, c]) => [a, c, b] as [typeof a, typeof c, typeof b]);
    expect(stlVolumeCm3(binaryStl(inverted))).toBeCloseTo(1, 6);
  });

  it('не зависит от положения модели в пространстве', () => {
    const moved = cubeTriangles(10).map((triangle) => triangle.map(([x, y, z]) => [x + 100, y - 50, z + 7]) as typeof triangle);
    expect(stlVolumeCm3(binaryStl(moved))).toBeCloseTo(1, 4);
  });

  it('возвращает null для файла без треугольников', () => {
    expect(stlVolumeCm3(binaryStl([]))).toBeNull();
  });

  it('возвращает null для плоской сетки без объёма', () => {
    expect(stlVolumeCm3(binaryStl([[[0, 0, 0], [10, 0, 0], [0, 10, 0]]]))).toBeNull();
  });

  it('возвращает null для данных, не похожих на STL', () => {
    expect(stlVolumeCm3(Buffer.from('это не модель'))).toBeNull();
    expect(stlVolumeCm3(Buffer.alloc(0))).toBeNull();
  });

  it('возвращает null для текстового STL без вершин', () => {
    expect(stlVolumeCm3(Buffer.from('solid empty\nendsolid empty\n'))).toBeNull();
  });

  it('возвращает null, если в координатах не числа', () => {
    const broken = asciiStl(cubeTriangles(20)).toString().replace('vertex 20 0 0', 'vertex abc 0 0');
    expect(stlVolumeCm3(Buffer.from(broken))).toBeNull();
  });
});
