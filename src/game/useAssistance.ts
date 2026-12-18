import { useEffect, useState, useSyncExternalStore, type Dispatch } from 'react'
import { useTextureSize } from './artwork'
import { createCredits } from '../domain/credits'
import { isMasterpiece, albums, isWon, levelFor, type GameState } from '../domain'
import type { GlassAudio } from '../audio/GlassAudio'

export type Stage = 'loading' | 'preview' | 'scatter' | 'play' | 'recall'
export type AssistanceAction = { type: 'stage'; stage: Stage } | { type: 'hint' }

const duration = { preview: 5000, scatter: 1600, recall: 2000 }

export function useAssistance(
  game: GameState,
  stage: Stage,
  playing: boolean,
  gardenReady: boolean,
  oceanReady: boolean,
  skyReady: boolean,
  sound: GlassAudio,
  dispatch: Dispatch<AssistanceAction>,
) {
  const { id, slug } = levelFor(game.n)
  const masterpiece = isMasterpiece(game.n)
  const size = useTextureSize(playing ? slug : undefined)
  const waiting = stage === 'loading' && (!size || size === 'missing')
  const kind = masterpiece ? 'recall' : 'hint'
  // A future app can inject its verified rewarded-video provider here.
  const [credits] = useState(() => createCredits())
  const [watching, setWatching] = useState(false)
  const remaining = useSyncExternalStore(credits.subscribe, () => credits.remaining(id, kind))
  const offerAd = credits.canWatch && remaining === 0
  useEffect(() => {
    // Also covers collections completed before the reward system existed.
    if (gardenReady) credits.awardCollection(albums.garden.id)
    if (oceanReady) credits.awardCollection(albums.ocean.id)
    if (skyReady) credits.awardCollection(albums.sky.id)
  }, [gardenReady, oceanReady, skyReady, credits])

  useEffect(() => {
    if (!playing || stage === 'play') return
    if (stage === 'loading') {
      // Both the atlas and the entrance must be visible before counting the five seconds.
      if (waiting) return
      let cancelled = false
      let frame = 0
      const animations =
        document.querySelector('#board[data-flight] #medallion')?.getAnimations?.() ?? []
      void Promise.allSettled(animations.map((a) => a.finished)).then(() => {
        if (cancelled) return
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => dispatch({ type: 'stage', stage: 'preview' }))
        })
      })
      return () => {
        cancelled = true
        cancelAnimationFrame(frame)
      }
    }
    // A player changing volume or switching apps should not lose a timed recall.
    let left: number = duration[stage]
    let started = 0
    let timer: number | undefined
    const advance = () => {
      timer = undefined
      const scatter = stage === 'preview' && !matchMedia('(prefers-reduced-motion: reduce)').matches
      if (scatter) sound.play('turn', 0)
      dispatch({ type: 'stage', stage: scatter ? 'scatter' : 'play' })
    }
    const scatterAnimations =
      stage === 'scatter'
        ? (document.querySelector('.scattering')?.getAnimations?.({ subtree: true }) ?? [])
        : []
    const sync = () => {
      if (document.hidden || document.querySelector('dialog[open]')) {
        for (const animation of scatterAnimations) animation.pause()
        if (timer === undefined) return
        window.clearTimeout(timer)
        left = Math.max(0, left - (performance.now() - started))
        timer = undefined
      } else if (timer === undefined) {
        for (const animation of scatterAnimations) {
          if (animation.playState === 'paused') animation.play()
        }
        started = performance.now()
        timer = window.setTimeout(advance, left)
      }
    }
    const observer = new MutationObserver(sync)
    document
      .querySelectorAll('dialog')
      .forEach((node) => observer.observe(node, { attributeFilter: ['open'] }))
    document.addEventListener('visibilitychange', sync)
    sync()
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      window.clearTimeout(timer)
    }
  }, [stage, playing, waiting, dispatch, sound])

  // Resuming an existing masterpiece (or skipping the opening) can reach
  // play before a single texture is ready. Never charge for an empty recall.
  const blocked =
    !playing ||
    isWon(game) ||
    stage !== 'play' ||
    watching ||
    size === 'missing' ||
    (masterpiece && !size)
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
