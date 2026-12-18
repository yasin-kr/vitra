import type { Piece } from './level'

// Thirty-seven stars are the actual ends of the solder lines. The twelve
// uppercase points lie on the same (499, 496) / r496 rim as the board mask.
type Point = readonly [number, number]
const knots: Record<string, Point> = {
  A: [345.727571, 24.275968],
  B: [618.99326, 14.73332],
  C: [849.724963, 145.275037],
  D: [973.327159, 350.983634],
  E: [984.16121, 599.124199],
  F: [873.335952, 821.405278],
  G: [668.641991, 962.08754],
  H: [412.870504, 984.464645],
  I: [173.594722, 870.335952],
  J: [17.73332, 615.99326],
  K: [22.214199, 359.283872],
  L: [142.207459, 151.449448],
  a: [369, 150],
  b: [652, 147],
  c: [764, 255],
  d: [870, 389],
  e: [827, 579],
  f: [690, 761],
  g: [617, 840],
  h: [400, 835],
  i: [279, 739],
  j: [149, 565],
  k: [173, 384],
  l: [229, 248],
  m: [360, 304],
  n: [639, 304],
  o: [692, 389],
  p: [717, 548],
  q: [620, 642],
  r: [501, 780],
  s: [377, 650],
  t: [274, 542],
  u: [291, 389],
  v: [421, 445],
  w: [574, 445],
  x: [573, 622],
  y: [426, 622],
}

// Draw each cut once, from the first letter to the second. Its neighbour
// follows the same cubic chain backwards, down to the last control point.
const cuts: Record<string, readonly Point[]> = {
  Aa: [
    [331, 63],
    [342, 162],
    [373, 111],
    [392, 75],
    [379, 109],
  ],
  Bb: [
    [675, 85],
    [661, 68],
    [697, 100],
    [658, 106],
    [658, 126],
  ],
  Cc: [
    [836, 156],
    [790, 222],
    [826, 213],
    [772, 249],
    [784, 179],
  ],
  Dd: [
    [918, 283],
    [895, 391],
  ],
  Ee: [
    [969, 552],
    [948, 606],
    [890, 573],
    [900, 604],
    [842, 581],
  ],
  Ff: [
    [813, 754],
    [793, 780],
    [804, 727],
    [791, 742],
    [748, 774],
  ],
  Gg: [
    [717, 910],
    [635, 944],
    [655, 902],
    [639, 904],
    [619, 867],
  ],
  Hh: [
    [366, 971],
    [327, 872],
    [386, 889],
    [366, 926],
    [419, 911],
  ],
  Ii: [
    [223, 850],
    [221, 794],
    [276, 780],
    [294, 765],
    [279, 787],
  ],
  Jj: [
    [79, 553],
    [31, 503],
    [60, 543],
    [77, 576],
    [104, 541],
  ],
  Kk: [
    [40, 365],
    [104, 326],
    [111, 351],
    [128, 367],
    [132, 382],
  ],
  Ll: [
    [157, 159],
    [144, 211],
    [179, 228],
    [149, 209],
    [201, 187],
  ],
  ab: [
    [415, 157],
    [467, 112],
    [500, 119],
    [514, 121],
    [578, 117],
  ],
  bc: [
    [679, 159],
    [694, 209],
    [708, 211],
    [703, 191],
    [738, 196],
  ],
  cd: [
    [786, 317],
    [833, 346],
    [896, 301],
    [875, 323],
    [834, 346],
  ],
  de: [
    [793, 413],
    [893, 436],
    [859, 511],
    [878, 496],
    [851, 546],
  ],
  ef: [
    [822, 684],
    [757, 623],
    [768, 695],
    [776, 722],
    [747, 752],
  ],
  fg: [
    [691, 788],
    [614, 790],
  ],
  gh: [
    [575, 902],
    [546, 801],
    [501, 874],
    [476, 891],
    [421, 861],
  ],
  hi: [
    [381, 862],
    [405, 747],
    [343, 787],
    [362, 767],
    [325, 772],
  ],
  ij: [
    [269, 707],
    [313, 665],
    [237, 687],
    [201, 688],
    [209, 637],
  ],
  jk: [
    [154, 527],
    [98, 455],
  ],
  kl: [
    [200, 317],
    [137, 313],
    [175, 287],
    [189, 302],
    [179, 279],
    [206, 291],
    [222, 277],
    [218, 273],
  ],
  la: [
    [277, 219],
    [270, 195],
    [308, 186],
    [304, 196],
    [340, 186],
  ],
  am: [
    [379, 185],
    [388, 210],
    [367, 242],
    [359, 259],
    [330, 302],
  ],
  bn: [
    [639, 178],
    [620, 210],
    [637, 244],
    [660, 268],
    [667, 309],
  ],
  co: [
    [767, 297],
    [696, 353],
    [706, 306],
    [696, 346],
    [690, 365],
  ],
  ep: [
    [747, 609],
    [753, 549],
  ],
  fq: [
    [697, 706],
    [623, 668],
    [669, 682],
    [637, 669],
    [629, 642],
  ],
  gr: [
    [596, 765],
    [533, 791],
  ],
  is: [
    [297, 701],
    [334, 708],
    [336, 689],
    [355, 697],
    [366, 661],
  ],
  jt: [
    [191, 531],
    [204, 552],
    [213, 538],
    [227, 516],
    [254, 562],
  ],
  lu: [
    [213, 302],
    [265, 365],
  ],
  mn: [
    [397, 307],
    [445, 276],
    [492, 261],
    [502, 293],
    [501, 285],
    [510, 261],
    [575, 288],
    [562, 306],
  ],
  no: [
    [670, 357],
    [683, 352],
  ],
  op: [
    [718, 400],
    [715, 449],
    [732, 424],
    [743, 491],
    [697, 489],
  ],
  pq: [
    [675, 618],
    [638, 570],
  ],
  qr: [
    [627, 701],
    [556, 672],
  ],
  rs: [
    [470, 698],
    [413, 741],
  ],
  st: [
    [384, 581],
    [318, 568],
  ],
  tu: [
    [248, 496],
    [218, 539],
    [231, 464],
    [235, 435],
    [258, 432],
  ],
  um: [
    [334, 366],
    [350, 343],
  ],
  uv: [
    [311, 413],
    [371, 390],
  ],
  ow: [
    [679, 387],
    [618, 390],
  ],
  qx: [
    [609, 634],
    [594, 627],
  ],
  sy: [
    [386, 609],
    [405, 606],
  ],
  vw: [
    [448, 411],
    [462, 449],
    [499, 448],
    [551, 441],
    [523, 406],
  ],
  wx: [
    [605, 462],
    [574, 453],
    [592, 503],
    [599, 513],
    [586, 517],
    [587, 541],
    [587, 573],
    [585, 602],
  ],
  xy: [
    [545, 654],
    [547, 621],
    [534, 641],
    [514, 670],
    [479, 667],
    [469, 641],
    [464, 627],
    [450, 646],
  ],
  yv: [
    [404, 602],
    [419, 564],
    [411, 537],
    [406, 519],
    [394, 514],
    [410, 501],
    [418, 482],
    [398, 464],
  ],
}

// Clockwise panes follow the outer sky, antlers, face and chest. This
// sequence keeps every dealt prefix connected, whatever the player fits first.
const panes: [string, string, string, Piece['box']][] = [
  ['ABba', 'Samanyolu', '#9276fe', [339, 0, 358, 151]],
  ['BCcb', 'Ametist gezegen', '#de95ff', [618, 14, 232, 241]],
  ['abnm', 'Kuzey Yıldızı', '#ffffa0', [346, 118, 312, 187]],
  ['LAal', 'Kızıl uydu', '#fd9285', [142, 24, 241, 224]],
  ['bcon', 'Doğu boynuzu', '#ffdc9e', [630, 147, 135, 242]],
  ['mnowvu', 'Altın taç', '#fff080', [291, 261, 401, 188]],
  ['CDdc', 'Ay ışığı', '#9ba4ff', [764, 145, 210, 245]],
  ['lamu', 'Batı boynuzu', '#ffdb82', [226, 150, 154, 239]],
  ['KLlk', 'Mor bulutsu', '#ab72ff', [22, 151, 207, 233]],
  ['cdepo', 'Doğu yörüngesi', '#fdf4ac', [691, 255, 205, 333]],
  ['jklut', 'Batı yörüngesi', '#ffd088', [133, 248, 158, 317]],
  ['opqxw', 'İnci kulak', '#fff5d2', [573, 388, 161, 254]],
  ['stuvy', 'Ay kulağı', '#fff7d1', [227, 389, 199, 261]],
  ['DEed', 'Gümüş ay', '#e2edff', [827, 328, 168, 272]],
  ['JKkj', 'Turkuaz uydu', '#60fffb', [3, 342, 170, 274]],
  ['efqp', 'Spiral galaksi', '#d674ff', [620, 548, 207, 213]],
  ['ijts', 'Kutup kuşağı', '#20ffec', [149, 531, 229, 208]],
  ['vwxy', 'Kozmik bakış', '#87c9ff', [401, 426, 194, 236]],
  ['qrsyx', 'Gümüş yele', '#fff1cf', [377, 612, 244, 168]],
  ['EFfe', 'Halkalı gezegen', '#ff9448', [690, 573, 295, 249]],
  ['IJji', 'Mavi Dünya', '#558aff', [17, 528, 268, 343]],
  ['fgrq', 'Doğu ışığı', '#ecb5fe', [501, 642, 190, 198]],
  ['ghisr', 'Göğüs yıldızı', '#ffeda2', [279, 650, 338, 229]],
  ['FGgf', 'Güney ışınları', '#ce75ff', [616, 727, 258, 236]],
  ['HIih', 'Leylak gölge', '#b889ee', [173, 739, 240, 246]],
  ['GHhg', 'Gece mührü', '#f5ceff', [356, 835, 329, 157]],
]

const edges = panes.map(([ring]) => [...ring].map((a, i) => a + ring[(i + 1) % ring.length]))
const paths = edges.map((loop) =>
  loop.map(([a, b]) => {
    if (a <= 'Z' && b <= 'Z') return 'A496 496 0 0 1 ' + knots[b]
    const controls = cuts[a + b] ?? cuts[b + a].slice().reverse()
    return 'C' + controls.join(' ') + ' ' + knots[b]
  }),
)

function outline(id: number, first = 0) {
  const loop = paths[id]
  const start = knots[panes[id][0][first]]
  return 'M' + start + loop.slice(first).join('') + loop.slice(0, first).join('') + 'Z'
}

export const geyikPieces: readonly Piece[] = panes.map(([, name, flare, box], id) => ({
  id,
  name,
  flare,
  box,
  d: outline(id),
}))

export const geyikStars = Object.entries(knots).map(([key, [x, y]]) => ({
  key,
  x,
  y,
  panes: panes.flatMap(([ring], id) => (ring.includes(key) ? [id] : [])),
}))

// The reverse edge tells us which pane to light. Shared vertices alone do not.
const opposite = edges.map((loop) =>
  loop.map(([a, b]) => edges.findIndex((other) => other.includes(b + a))),
)

export function geyikNeighbours(placed: readonly number[]) {
  const seen = new Set(placed.flatMap((id) => opposite[id]))
  seen.delete(-1)
  for (const id of placed) seen.delete(id)
  return [...seen]
}

// Start the gold stroke at a star on the first piece that disclosed this
// outline. It stays anchored there when a second neighbour is placed.
export function geyikOutline(id: number, placed: readonly number[]) {
  const shared = opposite[id]
  for (const other of placed) {
    const edge = shared.indexOf(other)
    if (edge !== -1) return outline(id, (edge + 1) % shared.length)
  }
  return geyikPieces[id].d
}
