import {
  pieceCount,
  isMasterpiece,
  turnsNeeded,
  type CollectionMode,
  type GameState,
} from '../domain'
const openings: Record<CollectionMode, string> = {
  110: 'Balonun renkli şeritlerini birleştir.',
  113: 'Hilalin kıvrımlarını takip et.',
  115: 'Satürn’ün halkalarını tamamla.',
  117: 'Kayan yıldızların izini sür.',
  119: 'Gökyüzünün renk geçişlerini takip et.',
  121: 'Güneşin ışık tacını birleştir.',
  26: 'Yıldızlar camların birleştiği yerleri gösteriyor.',
  8: 'Denizanasının kıvrımlarını tamamla.',
  11: 'Mercanların ve balıkların renklerini izle.',
  13: 'Kabuğun üzerindeki desenleri eşleştir.',
  15: 'Ahtapotun kollarını takip et.',
  17: 'Dalgaların çizgilerini birleştir.',
  19: 'Altın yüzgeçlerin yönüne dikkat et.',
  22: 'İlk camı hafızandan yerleştir.',
  9: 'Dokunarak döndür, sürükleyerek yerleştir.',
  10: 'Kanatların çizgilerini takip et.',
  12: 'Camın kıvrımını izle, yönünü ve yerini bul.',
  14: 'Tilkinin hatlarını tamamla.',
  16: 'Tüylerin yönüne dikkat et.',
  18: 'Kuyruktaki desenleri eşleştir.',
  20: 'İlk camı hafızandan yerleştir.',
}
export function instructions(s: GameState, hint: boolean) {
  const { placed, n, selected: i } = s
  if (i === null) return ''
  const nTurns = turnsNeeded(s, i)
  if (hint && !isMasterpiece(n)) return 'Işıklı camı parlayan yuvaya yerleştir.'
  if (n !== 3) {
    if (placed.length) return placed.length + ' / ' + pieceCount(n) + ' cam yerinde'
    return openings[n]
  }
  if (!placed.length && i === 0 && !nTurns) return 'Seçili camı ışıklı yuvaya sürükle.'
  if (placed.length === 1 && i === 1 && nTurns === 1) return 'Cama dokunarak döndür, sonra sürükle.'
  if (placed.length === 2) return 'Son camın yönünü ve yerini bul.'
  return nTurns ? 'Camı çevirmek için üzerine dokun.' : 'Şimdi doğru yuvaya sürükle.'
}
