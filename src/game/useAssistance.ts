import { useEffect, useState, useSyncExternalStore, type Dispatch } from 'react'
import { createCredits } from '../domain/credits'
import { isWon, levelFor, type GameState } from '../domain'
import type { GlassAudio } from '../audio/GlassAudio'

export type Stage = 'loading' | 'preview' | 'scatter' | 'play' | 'recall'
export type AssistanceAction = { type: 'stage'; stage: Stage } | { type: 'hint' }

const duration = { preview: 5000, scatter: 1600, recall: 2000 }

export function useAssistance(
  game: GameState,
  stage: Stage,
  playing: boolean,
  unlocked: boolean,
  sound: GlassAudio,
  dispatch: Dispatch<AssistanceAction>,
) {
  const { id, slug } = levelFor(game.n)
  const masterpiece = game.n === 20
  const kind = masterpiece ? 'recall' : 'hint'
  // A future app can inject its verified rewarded-video provider here.
  const [credits] = useState(() => createCredits())
  const [watching, setWatching] = useState(false)
  const remaining = useSyncExternalStore(credits.subscribe, () => credits.remaining(id, kind))
  const offerAd = credits.canWatch && remaining === 0
  useEffect(() => {
    // Also covers collections completed before the reward system existed.
    if (unlocked) credits.awardCollection('isigin-izinde')
  }, [unlocked, credits])

  useEffect(() => {
    if (!playing || stage === 'play') return
    if (stage === 'loading') {
      // Do not consume any of the five seconds while the full texture is downloading.
      let cancelled = false
      let frame = 0
      const image = new Image()
      image.src = import.meta.env.BASE_URL + 'assets/' + slug + '.webp'
      const show = () => {
        if (!cancelled)
          frame = requestAnimationFrame(() => {
            frame = requestAnimationFrame(() => dispatch({ type: 'stage', stage: 'preview' }))
          })
      }
      void image.decode().then(show, show)
      return () => {
        cancelled = true
        cancelAnimationFrame(frame)
      }
    }
    const timer = window.setTimeout(() => {
      const scatter = stage === 'preview' && !matchMedia('(prefers-reduced-motion: reduce)').matches
      if (scatter) sound.play('turn', 0)
      dispatch({ type: 'stage', stage: scatter ? 'scatter' : 'play' })
    }, duration[stage])
    return () => window.clearTimeout(timer)
  }, [stage, playing, slug, dispatch, sound])

  const blocked = !playing || isWon(game) || stage !== 'play' || watching
  function hint() {
    if (blocked || game.guided !== undefined || game.selected === null || !credits.spend(id, kind))
      return
    sound.unlock()
    sound.play('hint', game.selected)
    dispatch(masterpiece ? { type: 'stage', stage: 'recall' } : { type: 'hint' })
  }

  async function watchAd() {
    if (!offerAd || blocked || game.guided !== undefined) return
    setWatching(true)
    try {
      await credits.watch(id, kind)
    } finally {
      setWatching(false)
    }
  }

  return {
    phase: isWon(game) ? ('won' as const) : stage,
    blocked,
    remaining,
    offerAd,
    watching,
    watchAd,
    hint,
    skipPreview: () => {
      if (stage !== 'preview' && stage !== 'loading') return
      sound.unlock()
      dispatch({ type: 'stage', stage: 'play' })
    },
  }
}
