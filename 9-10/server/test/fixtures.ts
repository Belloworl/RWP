import type { Material, Pricing } from '../src/pricing.js';

export const materials: Material[] = [
  { id: 'PLA', title: 'PLA', description: '', pricePerGram: 3, density: 1.24, colors: ['Белый', 'Чёрный'], uses: [] },
  { id: 'ABS', title: 'ABS', description: '', pricePerGram: 4.5, density: 1.04, colors: ['Серый'], uses: [] },
];

export const pricing: Pricing = {
  setupFee: 150,
  hourRate: 60,
  layers: [
    { value: 0.1, speedGramsPerHour: 8, note: '' },
    { value: 0.2, speedGramsPerHour: 15, note: '' },
    { value: 0.3, speedGramsPerHour: 22, note: '' },
  ],
};

type Point = [number, number, number];

/** Бинарный STL из списка треугольников */
export function binaryStl(triangles: [Point, Point, Point][]) {
  const data = Buffer.alloc(84 + triangles.length * 50);
  data.writeUInt32LE(triangles.length, 80);
  triangles.forEach((triangle, index) => {
    const offset = 84 + index * 50 + 12;
    triangle.forEach((point, corner) => point.forEach((value, axis) => data.writeFloatLE(value, offset + corner * 12 + axis * 4)));
  });
  return data;
}

/** Куб со стороной size мм, нормали наружу */
export function cubeTriangles(size: number): [Point, Point, Point][] {
  const v: Point[] = [
    [0, 0, 0], [size, 0, 0], [size, size, 0], [0, size, 0],
    [0, 0, size], [size, 0, size], [size, size, size], [0, size, size],
  ];
  const faces = [
    [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4],
    [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7],
  ];
  return faces.map(([a, b, c]) => [v[a], v[b], v[c]]);
}

export function asciiStl(triangles: [Point, Point, Point][]) {
  const facets = triangles
    .map((triangle) => `facet normal 0 0 0\n outer loop\n${triangle.map((p) => `  vertex ${p.join(' ')}`).join('\n')}\n endloop\nendfacet`)
    .join('\n');
  return Buffer.from(`solid test\n${facets}\nendsolid test\n`);
}
