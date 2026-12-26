/**
 * From Deovandski/Deovandski (src/components/reusable/pixel-deo/), unchanged apart from this line.
 * pixel-deo/shrug.ts: pixel Deo shrugging (Deovandski#618), for the 404 page. The same sprite as everywhere else (sprite.ts), in
 * two poses: arms down, then shoulders and open palms up with his brows raised, looking at you as if to say "no idea".
 *
 *   import { SHRUG } from './pixel-deo/shrug';
 *   const [down, up] = SHRUG.map((pose) => render(pose, DEFAULT_COLORS));
 */
import type { Pose } from './sprite';

export const SHRUG: [Pose, Pose] = [
  { r: { hand: [5, 10], elbow: [4, 6] }, l: { hand: [-5, 10], elbow: [-4, 6] }, hip: 0, lean: 0, legs: 3 },
  {
    r: { hand: [9, 0], elbow: [5, 7], palm: true },
    l: { hand: [-9, 0], elbow: [-5, 7], palm: true },
    hip: 0,
    lean: 1,
    legs: 3,
    shrug: true,
  },
];
