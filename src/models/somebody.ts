// Somebody of 1.7 metres, who stands beside a model to show how large it is: in its picture (picture.ts) and on the Models
// page. Nobody of Vraki, only a grey shape.
import { mesh, type Mesh } from './mesh.ts';
import type { Part, V3 } from './model.ts';

const SOMEBODY: Part[] = [
  {
    id: 'body',
    form: 'tube',
    paint: '',
    basis: 'proposed',
    source: '',
    path: [
      [0, 0, 0, 0.26, 0.2],
      [0, 0.85, 0, 0.36, 0.24],
      [0, 1.38, 0, 0.44, 0.24],
      [0, 1.44, 0, 0.12, 0.12],
    ],
  },
  { id: 'head', form: 'ball', paint: '', basis: 'proposed', source: '', at: [0, 1.57, 0], size: [0.2, 0.26, 0.22] },
];
/** The shape, east of something that takes up this space. */
export const somebody = ([lo, hi]: [V3, V3]): (Mesh & { colour: string })[] =>
  SOMEBODY.map((p) => ({
    ...mesh({ ...p, at: [hi[0] + 0.45 + (p.at?.[0] ?? 0), p.at?.[1] ?? 0, (lo[2] + hi[2]) / 2] }),
    colour: '8a8f98',
  }));
