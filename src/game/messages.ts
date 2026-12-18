import { levelFor, turnsNeeded, type CollectionMode, type GameState } from '../domain'
const numbers = ['', 'bir', 'iki', 'üç']
const openings: Record<CollectionMode, string> = {
  9: 'Dokunarak döndür, sürükleyerek yerleştir.',
  10: 'Kanatların çizgilerini takip et.',
  12: 'Camın kıvrımını izle, yönünü ve yerini bul.',
  14: 'Tilkinin hatlarını tamamla.',
  16: 'Tüylerin yönüne dikkat et.',
  18: 'Kuyruktaki desenleri eşleştir.',
  20: 'Yaprakların ve köklerin kıvrımlarını izle.',
}
export function instructions(s: GameState, hint: boolean) {
  const { placed, n, selected: i } = s
  if (i === null) return ''
  const nTurns = turnsNeeded(s, i)
  if (hint) {
    if (!nTurns) return 'Camı ışıklı yuvaya sürükle.'
    const name = levelFor(n).pieces[i].name
    const target = n === 3 || n === 9 ? name + ' cama' : name + ' parçasına'
    return target + ' ' + numbers[nTurns] + ' kez dokun.'
  }
  if (n !== 3) {
    if (placed.length) return placed.length + ' / ' + n + ' cam yerinde'
    return openings[n]
  }
  if (!placed.length && i === 0 && !nTurns) return 'Turkuaz camı ışıklı yuvaya sürükle.'
  if (placed.length === 1 && i === 1 && nTurns === 1)
    return 'Mavi cama bir kez dokun, sonra sürükle.'
  if (placed.length === 2) return 'Son camın yönünü ve yerini bul.'
  return nTurns ? 'Camı çevirmek için üzerine dokun.' : 'Şimdi doğru yuvaya sürükle.'
}
