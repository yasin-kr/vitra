import { isMasterpiece } from '../domain'
import { memo, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  artUrl,
  previewFor,
  rememberPreview,
  retryArtwork,
  useTexture,
  type PreviewSize,
} from '../game/artwork'
import { levelFor, type Mode, type Piece } from '../domain'
import { tileView } from '../game/geometry'

function GlassCut({ piece: p }: { piece: Piece }) {
  const {
    id,
    src,
    box: [x, y, w, h],
  } = p
  const matrix = src
    ? 'translate(' +
      x +
      ' ' +
      y +
      ') scale(' +
      w / src[2] +
      ' ' +
      h / src[3] +
      ') translate(' +
      -src[0] +
      ' ' +
      -src[1] +
      ')'
    : undefined
  return (
    <>
      <path id={'edge' + id} d={p.d} />
      <clipPath id={'mask' + id}>
        <path d={p.d} />
      </clipPath>
      <g id={'glass' + id}>
        <g clipPath={'url(#mask' + id + ')'}>
          <use href="#atlas" transform={matrix} />
          <path d={p.d} fill="url(#facet)" stroke="#240d0a" strokeOpacity=".46" strokeWidth="8" />
        </g>
        <path d={p.d} fill="none" stroke="#401c07" strokeWidth="5" strokeLinejoin="round" />
        <path d={p.d} fill="none" stroke="url(#rim)" strokeWidth="3.2" strokeLinejoin="round" />
      </g>
    </>
  )
}

export const Definitions = memo(function Definitions({
  mode,
  preview,
}: {
  mode: Mode
  preview?: PreviewSize
}) {
  const { pieces, slug, viewBox } = levelFor(mode)
  const koi = mode === 12
  const butterfly = mode === 3 || mode === 9
  const size = useTexture(preview ? undefined : slug)
  const texture = preview ?? (size && size !== 'missing' ? size : previewFor(slug))
  return (
    <>
      {size === 'missing' &&
        createPortal(
          <div className="artwork-missing" role="alert">
            Vitray yüklenemedi. Bağlantını kontrol edip tekrar dene.
            <button onClick={() => retryArtwork(slug)}>Yeniden dene</button>
          </div>,
          document.body,
        )}
      <svg className="defs" aria-hidden="true">
        <defs>
          <image
            id="atlas"
            width={butterfly ? 941 : viewBox[2]}
            height={butterfly ? 1672 : viewBox[3]}
            href={artUrl(slug, texture)}
            preserveAspectRatio="none"
            onLoad={preview ? () => rememberPreview(slug, preview) : undefined}
          />
          <linearGradient id="rim" x1="0" y1="0" x2=".6" y2="1">
            <stop stopColor="#fff2bd" />
            <stop offset=".22" stopColor="#af6822" />
            <stop offset=".5" stopColor="#ffe792" />
            <stop offset=".65" stopColor="#bd7830" />
            <stop offset=".85" stopColor="#fff3bb" />
            <stop offset="1" stopColor="#a56617" />
          </linearGradient>
          <linearGradient id="black" x1=".2" y1="0" x2=".75" y2="1">
            <stop stopColor="#030d13" />
            <stop offset=".6" stopColor="#041a23" />
            <stop offset="1" stopColor="#142b31" />
          </linearGradient>
          <linearGradient id="facet" x1="0" x2=".2" y1="0" y2="1">
            <stop stopColor="#fff9d8" stopOpacity=".4" />
            <stop offset=".35" stopColor="#fff" stopOpacity="0" />
            <stop offset=".8" stopColor="#073036" stopOpacity=".04" />
            <stop offset="1" stopColor="#000" stopOpacity=".34" />
          </linearGradient>
          <linearGradient id="streak" x1="0" y1=".4" x2="1" y2=".6">
            <stop stopColor="#fff" stopOpacity="0" />
            <stop offset=".36" stopColor="#ffea9b" stopOpacity=".32" />
            <stop offset=".49" stopColor="#fffbe0" stopOpacity=".95" />
            <stop offset=".59" stopColor="#fff6d3" stopOpacity=".46" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <clipPath id="boardEdge">
            {!butterfly && !koi ? (
              <circle cx="499" cy="496" r="496" />
            ) : koi ? (
              <path d="M615 12 L627 0 L637 12 A610 612 0 0 1 1229 607 L1249 619 L1229 631 A610 612 0 0 1 637 1234 L627 1246 L617 1234 A610 612 0 0 1 10 631 L0 619 L10 608 A610 612 0 0 1 615 12Z" />
            ) : (
              <path d="M451 199 L466 188 L483 199 A469.5 475.8 0 0 1 481 1149 L464 1157 L451 1149 A469.5 475.8 0 0 1 451 199Z" />
            )}
          </clipPath>
          {isMasterpiece(mode) &&
            pieces.map(({ id, d, box: [x, y, w, h] }) => (
              <clipPath key={id} id={'tap' + id} clipPathUnits="objectBoundingBox">
                <path
                  d={d}
                  transform={'scale(' + 1 / w + ' ' + 1 / h + ') translate(' + -x + ' ' + -y + ')'}
                />
              </clipPath>
            ))}
          {pieces.map((p) => (
            <GlassCut key={p.id} piece={p} />
          ))}
        </defs>
      </svg>
    </>
  )
})

function Sweep({ piece: p }: { piece: Piece }) {
  const [x, y, w, h] = p.box
  return (
    <g clipPath={'url(#mask' + p.id + ')'}>
      <rect className="beam" x={x} y={y - 5} width={w * 0.78} height={h + 10} fill="url(#streak)" />
    </g>
  )
}
export function Tile({
  piece: p,
  turns,
  guided,
}: {
  piece: Piece
  turns: number
  guided: boolean
}) {
  const tile = useRef<SVGSVGElement>(null)
  const angle = useRef(turns)
  useLayoutEffect(() => {
    if (angle.current === turns) return
    const sign = turns > angle.current ? 1 : -1
    angle.current = turns
    const svg = tile.current
    if (!svg?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rise = svg.animate(
      [
        {
          transform: 'perspective(460px) rotateX(0deg) rotateY(0deg) scale(1)',
          filter: 'brightness(1)',
        },
        {
          transform:
            'perspective(460px) rotateX(13deg) rotateY(' + sign * -15 + 'deg) scale(1.062)',
          filter: 'brightness(1.14)',
          offset: 0.39,
        },
        {
          transform: 'perspective(460px) rotateX(0deg) rotateY(0deg) scale(1)',
          filter: 'brightness(1)',
        },
      ],
      { duration: 480, easing: 'cubic-bezier(.3,.1,.2,1)' },
    )
    return () => rise.cancel()
  }, [turns])
  return (
    <span className="carrier">
      <span className="spin" style={{ transform: 'rotate(' + turns * 90 + 'deg)' }}>
        <svg ref={tile} className="tile" viewBox={tileView(p)} aria-hidden="true">
          <use href={'#glass' + p.id} />
          <Sweep piece={p} key={turns} />
          {guided && <path className="guide-line" d={p.d} fill="none" strokeLinejoin="round" />}
        </svg>
      </span>
    </span>
  )
}
export function Seating({ piece: p, luminous }: { piece: Piece; luminous: boolean }) {
  return (
    <g id={'g' + p.id}>
      <use href={'#glass' + p.id} />
      {luminous && (
        <g className="illumination" pointerEvents="none">
          <path className="honey" fill={p.flare} d={p.d} />
          <path
            className="gold-line"
            d={p.d}
            fill="none"
            stroke="#fff3ba"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <Sweep piece={p} />
          <g
            transform={
              'translate(' + (p.box[0] + p.box[2] * 0.55) + ' ' + (p.box[1] + p.box[3] * 0.47) + ')'
            }
          >
            <path
              className="glimmer"
              fill="#fffce1"
              d="M0 -32 Q2 -3 24 0 Q2 3 0 32 Q-2 3 -24 0 Q-2 -3 0 -32Z"
            />
          </g>
        </g>
      )}
    </g>
  )
}
