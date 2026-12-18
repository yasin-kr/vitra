import { balonPieces } from './balon'
import { hilalPieces } from './hilal'
import { kuzeyPieces } from './kuzey'
import { meteorPieces } from './meteor'
import { saturnPieces } from './saturn'
import { tutulmaPieces } from './tutulma'

// Paths trace the glass borders in the 1000 × 1000 artwork coordinate system.
// Piece IDs and order are persistent identifiers for game saves.
export const skyPieces = {
  balon: balonPieces,
  hilal: hilalPieces,
  saturn: saturnPieces,
  meteor: meteorPieces,
  kuzey: kuzeyPieces,
  tutulma: tutulmaPieces,
} as const
