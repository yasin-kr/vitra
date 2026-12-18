import { pieces, turnsNeeded, type GameState } from '../domain'
const numbers = ['', 'bir', 'iki', 'üç']
export function instructions(s: GameState, hint: boolean) {
  const { placed, n, selected: i } = s
  if (i === null) return ''
  const nTurns = turnsNeeded(s, i)
  if (hint)
    return nTurns
      ? pieces[i].name + ' cama ' + numbers[nTurns] + ' kez dokun.'
      : 'Camı ışıklı yuvaya sürükle.'
  if (n === 9)
    return placed.length
      ? placed.length + ' / 9 cam yerinde'
      : 'Dokunarak döndür, sürükleyerek yerleştir.'
  if (!placed.length && i === 0 && !nTurns) return 'Turkuaz camı ışıklı yuvaya sürükle.'
  if (placed.length === 1 && i === 1 && nTurns === 1)
    return 'Mavi cama bir kez dokun, sonra sürükle.'
  if (placed.length === 2) return 'Son camın yönünü ve yerini bul.'
  return nTurns ? 'Camı çevirmek için üzerine dokun.' : 'Şimdi doğru yuvaya sürükle.'
}
