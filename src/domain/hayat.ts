import type { Piece } from './level'

// The entire disk is cut into twenty panes. Capitals lie on the outer brass
// frame (499,496; radius 496). Lowercase knots follow branches, hills and roots.
type Point = readonly [number, number]
const knots: Record<string, Point> = {
  A: [69.86492, 247.28513],
  B: [253.2419, 65.16481],
  C: [500, 0.00101],
  D: [737.21756, 60.95013],
  E: [913.7851, 224.02699],
  F: [994.91999, 487.09126],
  G: [980.31092, 615.8157],
  H: [925.47406, 749.25063],
  I: [713.63461, 943.15544],
  J: [515.02395, 991.74109],
  K: [313.73768, 956.10202],
  L: [85.08837, 769.3005],
  M: [21.33879, 629.62547],
  N: [3.02551, 490.96983],
  a: [263, 291],
  b: [346, 233],
  c: [485, 176],
  d: [631, 217],
  e: [737, 285],
  f: [248, 387],
  g: [326, 417],
  h: [474, 450],
  i: [546, 354],
  j: [648, 424],
  k: [739, 385],
  l: [170, 600],
  q: [774, 569],
  t: [391, 656],
  u: [576, 663],
  w: [272, 750],
  y: [644, 759],
  z: [446, 841],
}

// Each interior seam is traced once. A cubic chain stores its control points
// and any intermediate knots, without the two endpoints named by the key.
const seams: Record<string, readonly Point[]> = {
  Bb: [
    [254, 128],
    [298, 137],
    [315, 196],
    [324, 215],
    [339, 219],
  ],
  Cc: [
    [535, 57],
    [572, 81],
    [511, 130],
    [502, 139],
    [493, 156],
  ],
  Dd: [
    [691, 106],
    [650, 124],
  ],
  Aa: [
    [113, 193],
    [133, 263],
    [174, 263],
    [220, 261],
    [241, 276],
  ],
  ab: [
    [296, 307],
    [311, 293],
    [337, 293],
    [328, 269],
    [313, 256],
  ],
  bc: [
    [344, 169],
    [365, 185],
    [409, 193],
    [456, 200],
    [463, 228],
  ],
  cd: [
    [500, 141],
    [546, 143],
    [556, 135],
    [585, 150],
    [594, 185],
  ],
  de: [
    [639, 291],
    [678, 294],
  ],
  Ee: [
    [850, 324],
    [824, 224],
  ],
  af: [
    [215, 313],
    [209, 311],
    [180, 317],
    [204, 330],
    [226, 348],
  ],
  bh: [
    [352, 304],
    [385, 313],
    [404, 322],
    [419, 391],
    [456, 374],
  ],
  di: [
    [615, 252],
    [572, 246],
  ],
  ek: [
    [770, 283],
    [798, 298],
    [848, 311],
    [781, 317],
    [765, 350],
  ],
  Nf: [
    [61, 480],
    [43, 417],
    [139, 428],
    [163, 406],
    [213, 415],
  ],
  fg: [
    [276, 411],
    [296, 404],
  ],
  gh: [
    [380, 428],
    [394, 404],
  ],
  hi: [
    [480, 406],
    [522, 391],
  ],
  ij: [
    [598, 307],
    [628, 341],
    [676, 315],
    [643, 352],
    [631, 341],
  ],
  jk: [
    [702, 406],
    [685, 394],
  ],
  kF: [
    [852, 359],
    [837, 424],
    [926, 439],
    [950, 452],
    [963, 478],
  ],
  gl: [
    [265, 430],
    [293, 472],
    [213, 498],
    [206, 537],
    [213, 561],
  ],
  ht: [
    [563, 522],
    [422, 574],
    [454, 615],
    [428, 624],
    [420, 652],
  ],
  ju: [
    [659, 470],
    [589, 461],
    [561, 528],
    [557, 557],
    [507, 602],
  ],
  kq: [
    [798, 387],
    [793, 422],
    [846, 439],
    [789, 461],
    [772, 454],
    [802, 515],
    [778, 507],
    [780, 537],
  ],
  Ml: [
    [85, 581],
    [111, 626],
  ],
  lt: [
    [256, 648],
    [272, 606],
    [317, 646],
    [346, 637],
    [370, 659],
  ],
  tu: [
    [439, 652],
    [444, 707],
    [485, 700],
    [515, 681],
    [535, 657],
  ],
  qu: [
    [770, 559],
    [761, 561],
    [676, 593],
    [656, 581],
    [631, 659],
  ],
  qG: [
    [878, 583],
    [919, 622],
  ],
  tw: [
    [387, 720],
    [322, 711],
  ],
  uy: [
    [572, 731],
    [628, 696],
  ],
  Lw: [
    [157, 733],
    [196, 781],
  ],
  wz: [
    [352, 769],
    [387, 711],
    [444, 704],
    [437, 787],
    [374, 778],
    [383, 817],
    [396, 820],
    [424, 820],
  ],
  zy: [
    [509, 856],
    [548, 835],
    [556, 770],
    [585, 776],
    [607, 789],
  ],
  yH: [
    [756, 706],
    [809, 776],
  ],
  Kz: [
    [333, 880],
    [365, 883],
  ],
  yI: [
    [733, 761],
    [661, 848],
    [704, 848],
    [739, 883],
    [693, 911],
  ],
}

// Clockwise boundary, accessible name, flare and bounds. Keep the IDs and
// dealing order stable so old saves still have the same number of fitted panes.
const panes: [string, string, string, Piece['box']][] = [
  ['BCcb', 'Altın tomurcuk', '#ffd83b', [253, 0, 291, 233]],
  ['CDdc', 'Turkuaz yaprak', '#20dded', [485, 0, 253, 217]],
  ['bcdih', 'Alev dalları', '#ffba28', [345, 135, 286, 315]],
  ['ghtl', 'Gün ışığı', '#ffea76', [170, 417, 334, 240]],
  ['DEed', 'Zümrüt dal', '#24f787', [631, 60, 283, 229]],
  ['wtuyz', 'Kehribar kök', '#ffad36', [272, 655, 372, 191]],
  ['dekji', 'Bahar dalı', '#fff16b', [546, 217, 302, 207]],
  ['LwzK', 'Köklerin gölgesi', '#43ffd5', [85, 704, 361, 253]],
  ['NfglM', 'Çam gölgesi', '#13b98c', [3, 387, 323, 243]],
  ['eEFk', 'Deniz mavisi', '#1bd5ff', [737, 224, 258, 264]],
  ['MltwL', 'Bordo tepe', '#ff426c', [21, 600, 370, 170]],
  ['ABba', 'Safir yaprak', '#4afa6f', [69, 65, 277, 234]],
  ['KzyIJ', 'Mavi ırmak', '#2477ff', [313, 759, 405, 233]],
  ['hijut', 'Hayatın gövdesi', '#ffb329', [391, 315, 285, 386]],
  ['yHI', 'Orman yeşili', '#00ea79', [644, 738, 282, 206]],
  ['abhgf', 'Bal rengi', '#ffce54', [180, 233, 294, 217]],
  ['kFGq', 'Gece mavisi', '#198bfe', [739, 378, 256, 239]],
  ['AafN', 'Yeşil filiz', '#8df45d', [3, 226, 260, 265]],
  ['yuqGH', 'Kızıl yamaç', '#ff4f5a', [575, 563, 406, 196]],
  ['jkqu', 'Güneş halesi', '#ffea2b', [539, 385, 307, 278]],
]

const boundaries = panes.map(([ring]) =>
  [...ring].map((start, i) => start + ring[(i + 1) % ring.length]),
)

function trace(edge: string) {
  const end = edge[1]
  const controls = seams[edge] ?? seams[end + edge[0]]?.slice().reverse()
  return controls ? 'C' + controls.join(' ') + ' ' + knots[end] : 'A496 496 0 0 1 ' + knots[end]
}

export const hayatPieces: readonly Piece[] = panes.map(([ring, name, flare, box], id) => ({
  id,
  name,
  flare,
  box,
  d: 'M' + knots[ring[0]] + boundaries[id].map(trace).join('') + 'Z',
}))

// A shared vertex alone is not enough. Both panels must traverse the same
// seam in opposite directions.
export const neighbours: readonly (readonly number[])[] = boundaries.map((edges) =>
  boundaries.flatMap((other, id) => (edges.some(([a, b]) => other.includes(b + a)) ? [id] : [])),
)

export function revealedNeighbours(placed: readonly number[]): number[] {
  const fitted = new Set(placed)
  return [...new Set(placed.flatMap((id) => neighbours[id]))].filter((id) => !fitted.has(id))
}
