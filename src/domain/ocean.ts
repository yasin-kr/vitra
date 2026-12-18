import { ahtapotPieces } from './ahtapot'
import { balinaPieces } from './balina'
import { denizanasiPieces } from './denizanasi'
import { ejderPieces } from './ejder'
import { kaplumbagaPieces } from './kaplumbaga'
import { mercanPieces } from './mercan'

// The glass outlines follow the gold seams on each 1000 × 1000 board.
// Their array positions are also the IDs used by saved games.
export const oceanPieces = {
  denizanasi: denizanasiPieces,
  mercan: mercanPieces,
  kaplumbaga: kaplumbagaPieces,
  ahtapot: ahtapotPieces,
  balina: balinaPieces,
  ejder: ejderPieces,
} as const
