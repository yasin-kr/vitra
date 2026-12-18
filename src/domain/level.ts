import { skyPieces } from './sky'
import { geyikPieces } from './geyik'
import { oceanPieces } from './ocean'
import { atlantisPieces } from './atlantis'
import { baykusPieces } from './baykus'
import { hayatPieces } from './hayat'
import { koiPieces } from './koi'
import { sinekPieces } from './sinek'
import { tavusPieces } from './tavus'
import { tilkiPieces } from './tilki'

export type CollectionMode =
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18
  | 19
  | 20
  | 22
  | 26
  | 110
  | 113
  | 115
  | 117
  | 119
  | 121
export type Mode = 3 | CollectionMode

type Box = readonly [x: number, y: number, width: number, height: number]

export type Piece = {
  id: number
  name: string
  flare: string
  box: Box
  /** If omitted, the texture is already at its final position in the artwork. */
  src?: Box
  d: string
}

type ModeSpec = {
  /** Tray order and refill order use piece IDs. */
  deck: readonly number[]
  /** Quarter turns indexed by piece ID, not by position in the deck. */
  rotation: readonly number[]
}

export type LevelSpec = {
  id: string
  slug: string
  /** Stable save identifier. Multiple artworks can have the same number of pieces. */
  mode: CollectionMode
  title: string
  viewBox: Box
  pieces: readonly Piece[]
  modes: Partial<Record<Mode, ModeSpec>>
}

export const pieces: readonly Piece[] = [
  {
    id: 0,
    name: 'Turkuaz',
    flare: '#04ffe8',
    box: [151, 487, 201, 124],
    src: [86, 1212, 170, 140],
    d: 'M151 490 C201 484 245 501 274 530 C302 557 311 588 352 610 C302 607 242 613 208 585 C180 564 171 520 151 490Z',
  },
  {
    id: 1,
    name: 'Mavi',
    flare: '#168dff',
    box: [582, 487, 196, 122],
    src: [382, 1234, 193, 107],
    d: 'M582 607 C620 584 632 547 657 523 C688 492 729 481 778 492 C759 524 753 556 722 583 C694 609 638 608 582 607Z',
  },
  {
    id: 2,
    name: 'Kehribar',
    flare: '#ff8b18',
    box: [563, 788, 106, 130],
    src: [711, 1222, 126, 127],
    d: 'M574 788 C602 818 658 838 668 895 C642 911 599 926 567 911 C555 876 580 831 574 788Z',
  },
  {
    id: 3,
    name: 'Gül pembesi',
    flare: '#ff847f',
    box: [365, 229, 102, 139],
    d: 'M365 242 Q403 229 438 231 Q454 235 465 260 L466 353 Q436 352 409 365 Q392 274 365 242Z',
  },
  {
    id: 4,
    name: 'Yakut',
    flare: '#ff3a65',
    box: [287, 789, 87, 131],
    d: 'M361 789 C365 825 385 879 356 909 Q330 929 297 913 Q275 893 301 858 C317 836 344 828 361 789Z',
  },
  {
    id: 5,
    name: 'Deniz yeşili',
    flare: '#13dfca',
    box: [649, 448, 133, 78],
    d: 'M650 525 Q658 507 662 478 C690 452 742 439 779 458 L782 485 Q754 485 748 488 Q693 482 650 525Z',
  },
  {
    id: 6,
    name: 'Zeytin yeşili',
    flare: '#b6cb4e',
    box: [207, 973, 152, 111],
    d: 'M208 996 Q251 951 302 997 C325 1017 324 1059 356 1081 C318 1084 304 1036 265 1018 Q233 990 208 996Z',
  },
  {
    id: 7,
    name: 'Lacivert',
    flare: '#267ff9',
    box: [694, 560, 108, 87],
    d: 'M694 603 C713 591 727 585 748 561 Q793 555 797 592 Q801 624 780 645 C745 639 749 609 694 603Z',
  },
  {
    id: 8,
    name: 'Su yeşili',
    flare: '#bcf8c4',
    box: [546, 264, 147, 148],
    d: 'M546 380 Q575 329 598 301 Q617 278 636 263 L693 295 Q681 327 654 350 C622 376 590 390 566 411 Q558 396 546 380Z',
  },
]

export const level = {
  id: 'bahce.01',
  slug: 'kelebek',
  mode: 9,
  title: 'Kelebek Bahçesi',
  viewBox: [-20, 187, 974, 974],
  pieces,
  modes: {
    3: { deck: [0, 1, 2], rotation: [0, -1, -2] },
    9: {
      deck: [0, 4, 8, 6, 1, 3, 7, 2, 5],
      rotation: [-1, -3, -2, 0, -2, -3, -1, -2, -1],
    },
  },
} satisfies LevelSpec

const koi = {
  id: 'koi.01',
  slug: 'koi',
  mode: 12,
  title: 'Ay Işığında Koi',
  viewBox: [0, 0, 1254, 1254],
  pieces: koiPieces,
  modes: {
    12: {
      deck: [0, 1, 2, 3, 4, 5, 9, 7, 11, 6, 10, 8],
      rotation: [-1, -2, -3, -2, 0, -1, -3, -1, -2, -3, -2, -1],
    },
  },
} satisfies LevelSpec

// New artworks share normalized coordinates. Fixed permutations keep interrupted
// games resumable regardless of how the three tray slots were emptied.
function artwork(
  mode: CollectionMode,
  slug: string,
  title: string,
  pieces: readonly Piece[],
  rules: ModeSpec,
): LevelSpec {
  return {
    id: slug + '.01',
    slug,
    mode,
    title,
    pieces,
    viewBox: [0, 0, 1000, 1000],
    modes: { [mode]: rules },
  }
}

const byMode: Record<CollectionMode, LevelSpec> = {
  110: artwork(110, 'balon', 'Bulutların Ötesinde', skyPieces.balon, {
    deck: [0, 1, 2, 6, 4, 9, 3, 5, 7, 8],
    rotation: [-1, -2, 0, -1, -3, -2, -1, -2, 0, -1],
  }),
  113: artwork(113, 'hilal', 'Ayın Kucağında', skyPieces.hilal, {
    deck: [0, 1, 2, 7, 12, 8, 5, 10, 6, 9, 11, 4, 3],
    rotation: [-1, -3, -2, 0, -2, -3, -2, -1, -3, -1, -2, 0, -2],
  }),
  115: artwork(115, 'saturn', 'Satürn’ün Halkaları', skyPieces.saturn, {
    deck: [0, 1, 2, 9, 4, 7, 13, 8, 11, 10, 5, 12, 6, 14, 3],
    rotation: [-2, -1, -3, -1, 0, -3, -2, -1, -3, -1, -2, -3, -2, -1, -2],
  }),
  117: artwork(117, 'meteor', 'Yıldız Yağmuru', skyPieces.meteor, {
    deck: [0, 1, 2, 12, 4, 10, 8, 16, 3, 6, 9, 15, 7, 14, 13, 5, 11],
    rotation: [-1, -2, -3, -2, -1, -2, -3, -1, -2, -3, -1, -2, -1, -2, -1, -3, 0],
  }),
  119: artwork(119, 'kuzey', 'Kuzey Işıkları', skyPieces.kuzey, {
    deck: [0, 1, 2, 14, 6, 8, 3, 18, 12, 9, 7, 4, 5, 13, 17, 16, 15, 11, 10],
    rotation: [-2, -1, -3, -3, -1, -2, -1, -3, -1, -2, -3, -1, -2, -3, -2, -1, -2, -1, -3],
  }),
  121: artwork(121, 'tutulma', 'Güneş Tutulması', skyPieces.tutulma, {
    deck: [0, 1, 2, 16, 6, 12, 3, 19, 17, 5, 15, 11, 8, 10, 4, 18, 14, 9, 13, 7, 20],
    rotation: [-3, -1, -2, -2, -3, -1, -3, -1, -2, -1, -2, -3, -2, -1, -3, -1, -2, -3, -2, -3, -1],
  }),
  26: artwork(26, 'geyik', 'Kozmik Geyik', geyikPieces, {
    deck: Array.from({ length: 26 }, (_, i) => i),
    rotation: [
      -1, -3, -2, -3, -2, -1, -2, -3, -2, -1, -3, -2, -1, -2, -3, -1, -2, -1, -3, -1, -2, -3, -1,
      -2, -1, -3,
    ],
  }),
  8: artwork(8, 'denizanasi', 'Denizanası', oceanPieces.denizanasi, {
    deck: [0, 1, 2, 6, 4, 7, 3, 5],
    rotation: [-1, -2, 0, -1, -3, -2, -1, -2],
  }),
  11: artwork(11, 'mercan', 'Mercan Resifi', oceanPieces.mercan, {
    deck: [0, 1, 2, 5, 9, 6, 7, 3, 10, 4, 8],
    rotation: [-1, -2, -3, -1, -2, -3, -1, -1, 0, -2, -1],
  }),
  13: artwork(13, 'kaplumbaga', 'Deniz Kaplumbağası', oceanPieces.kaplumbaga, {
    deck: [0, 1, 2, 6, 10, 7, 3, 12, 4, 11, 9, 5, 8],
    rotation: [-1, -3, -1, -2, -3, -2, -1, -3, -1, 0, -2, -1, -2],
  }),
  15: artwork(15, 'ahtapot', 'Ahtapot', oceanPieces.ahtapot, {
    deck: [0, 1, 2, 8, 7, 12, 4, 10, 5, 6, 14, 9, 13, 3, 11],
    rotation: [-1, -2, -3, -3, -1, -2, -2, -1, -3, -2, -3, -2, -1, -1, -2],
  }),
  17: artwork(17, 'balina', 'Mavi Balina', oceanPieces.balina, {
    deck: [0, 1, 2, 14, 6, 16, 9, 7, 11, 5, 15, 12, 10, 4, 8, 13, 3],
    rotation: [-1, -3, -2, -2, -1, -3, -2, -3, -2, -1, -2, -3, -2, -1, -1, -3, -2],
  }),
  19: artwork(19, 'ejder', 'Deniz Ejderi', oceanPieces.ejder, {
    deck: [0, 1, 2, 15, 10, 17, 4, 9, 16, 8, 7, 12, 6, 14, 11, 5, 13, 18, 3],
    rotation: [-1, -3, -2, -1, -2, -3, -2, -3, -2, -1, -3, -2, -2, -3, -1, -3, -1, -2, -3],
  }),
  22: artwork(22, 'atlantis', 'Kayıp Atlantis', atlantisPieces, {
    deck: [0, 1, 2, 3, 5, 4, 8, 6, 7, 9, 11, 10, 13, 12, 14, 16, 15, 18, 17, 20, 19, 21],
    rotation: [
      -1, -2, -3, -2, -3, -1, -2, -1, -3, -2, -1, -3, -2, -3, -1, -3, -2, -1, -3, -1, -2, -3,
    ],
  }),
  9: level,
  10: artwork(10, 'sinek', 'Sinek Kuşu', sinekPieces, {
    deck: [0, 1, 2, 7, 4, 9, 3, 8, 5, 6],
    rotation: [-1, -2, -3, -2, -1, -3, -1, 0, -2, -1],
  }),
  12: koi,
  14: artwork(14, 'tilki', 'Kızıl Tilki', tilkiPieces, {
    deck: [0, 1, 2, 8, 5, 11, 3, 9, 13, 7, 4, 12, 6, 10],
    rotation: [-1, -2, -3, -1, -3, -2, -2, -1, -3, 0, -1, -1, -2, -3],
  }),
  16: artwork(16, 'baykus', 'Kutup Baykuşu', baykusPieces, {
    deck: [0, 1, 2, 6, 15, 8, 4, 10, 13, 5, 12, 3, 9, 14, 7, 11],
    rotation: [-1, -2, -3, -2, -3, -2, -1, -3, -2, -1, -2, -3, -1, 0, -2, -3],
  }),
  18: artwork(18, 'tavus', 'Tavus Kuşu', tavusPieces, {
    deck: [0, 1, 2, 13, 5, 10, 17, 6, 14, 4, 9, 16, 7, 11, 3, 8, 15, 12],
    rotation: [-1, -2, -3, -2, -3, -1, -2, -3, -2, -1, -3, -1, -2, -3, -1, -3, -2, -2],
  }),
  20: artwork(20, 'hayat', 'Hayat Ağacı', hayatPieces, {
    deck: [0, 1, 2, 15, 6, 11, 4, 17, 9, 13, 3, 19, 8, 16, 5, 10, 18, 7, 14, 12],
    rotation: [-1, -3, -2, -2, -1, -3, -2, -1, -3, -2, -3, -1, -2, -3, -2, -1, -3, -1, -2, -3],
  }),
}

// Only the six regular windows count towards opening the bonus.
export const bonus = byMode[20]
export const collection: readonly LevelSpec[] = ([9, 10, 12, 14, 16, 18] as const).map(
  (n) => byMode[n],
)
export const oceanCollection: readonly LevelSpec[] = ([8, 11, 13, 15, 17, 19] as const).map(
  (n) => byMode[n],
)
export const skyCollection: readonly LevelSpec[] = ([110, 113, 115, 117, 119, 121] as const).map(
  (n) => byMode[n],
)
export const albums = {
  garden: { id: 'isigin-izinde', title: 'Işığın İzinde', works: collection, bonus },
  ocean: {
    id: 'okyanusun-kalbi',
    title: 'Okyanusun Kalbi',
    works: oceanCollection,
    bonus: byMode[22],
  },
  sky: { id: 'gokyuzu-atlasi', title: 'Gökyüzü Atlası', works: skyCollection, bonus: byMode[26] },
} as const
export type Album = keyof typeof albums
export const albumKeys = Object.keys(albums) as Album[]
export const allArtworks: readonly LevelSpec[] = albumKeys.flatMap((key) => [
  ...albums[key].works,
  albums[key].bonus,
])
const membership = new Map(
  albumKeys.flatMap((key) =>
    [...albums[key].works, albums[key].bonus].map((art) => [art.id, key] as const),
  ),
)
export function albumFor(art: LevelSpec): Album {
  return membership.get(art.id) ?? 'garden'
}
// The butterfly's three-piece introduction shares a texture and save with its full board.
export function pieceCount(mode: Mode) {
  return mode === 3 ? 3 : byMode[mode].pieces.length
}
export function isMasterpiece(n: Mode) {
  return n === 20 || n === 22 || n === 26
}

export function isMode(value: unknown): value is Mode {
  return value === 3 || (typeof value === 'number' && Object.hasOwn(byMode, value))
}

export function levelFor(n: Mode): LevelSpec {
  return n === 3 ? level : byMode[n]
}
