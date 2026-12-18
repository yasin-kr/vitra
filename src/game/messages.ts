import { levelFor, turnsNeeded, type GameState } from '../domain'
const numbers = ['', 'bir', 'iki', 'üç']
export function instructions(s: GameState, hint: boolean) {
  const { placed, n, selected: i } = s
  if (i === null) return ''
  const nTurns = turnsNeeded(s, i)
  if (hint) {
    if (!nTurns) return 'Camı ışıklı yuvaya sürükle.'
    const name = levelFor(n).pieces[i].name
    const target = n === 12 ? name + ' parçasına' : name + ' cama'
    return target + ' ' + numbers[nTurns] + ' kez dokun.'
  }
  if (n !== 3) {
    if (placed.length) return placed.length + ' / ' + n + ' cam yerinde'
    return n === 12
      ? 'Camın kıvrımını izle, yönünü ve yerini bul.'
      : 'Dokunarak döndür, sürükleyerek yerleştir.'
  }
  if (!placed.length && i === 0 && !nTurns) return 'Turkuaz camı ışıklı yuvaya sürükle.'
  if (placed.length === 1 && i === 1 && nTurns === 1)
    return 'Mavi cama bir kez dokun, sonra sürükle.'
  if (placed.length === 2) return 'Son camın yönünü ve yerini bul.'
  return nTurns ? 'Camı çevirmek için üzerine dokun.' : 'Şimdi doğru yuvaya sürükle.'
}
